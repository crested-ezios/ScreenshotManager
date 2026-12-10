[English](README.md) | **简体中文** | [日本語](README.ja.md)

# ScreenshotManager

独立的 GakuLoader v1 原生插件，提供多分辨率离屏截图捕获与基于 ACES 校准的绿幕 Alpha 通道提取能力。

## 核心特性

- **多分辨率离屏渲染**：直接将 `Camera.main` 渲染至临时 `RenderTexture` 目标，支持从原生窗口尺寸到 4K（`3840x2160`）、竖屏 4K（`2160x3840`）及自定义分辨率（最高 `7680px`），并在捕获前后保存与还原 `targetTexture`、`aspect`、`clearFlags`、`backgroundColor` 及 URP `renderScale`。
- **D3D11 GPU 回读与回退方案**：通过 `Texture.GetNativeTexturePtr()` 与池化的 `ID3D11Texture2D` staging buffer 回读像素，并提供 `Texture2D.ReadPixels` 回退路径。
- **ACES 校准 Alpha 抠像（`src/AlphaMatte.hpp`）**：采用双通道黑/白背景差值抠像，通过背景采样自动校准色调映射后的纯白上限差值，还原无绿边/黑边/白边残留的非预乘直出 RGB。
- **原子化 WIC 图像编码（`src/WicImageWriter.hpp`）**：使用后台线程进行 PNG（`32bppBGRA` / `24bppBGR`）与 JPEG（`24bppBGR` + `ImageQuality`）编码，并通过临时文件原子替换落盘。
- **公开接口与宿主服务**：
  - `screenshotmanager.capture/v1`（`include/GakuScreenshot.h`）暴露 `GakuScreenshotServiceV1`：支持带票据的异步文件捕获（`requestFileCapture` / `pollCapture` / `releaseTicket`）、同步 `captureFrameImmediate`，以及面向不透明全窗口消费者（如 `VideoExporter`）的 `IDXGISwapChain::Present` 后备缓冲捕获钩子（`armPresentCapture`、`consumePresentCapture`、`cancelPresentCapture`）。
  - `screenshotmanager.web-panel/v1`（`include/GakuWebPanel.h`）提供 WebView2 控制面板（`ScreenshotManager.UI`）。
  - 可选的前景快捷键 `take-screenshot`（`VK_F7`）。
  - 惰性集成 `gakumotion.stage-state/v1`（`include/GakuMotionStageState.h`）以检测 GakuMotion 绿幕模式激活状态，并集成 `gakumotion.clock/v1`（`include/GakuMotionClock.h`）以使用 `beginOffscreenCapture` / `endOffscreenCapture` 包裹离屏捕获过程。
  - 可选的 `gakuautotools.registry/v1`（`include/GakuAutoToolsRegistry.h`）适配器，注册 `screenshot.capabilities` 与 `screenshot.capture_3d` 工具以及自顶向下 BGR24 Present 后备缓冲帧提供器。
  - 通过 `GakuPlugin_QueryMetadata` 与 `gakuloader.plugins`（`include/GakuPluginMetadata.h`）实现插件元数据与加载状态互操作，在 `gakumotion` 不可用时跳过多余的 `GakuMotion` 服务查询。

## 构建与离线验证

```powershell
# 构建原生 DLL、暂存 ScreenshotManager.UI 并运行 C++ 单元与 ABI 测试
powershell -NoProfile -File build.ps1 -Target All

# 前端类型检查与 Vitest 测试套件
Push-Location frontend
npm run typecheck
npm test
Pop-Location
```

构建产物默认输出至本地 `build/native/` 目录：
- `build/native/ScreenshotManager.dll`
- `build/native/ScreenshotManager.UI/`
