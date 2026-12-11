**English** | [简体中文](README.zh-CN.md) | [日本語](README.ja.md)

# ScreenshotManager

Independent GakuLoader v1 native plugin for multi-resolution offscreen screenshots and transparent actor captures.

## Features

- **Multi-Resolution Offscreen Rendering**: Renders `Camera.main` directly to temporary `RenderTexture` targets from native window size up to 4K (`3840x2160`), portrait 4K (`2160x3840`), and custom dimensions (capped at `7680px`), saving/restoring `targetTexture`, `aspect`, `clearFlags`, `backgroundColor`, and URP `renderScale`.
- **D3D11 GPU Readback + Fallback**: Reads back pixels via `Texture.GetNativeTexturePtr()` and a pooled `ID3D11Texture2D` staging buffer, with a `Texture2D.ReadPixels` fallback.
- **Transparent PNGs.** `Auto` uses ACES-calibrated black/white difference matting when GakuMotion Green Screen is active. `Force transparent` requests the same matte in any scene.
- **Actor cutout.** This opt-in PNG mode pairs the offscreen color with the game's deferred actor IDs. Choose it in the panel or use `alpha_mode: "actor_cutout"` with `screenshot.capture_3d`. F7 uses the saved panel settings. The mask has binary coverage for visible deferred actor surfaces. Forward-rendered transparent materials and effects may be missing. It requires D3D11 and a readable actor attachment. An unavailable attachment or a frame with no actor pixels returns an error. The `screenshotmanager.capture/v1` modes keep their existing behavior.
- **Atomic WIC Image Encoding (`src/WicImageWriter.hpp`)**: Background-threaded PNG (`32bppBGRA` / `24bppBGR`) and JPEG (`24bppBGR` + `ImageQuality`) encoding with atomic temp-file replacement.
- **Public & Host Services**:
  - `screenshotmanager.capture/v1` (`include/GakuScreenshot.h`) exposing `GakuScreenshotServiceV1`: async ticketed file captures (`requestFileCapture` / `pollCapture` / `releaseTicket`), synchronous `captureFrameImmediate`, and `IDXGISwapChain::Present` backbuffer capture hooks (`armPresentCapture`, `consumePresentCapture`, `cancelPresentCapture`) for opaque full-window consumers (e.g. `VideoExporter`).
  - `screenshotmanager.web-panel/v1` (`include/GakuWebPanel.h`) WebView2 control panel (`ScreenshotManager.UI`).
  - Optional foreground hotkey `take-screenshot` (`VK_F7`).
  - Lazy integration with `gakumotion.stage-state/v1` (`include/GakuMotionStageState.h`) to detect active GakuMotion Green Screen mode, and `gakumotion.clock/v1` (`include/GakuMotionClock.h`) to bracket offscreen captures with `beginOffscreenCapture` / `endOffscreenCapture`.
  - Optional `gakuautotools.registry/v1` (`include/GakuAutoToolsRegistry.h`) adapter registering `screenshot.capabilities` and `screenshot.capture_3d` tools plus the top-down BGR24 Present backbuffer frame provider.
  - Plugin metadata & load-state interop via `GakuPlugin_QueryMetadata` and `gakuloader.plugins` (`include/GakuPluginMetadata.h`) to skip redundant `GakuMotion` service queries when `gakumotion` is unavailable.

## Build & Offline Verification

```powershell
# Build native DLL, stage ScreenshotManager.UI, and run C++ unit & ABI tests
powershell -NoProfile -File build.ps1 -Target All

# Frontend typecheck and Vitest suite
Push-Location frontend
npm run typecheck
npm test
Pop-Location
```

Outputs are written locally under `build/native/`:
- `build/native/ScreenshotManager.dll`
- `build/native/ScreenshotManager.UI/`
