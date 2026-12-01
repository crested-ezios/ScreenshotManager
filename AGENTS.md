# ScreenshotManager

## 仓库与分支模型

- 单分支 `main` 仓库（`git-work/ScreenshotManager/main`）。
- 在验证所请求的改动后，于 `main` 上创建本地 Git 检查点；除非获得明确授权，否则不要推送到远程仓库。

## 构建与验证

- 使用 `build.ps1`（`-Target Runtime|Frontend|Tests|All`）执行本地 MSVC/MSBuild 构建（`ScreenshotManager.vcxproj`）、前端产物暂存（frontend staging）及原生测试。
- 使用 `tests/run_tests.ps1` 进行离线 C++ 验证（`test_screenshot_manager.cpp`，同时会调用 `tools/check_contract_headers.ps1`）。
- 运行 `powershell -NoProfile -ExecutionPolicy Bypass -File tools\check_contract_headers.ps1`，以校验内置（vendored）头文件与同级 `GakuLoader-API`/`GakuLoader`、`GakuMotion` 及 `GakuAutoTools` 检出目录的 SHA256 一致性。
- 涉及 `frontend/` 改动时，需运行 `npm run typecheck`、`npm test` 以及 `powershell -NoProfile -ExecutionPolicy Bypass -File frontend\build.ps1`（在 `vite.config.ts` 中保持 `base: './'`，以支持离线的 `ScreenshotManager.UI` 虚拟主机资源加载）。

## 契约与 ABI 稳定性

- 保持 `screenshotmanager.capture/v1`（`include/GakuScreenshot.h`）与 `gakuautotools.registry/v1`（`include/GakuAutoToolsRegistry.h`）的 C ABI 与数据结构（schema）稳定性。

## 工程卫生与边界约束

- 所有 `.ps1` 脚本必须严格保持纯 ASCII 编码（兼容 Windows PowerShell 5.1 ANSI 解析）。
- 将本地交接与规划文档存放在 `DevAgents/handoffs/` 下（已通过 `DevAgents/` 在 Git 中忽略）。
- 除非获得授权，否则不要部署到任何游戏目录或推送到远程仓库。
