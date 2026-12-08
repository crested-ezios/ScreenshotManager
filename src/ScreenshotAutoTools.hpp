// SPDX-License-Identifier: MIT
#pragma once

#ifndef NOMINMAX
#define NOMINMAX
#endif
#ifndef WIN32_LEAN_AND_MEAN
#define WIN32_LEAN_AND_MEAN
#endif

#include "../include/GakuAutoToolsRegistry.h"
#include "../include/GakuPlugin.h"
#include "../include/GakuScreenshot.h"
#include "GkJsonLite.hpp"
#include "ScreenshotConfig.hpp"
#include "ScreenshotEngine.hpp"

#include <algorithm>
#include <atomic>
#include <chrono>
#include <condition_variable>
#include <cstdint>
#include <cstdio>
#include <cstring>
#include <filesystem>
#include <functional>
#include <limits>
#include <memory>
#include <mutex>
#include <string>
#include <string_view>
#include <thread>
#include <utility>
#include <vector>

namespace ScreenshotManager
{
    namespace Detail
    {
        enum class AutoToolsTaskPhase : int
        {
            Pending = 0,
            Running = 1,
            Cancelled = 2,
            Done = 3,
        };

        struct AutoToolsMainThreadTaskState
        {
            std::mutex mutex;
            std::condition_variable cv;
            bool done{false};
            std::atomic<int> phase{static_cast<int>(AutoToolsTaskPhase::Pending)};
            std::function<void()> fn;
        };

        inline void AutoToolsMainThreadTrampoline(void* userData)
        {
            auto* holder = static_cast<std::shared_ptr<AutoToolsMainThreadTaskState>*>(userData);
            if (!holder) return;
            std::shared_ptr<AutoToolsMainThreadTaskState> state = std::move(*holder);
            delete holder;
            if (!state) return;

            int expected = static_cast<int>(AutoToolsTaskPhase::Pending);
            if (!state->phase.compare_exchange_strong(
                    expected, static_cast<int>(AutoToolsTaskPhase::Running), std::memory_order_acq_rel))
            {
                {
                    std::lock_guard<std::mutex> lock(state->mutex);
                    state->fn = nullptr;
                    state->done = true;
                }
                state->cv.notify_all();
                return;
            }

            if (state->fn)
            {
                try { state->fn(); }
                catch (...) {}
            }
            state->phase.store(static_cast<int>(AutoToolsTaskPhase::Done), std::memory_order_release);
            {
                std::lock_guard<std::mutex> lock(state->mutex);
                state->fn = nullptr;
                state->done = true;
            }
            state->cv.notify_all();
        }
    } // namespace Detail

    // Optional adapter for GakuAutoTools' gakuautotools.registry/v1 service.
    // Lazily connects in onRuntimeReady / onTick so plugin load order never matters,
    // and leaves zero footprint when GakuAutoTools is absent.
    class AutoToolsAdapter
    {
    public:
        static constexpr const char* kOwnerPluginId = "screenshotmanager";
        static constexpr const char* kToolCapabilities = "screenshot.capabilities";
        static constexpr const char* kToolCapture3D = "screenshot.capture_3d";

        void Configure(
            const GakuHostApi* host,
            const GakuMainThreadService* mainThread,
            const GakuLogService* log,
            ScreenshotEngine* engine,
            ConfigStore* configStore)
        {
            std::lock_guard<std::mutex> lock(stateMutex_);
            host_ = host ? *host : GakuHostApi{};
            mainThread_ = mainThread ? *mainThread : GakuMainThreadService{};
            log_ = log ? *log : GakuLogService{};
            engine_ = engine;
            configStore_ = configStore;
            shuttingDown_.store(false, std::memory_order_release);
            connected_.store(false, std::memory_order_release);
            registry_ = {};
            frameProviderRegistered_ = false;
            toolsRegistered_ = false;
            tickRetryCounter_ = 0;
        }

        void OnRuntimeReady()
        {
            TryConnect();
        }

        void OnTick()
        {
            if (connected_.load(std::memory_order_acquire) || shuttingDown_.load(std::memory_order_acquire))
                return;

            // Try immediately on the first tick if OnRuntimeReady did not connect yet,
            // then throttle subsequent retries to avoid unnecessary lookups when GakuAutoTools is absent.
            const uint32_t attempt = tickRetryCounter_++;
            if (attempt >= 2u && (attempt % 60u) != 0u)
                return;

            TryConnect();
        }

        bool TryConnect()
        {
            if (connected_.load(std::memory_order_acquire))
                return true;
            if (shuttingDown_.load(std::memory_order_acquire))
                return false;

            std::lock_guard<std::mutex> lock(stateMutex_);
            if (connected_.load(std::memory_order_acquire))
                return true;
            if (shuttingDown_.load(std::memory_order_acquire))
                return false;
            if (!host_.queryService || !host_.hostContext)
                return false;

            GakuAutoToolsRegistryV1 reg{};
            const GakuStatus qStatus = host_.queryService(
                host_.hostContext,
                GAKU_SERVICE_AUTOTOOLS_REGISTRY,
                GAKU_AUTOTOOLS_REGISTRY_VERSION,
                sizeof(reg),
                &reg);
            if (qStatus != GAKU_OK)
                return false;

            if (reg.abiVersion != GAKU_AUTOTOOLS_REGISTRY_VERSION ||
                reg.structSize < sizeof(GakuAutoToolsRegistryV1) ||
                !reg.registerTool || !reg.registerFrameProvider)
            {
                return false;
            }

            registry_ = reg;

            const GakuAutoToolsFrameProviderV1 provider{
                GAKU_AUTOTOOLS_REGISTRY_VERSION,
                sizeof(GakuAutoToolsFrameProviderV1),
                kOwnerPluginId,
                &AutoToolsAdapter::ApiCaptureBgr24,
                this
            };
            const GakuStatus fpStatus = registry_.registerFrameProvider(registry_.context, &provider);
            if (fpStatus == GAKU_OK)
                frameProviderRegistered_ = true;

            const GakuAutoToolsToolDescV1 capsTool{
                GAKU_AUTOTOOLS_REGISTRY_VERSION,
                sizeof(GakuAutoToolsToolDescV1),
                kOwnerPluginId,
                kToolCapabilities,
                "Query ScreenshotManager runtime readiness, camera availability, green-screen state, and window dimensions.",
                "{\"type\":\"object\",\"properties\":{},\"additionalProperties\":false}",
                GAKU_AUTOTOOLS_THREAD_ANY,
                0u,
                &AutoToolsAdapter::ApiInvokeCapabilities,
                this
            };
            const GakuAutoToolsToolDescV1 cap3dTool{
                GAKU_AUTOTOOLS_REGISTRY_VERSION,
                sizeof(GakuAutoToolsToolDescV1),
                kOwnerPluginId,
                kToolCapture3D,
                "Capture an offscreen 3D screenshot to disk via ScreenshotManager.",
                "{\"type\":\"object\",\"properties\":{\"width\":{\"type\":\"integer\",\"minimum\":0},\"height\":{\"type\":\"integer\",\"minimum\":0},\"format\":{\"type\":\"string\",\"enum\":[\"png\",\"jpg\",\"jpeg\"]},\"jpeg_quality\":{\"type\":\"integer\",\"minimum\":1,\"maximum\":100},\"alpha_mode\":{\"type\":\"string\",\"enum\":[\"auto\",\"transparent\",\"actor_cutout\",\"opaque\"]},\"path\":{\"type\":\"string\"}},\"additionalProperties\":false}",
                GAKU_AUTOTOOLS_THREAD_ANY,
                0u,
                &AutoToolsAdapter::ApiInvokeCapture3D,
                this
            };

            const GakuStatus t1 = registry_.registerTool(registry_.context, &capsTool);
            const GakuStatus t2 = registry_.registerTool(registry_.context, &cap3dTool);
            if (t1 == GAKU_OK || t2 == GAKU_OK)
                toolsRegistered_ = true;

            if (!frameProviderRegistered_ && !toolsRegistered_)
            {
                registry_ = {};
                return false;
            }

            connected_.store(true, std::memory_order_release);
            if (log_.write)
            {
                char msg[192]{};
                std::snprintf(msg, sizeof(msg),
                    "[ScreenshotManager] Connected gakuautotools.registry/v1 (frameProvider=%d, capabilities=%d, capture_3d=%d)",
                    fpStatus == GAKU_OK ? 1 : 0,
                    t1 == GAKU_OK ? 1 : 0,
                    t2 == GAKU_OK ? 1 : 0);
                log_.write(log_.context, GAKU_LOG_INFO, msg);
            }
            return true;
        }

        void Shutdown()
        {
            shuttingDown_.store(true, std::memory_order_release);

            GakuAutoToolsRegistryV1 reg{};
            bool unregProvider = false;
            bool unregTools = false;
            {
                std::lock_guard<std::mutex> lock(stateMutex_);
                reg = registry_;
                unregProvider = frameProviderRegistered_;
                unregTools = toolsRegistered_;
                frameProviderRegistered_ = false;
                toolsRegistered_ = false;
                connected_.store(false, std::memory_order_release);
                registry_ = {};
            }

            if (unregProvider && reg.unregisterFrameProvider)
            {
                reg.unregisterFrameProvider(reg.context, kOwnerPluginId);
            }
            if (unregTools)
            {
                if (reg.unregisterOwner)
                {
                    reg.unregisterOwner(reg.context, kOwnerPluginId);
                }
                else if (reg.unregisterTool)
                {
                    reg.unregisterTool(reg.context, kToolCapabilities);
                    reg.unregisterTool(reg.context, kToolCapture3D);
                }
            }
        }

        bool IsConnected() const noexcept
        {
            return connected_.load(std::memory_order_acquire);
        }

        // Exposed directly for unit tests and C ABI thunks.
        GakuStatus InvokeCapabilities(
            const char* /*argsJson*/,
            uint32_t responseCapacity,
            char* responseJson,
            uint32_t* requiredBytes)
        {
            return WriteJsonResponse(BuildCapabilitiesJson(), responseCapacity, responseJson, requiredBytes);
        }

        GakuStatus InvokeCapture3D(
            const char* argsJson,
            uint32_t responseCapacity,
            char* responseJson,
            uint32_t* requiredBytes)
        {
            return WriteJsonResponse(ExecuteCapture3DJson(argsJson), responseCapacity, responseJson, requiredBytes);
        }

        GakuStatus CaptureBgr24(
            uint32_t requestedWidth,
            uint32_t requestedHeight,
            uint32_t* outWidth,
            uint32_t* outHeight,
            uint64_t* outUnityFrame,
            void* outPixels,
            size_t capacity,
            size_t* requiredBytes,
            char* errBuf,
            size_t errCapacity)
        {
            auto setErr = [&](std::string_view msg) {
                if (errBuf && errCapacity > 0)
                {
                    const size_t n = (std::min)(msg.size(), errCapacity - 1u);
                    if (n > 0) std::memcpy(errBuf, msg.data(), n);
                    errBuf[n] = '\0';
                }
            };

            if (outWidth) *outWidth = 0;
            if (outHeight) *outHeight = 0;
            if (outUnityFrame) *outUnityFrame = 0;
            if (requiredBytes) *requiredBytes = 0;

            if (!requiredBytes)
            {
                setErr("Invalid requiredBytes argument");
                return GAKU_E_INVALID_ARGUMENT;
            }
            if (shuttingDown_.load(std::memory_order_acquire))
            {
                setErr("ScreenshotManager is shutting down");
                return GAKU_E_SHUTTING_DOWN;
            }
            if (!engine_)
            {
                setErr("ScreenshotEngine unavailable");
                return GAKU_E_UNAVAILABLE;
            }

            uint32_t targetW = requestedWidth;
            uint32_t targetH = requestedHeight;
            if (targetW == 0 || targetH == 0)
            {
                GakuScreenshotCapabilitiesV1 caps{};
                caps.abiVersion = GAKU_SCREENSHOT_VERSION;
                caps.structSize = sizeof(caps);
                if (engine_->GetCapabilities(&caps) == GAKU_OK)
                {
                    if (targetW == 0) targetW = caps.windowWidth;
                    if (targetH == 0) targetH = caps.windowHeight;
                }
            }

            if (targetW == 0 || targetH == 0)
            {
                setErr("Present capture target dimensions unknown");
                return GAKU_E_UNAVAILABLE;
            }
            if (targetW > kMaxCaptureDimension || targetH > kMaxCaptureDimension)
            {
                setErr("Requested capture dimensions exceed maximum");
                return GAKU_E_INVALID_ARGUMENT;
            }

            const size_t neededBgr24 = static_cast<size_t>(targetW) * static_cast<size_t>(targetH) * 3u;
            if (!outPixels || capacity < neededBgr24)
            {
                if (outWidth) *outWidth = targetW;
                if (outHeight) *outHeight = targetH;
                *requiredBytes = neededBgr24;
                setErr("Output pixel buffer capacity is too small");
                return GAKU_E_SIZE;
            }

            std::lock_guard<std::mutex> presentLock(presentMutex_);
            const uint64_t token = nextPresentToken_.fetch_add(1, std::memory_order_relaxed);

            struct ArmCtx
            {
                ScreenshotEngine* engine{nullptr};
                const std::atomic<bool>* shuttingDown{nullptr};
                uint64_t token{0};
                uint32_t targetW{0};
                uint32_t targetH{0};
                GakuStatus armStatus{GAKU_E_UNAVAILABLE};
            };
            auto armCtx = std::make_shared<ArmCtx>();
            armCtx->engine = engine_;
            armCtx->shuttingDown = &shuttingDown_;
            armCtx->token = token;
            armCtx->targetW = targetW;
            armCtx->targetH = targetH;

            std::string mtErr;
            bool timedOutWhileRunning = false;
            const bool ran = RunOnMainThread(400u, [armCtx]() {
                if (armCtx->shuttingDown && armCtx->shuttingDown->load(std::memory_order_acquire))
                {
                    armCtx->armStatus = GAKU_E_SHUTTING_DOWN;
                    return;
                }
                if (!armCtx->engine)
                {
                    armCtx->armStatus = GAKU_E_UNAVAILABLE;
                    return;
                }
                armCtx->armStatus = armCtx->engine->ArmPresentCapture(
                    armCtx->token, armCtx->targetW, armCtx->targetH, GAKU_PIXEL_BGRA8_SRGB_TOPDOWN);
            }, mtErr, &timedOutWhileRunning);

            if (!ran)
            {
                if (timedOutWhileRunning && engine_)
                    engine_->CancelPresentCapture();
                setErr(mtErr);
                return GAKU_E_UNAVAILABLE;
            }
            const GakuStatus armStatus = armCtx->armStatus;
            if (armStatus != GAKU_OK)
            {
                setErr("armPresentCapture failed with status=" + std::to_string(armStatus));
                return armStatus;
            }

            std::vector<uint8_t> bgra(static_cast<size_t>(targetW) * static_cast<size_t>(targetH) * 4u);
            GakuScreenshotFrameInfoV1 info{};
            info.abiVersion = GAKU_SCREENSHOT_VERSION;
            info.structSize = sizeof(info);
            char consumeErr[256]{};

            uint64_t readyToken = 0;
            const auto deadline = std::chrono::steady_clock::now() + std::chrono::milliseconds(600);
            while (!shuttingDown_.load(std::memory_order_acquire))
            {
                consumeErr[0] = '\0';
                const GakuStatus st = engine_->ConsumePresentCapture(
                    &readyToken, bgra.data(), bgra.size(), &info, consumeErr, sizeof(consumeErr));
                if (st == GAKU_E_SIZE && info.width > 0 && info.height > 0)
                {
                    const size_t neededBgra = static_cast<size_t>(info.width) * static_cast<size_t>(info.height) * 4u;
                    bgra.resize(neededBgra);
                    continue;
                }
                if (st != GAKU_OK)
                {
                    engine_->CancelPresentCapture();
                    setErr(consumeErr[0] ? std::string(consumeErr)
                                         : ("consumePresentCapture failed status=" + std::to_string(st)));
                    return st;
                }
                if (readyToken != 0) break;
                if (std::chrono::steady_clock::now() >= deadline)
                {
                    engine_->CancelPresentCapture();
                    setErr("Timed out waiting for IDXGISwapChain::Present frame");
                    return GAKU_E_UNAVAILABLE;
                }
                std::this_thread::sleep_for(std::chrono::milliseconds(5));
            }

            if (readyToken == 0)
            {
                engine_->CancelPresentCapture();
                setErr("Present capture cancelled during shutdown");
                return GAKU_E_SHUTTING_DOWN;
            }
            if (info.width == 0 || info.height == 0)
            {
                setErr("Invalid captured frame dimensions");
                return GAKU_E_INTERNAL;
            }

            const size_t srcPitch = (info.rowPitch >= info.width * 4u)
                ? static_cast<size_t>(info.rowPitch)
                : static_cast<size_t>(info.width) * 4u;
            const size_t dstPitch = static_cast<size_t>(info.width) * 3u;
            const size_t actualRequired = dstPitch * static_cast<size_t>(info.height);
            if (bgra.size() < srcPitch * static_cast<size_t>(info.height))
            {
                setErr("Captured BGRA buffer truncated");
                return GAKU_E_INTERNAL;
            }

            if (outWidth) *outWidth = info.width;
            if (outHeight) *outHeight = info.height;
            if (outUnityFrame) *outUnityFrame = info.unityFrame;
            *requiredBytes = actualRequired;

            if (!outPixels || capacity < actualRequired)
            {
                setErr("Output pixel buffer capacity is too small");
                return GAKU_E_SIZE;
            }

            uint8_t* dstBase = static_cast<uint8_t*>(outPixels);
            for (uint32_t y = 0; y < info.height; ++y)
            {
                const uint8_t* srcRow = bgra.data() + static_cast<size_t>(y) * srcPitch;
                uint8_t* dstRow = dstBase + static_cast<size_t>(y) * dstPitch;
                for (uint32_t x = 0; x < info.width; ++x)
                {
                    const size_t s = static_cast<size_t>(x) * 4u;
                    const size_t d = static_cast<size_t>(x) * 3u;
                    dstRow[d + 0] = srcRow[s + 0];
                    dstRow[d + 1] = srcRow[s + 1];
                    dstRow[d + 2] = srcRow[s + 2];
                }
            }
            return GAKU_OK;
        }

    private:
        static GakuStatus ApiInvokeCapabilities(
            void* userData,
            const char* argsJson,
            uint32_t responseCapacity,
            char* responseJson,
            uint32_t* requiredBytes)
        {
            auto* self = static_cast<AutoToolsAdapter*>(userData);
            return self ? self->InvokeCapabilities(argsJson, responseCapacity, responseJson, requiredBytes)
                        : GAKU_E_INVALID_ARGUMENT;
        }

        static GakuStatus ApiInvokeCapture3D(
            void* userData,
            const char* argsJson,
            uint32_t responseCapacity,
            char* responseJson,
            uint32_t* requiredBytes)
        {
            auto* self = static_cast<AutoToolsAdapter*>(userData);
            return self ? self->InvokeCapture3D(argsJson, responseCapacity, responseJson, requiredBytes)
                        : GAKU_E_INVALID_ARGUMENT;
        }

        static GakuStatus ApiCaptureBgr24(
            void* userData,
            uint32_t requestedWidth,
            uint32_t requestedHeight,
            uint32_t* outWidth,
            uint32_t* outHeight,
            uint64_t* outUnityFrame,
            void* outPixels,
            size_t capacity,
            size_t* requiredBytes,
            char* errBuf,
            size_t errCapacity)
        {
            auto* self = static_cast<AutoToolsAdapter*>(userData);
            return self ? self->CaptureBgr24(requestedWidth, requestedHeight, outWidth, outHeight,
                              outUnityFrame, outPixels, capacity, requiredBytes, errBuf, errCapacity)
                        : GAKU_E_INVALID_ARGUMENT;
        }

        static GakuStatus WriteJsonResponse(
            const std::string& json,
            uint32_t responseCapacity,
            char* responseJson,
            uint32_t* requiredBytes)
        {
            const size_t neededSize = json.size() + 1u;
            if (neededSize > static_cast<size_t>((std::numeric_limits<uint32_t>::max)()))
                return GAKU_E_INTERNAL;

            const uint32_t needed = static_cast<uint32_t>(neededSize);
            if (!requiredBytes && (!responseJson || responseCapacity < needed))
                return GAKU_E_INVALID_ARGUMENT;
            if (requiredBytes) *requiredBytes = needed;
            if (!responseJson || responseCapacity < needed)
                return GAKU_E_SIZE;

            std::memcpy(responseJson, json.data(), json.size());
            responseJson[json.size()] = '\0';
            return GAKU_OK;
        }

        static std::string MakeErrorJson(std::string_view message, bool includeAvailableFalse = false)
        {
            std::string out;
            out.reserve(message.size() + 64u);
            out += "{\"ok\":false";
            if (includeAvailableFalse) out += ",\"available\":false";
            out += ",\"error\":";
            AppendJsonEscaped(out, message);
            out += "}";
            return out;
        }

        template <class Fn>
        bool RunOnMainThread(uint32_t timeoutMs, Fn&& fn, std::string& outError,
                             bool* outTimedOutWhileRunning = nullptr) const
        {
            outError.clear();
            if (outTimedOutWhileRunning) *outTimedOutWhileRunning = false;
            if (shuttingDown_.load(std::memory_order_acquire))
            {
                outError = "ScreenshotManager is shutting down";
                return false;
            }
            if (mainThread_.isMainThread && mainThread_.isMainThread(mainThread_.context) != 0)
            {
                fn();
                return true;
            }
            if (!mainThread_.enqueue || !mainThread_.context)
            {
                // Fall back to direct invocation when gakuloader.main-thread is absent (e.g. unit tests);
                // ScreenshotEngine::ArmPresentCapture still enforces IsMainThread().
                fn();
                return true;
            }

            auto state = std::make_shared<Detail::AutoToolsMainThreadTaskState>();
            state->fn = std::forward<Fn>(fn);
            auto* holder = new std::shared_ptr<Detail::AutoToolsMainThreadTaskState>(state);

            const GakuStatus st = mainThread_.enqueue(
                mainThread_.context, &Detail::AutoToolsMainThreadTrampoline, holder);
            if (st != GAKU_OK)
            {
                delete holder;
                state->fn = nullptr;
                outError = "main-thread enqueue failed with status=" + std::to_string(st);
                return false;
            }

            const auto deadline = std::chrono::steady_clock::now() + std::chrono::milliseconds(timeoutMs);
            std::unique_lock<std::mutex> lock(state->mutex);
            while (!state->done)
            {
                const bool stopping = shuttingDown_.load(std::memory_order_acquire);
                const bool timedOut = std::chrono::steady_clock::now() >= deadline;
                if (stopping || timedOut)
                {
                    int expected = static_cast<int>(Detail::AutoToolsTaskPhase::Pending);
                    if (state->phase.compare_exchange_strong(
                            expected, static_cast<int>(Detail::AutoToolsTaskPhase::Cancelled),
                            std::memory_order_acq_rel))
                    {
                        outError = stopping
                            ? "ScreenshotManager is shutting down (cancelled before execution)"
                            : "Timed out waiting for Unity main thread (cancelled before execution)";
                        return false;
                    }
                    if (expected == static_cast<int>(Detail::AutoToolsTaskPhase::Done))
                    {
                        break;
                    }
                    if (outTimedOutWhileRunning) *outTimedOutWhileRunning = true;
                    outError = stopping
                        ? "ScreenshotManager is shutting down while task is already running"
                        : "Timed out while task is already running on Unity main thread";
                    return false;
                }
                state->cv.wait_for(lock, std::chrono::milliseconds(20));
            }
            return true;
        }

        std::string BuildCapabilitiesJson() const
        {
            if (shuttingDown_.load(std::memory_order_acquire))
                return MakeErrorJson("ScreenshotManager is shutting down", true);
            if (!engine_)
                return MakeErrorJson("ScreenshotEngine unavailable", true);

            GakuScreenshotCapabilitiesV1 caps{};
            caps.abiVersion = GAKU_SCREENSHOT_VERSION;
            caps.structSize = sizeof(caps);
            const GakuStatus st = engine_->GetCapabilities(&caps);
            if (st != GAKU_OK)
                return MakeErrorJson("getCapabilities failed with status=" + std::to_string(st), true);

            std::string out;
            out.reserve(256);
            out += "{\"ok\":true";
            out += ",\"available\":true";
            out += ",\"runtimeReady\":";
            out += JsonBool(caps.runtimeReady != 0);
            out += ",\"cameraAvailable\":";
            out += JsonBool(caps.cameraAvailable != 0);
            out += ",\"greenScreenDetected\":";
            out += JsonBool(caps.greenScreenDetected != 0);
            out += ",\"maxDimension\":";
            out += std::to_string(caps.maxDimension);
            out += ",\"windowWidth\":";
            out += std::to_string(caps.windowWidth);
            out += ",\"windowHeight\":";
            out += std::to_string(caps.windowHeight);
            out += "}";
            return out;
        }

        std::string ExecuteCapture3DJson(const char* argsJson) const
        {
            if (shuttingDown_.load(std::memory_order_acquire))
                return MakeErrorJson("ScreenshotManager is shutting down");
            if (!engine_)
                return MakeErrorJson("ScreenshotEngine unavailable");

            const std::string rawArgs = (argsJson && argsJson[0] != '\0') ? std::string(argsJson) : std::string("{}");
            GakuMotion::jsonlite::Value args;
            std::string parseErr;
            if (!GakuMotion::jsonlite::ParseText(rawArgs, args, parseErr) || !args.IsObject())
            {
                return MakeErrorJson(parseErr.empty() ? "Arguments must be a JSON object" : ("Invalid JSON arguments: " + parseErr));
            }

            uint32_t width = 0;
            uint32_t height = 0;
            if (const auto* wVal = args.Find("width"); wVal && !wVal->IsNull())
            {
                if (!wVal->IsNumber() || wVal->numberValue < 0.0 ||
                    wVal->numberValue > static_cast<double>(kMaxCaptureDimension))
                {
                    return MakeErrorJson("Invalid width parameter");
                }
                width = static_cast<uint32_t>(wVal->numberValue);
            }
            if (const auto* hVal = args.Find("height"); hVal && !hVal->IsNull())
            {
                if (!hVal->IsNumber() || hVal->numberValue < 0.0 ||
                    hVal->numberValue > static_cast<double>(kMaxCaptureDimension))
                {
                    return MakeErrorJson("Invalid height parameter");
                }
                height = static_cast<uint32_t>(hVal->numberValue);
            }

            uint32_t imageFormat = GAKU_IMAGE_PNG;
            if (const auto* fmtVal = args.Find("format"); fmtVal && !fmtVal->IsNull())
            {
                if (!ParseImageFormatValue(fmtVal, imageFormat))
                    return MakeErrorJson("Invalid format; expected png, jpg, or jpeg");
            }

            uint32_t jpegQuality = 90u;
            const auto* qVal = args.Find("jpeg_quality");
            if (!qVal) qVal = args.Find("jpegQuality");
            if (qVal && !qVal->IsNull())
            {
                if (!qVal->IsNumber())
                    return MakeErrorJson("Invalid jpeg_quality parameter");
                jpegQuality = static_cast<uint32_t>(std::clamp(qVal->AsInt(90), 1, 100));
            }

            uint32_t alphaMode = GAKU_SCREENSHOT_ALPHA_AUTO_GREENSCREEN;
            const auto* alphaVal = args.Find("alpha_mode");
            if (!alphaVal) alphaVal = args.Find("alphaMode");
            if (alphaVal && !alphaVal->IsNull())
            {
                if (alphaVal->IsString() && ToAsciiLower(alphaVal->stringValue) == "force")
                {
                    alphaMode = GAKU_SCREENSHOT_ALPHA_FORCE_TRANSPARENT;
                }
                else if (!ParseAlphaModeValue(alphaVal, alphaMode))
                {
                    return MakeErrorJson("Invalid alpha_mode; expected auto, transparent, actor_cutout, or opaque");
                }
            }

            if (alphaMode == kActorCutoutAlphaMode && imageFormat != GAKU_IMAGE_PNG)
                return MakeErrorJson("Actor cutout requires PNG");

            std::string pathUtf8;
            if (const auto* pathVal = args.Find("path"); pathVal && !pathVal->IsNull())
            {
                if (!pathVal->IsString())
                    return MakeErrorJson("Invalid path parameter");
                pathUtf8 = pathVal->stringValue;
            }

            GakuScreenshotFileRequestV1 req{};
            req.abiVersion = GAKU_SCREENSHOT_VERSION;
            req.structSize = sizeof(req);
            req.width = width;
            req.height = height;
            req.imageFormat = imageFormat;
            req.jpegQuality = jpegQuality;
            req.alphaMode = alphaMode;
            if (!pathUtf8.empty())
            {
                if (pathUtf8.size() >= sizeof(req.outputPathUtf8))
                    return MakeErrorJson("Output path exceeds maximum UTF-8 byte length");
                std::memcpy(req.outputPathUtf8, pathUtf8.data(), pathUtf8.size());
                req.outputPathUtf8[pathUtf8.size()] = '\0';
            }

            std::filesystem::path fallbackDir;
            if (configStore_)
            {
                const auto cfg = configStore_->Get();
                fallbackDir = PathFromUtf8(cfg.outputDirUtf8);
            }

            uint64_t ticket = 0;
            const GakuStatus reqStatus = engine_->RequestConfiguredFileCapture(req, &ticket, fallbackDir);
            if (reqStatus != GAKU_OK || ticket == 0)
                return MakeErrorJson("requestFileCapture failed with status=" + std::to_string(reqStatus));

            GakuScreenshotResultV1 res{};
            res.abiVersion = GAKU_SCREENSHOT_VERSION;
            res.structSize = sizeof(res);
            const auto deadline = std::chrono::steady_clock::now() + std::chrono::milliseconds(15000);
            while (!shuttingDown_.load(std::memory_order_acquire))
            {
                const GakuStatus pollStatus = engine_->PollCapture(ticket, &res);
                if (pollStatus != GAKU_OK)
                {
                    engine_->ReleaseTicket(ticket);
                    return MakeErrorJson("pollCapture failed with status=" + std::to_string(pollStatus));
                }
                if (res.state != GAKU_CAPTURE_PENDING) break;
                if (std::chrono::steady_clock::now() >= deadline)
                {
                    engine_->ReleaseTicket(ticket);
                    return MakeErrorJson("Timed out waiting for 3D screenshot capture");
                }
                std::this_thread::sleep_for(std::chrono::milliseconds(15));
            }

            if (res.state == GAKU_CAPTURE_PENDING && shuttingDown_.load(std::memory_order_acquire))
            {
                engine_->ReleaseTicket(ticket);
                return MakeErrorJson("ScreenshotManager is shutting down");
            }

            engine_->ReleaseTicket(ticket);

            std::string out;
            out.reserve(512);
            out += "{\"ok\":";
            out += JsonBool(res.state == GAKU_CAPTURE_SUCCEEDED);
            out += ",\"state\":";
            out += std::to_string(res.state);
            out += ",\"width\":";
            out += std::to_string(res.width);
            out += ",\"height\":";
            out += std::to_string(res.height);
            out += ",\"hasAlpha\":";
            out += JsonBool(res.hasAlpha != 0);
            out += ",\"errorCode\":";
            out += std::to_string(res.errorCode);
            out += ",\"path\":";
            AppendJsonEscaped(out, res.savedPathUtf8);
            if (res.errorMessage[0] != '\0')
            {
                out += ",\"error\":";
                AppendJsonEscaped(out, res.errorMessage);
            }
            out += "}";
            return out;
        }

        std::mutex stateMutex_;
        GakuHostApi host_{};
        GakuMainThreadService mainThread_{};
        GakuLogService log_{};
        ScreenshotEngine* engine_{nullptr};
        ConfigStore* configStore_{nullptr};

        GakuAutoToolsRegistryV1 registry_{};
        bool frameProviderRegistered_{false};
        bool toolsRegistered_{false};
        uint32_t tickRetryCounter_{0};
        std::atomic<bool> connected_{false};
        std::atomic<bool> shuttingDown_{false};

        std::mutex presentMutex_;
        std::atomic<uint64_t> nextPresentToken_{1};
    };
} // namespace ScreenshotManager
