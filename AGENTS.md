# ScreenshotManager

## Repository & Branch Model

- Single-branch `main` repository (`git-work/ScreenshotManager/main`).
- Make local Git checkpoints on `main` after validating requested changes; do not push to remote repositories unless explicitly authorized.

## Build & Verification

- Use `build.ps1` (`-Target Runtime|Frontend|Tests|All`) for local MSVC/MSBuild builds (`ScreenshotManager.vcxproj`), frontend staging, and native tests.
- Use `tests/run_tests.ps1` for offline C++ verification (`test_screenshot_manager.cpp`, also invokes `tools/check_contract_headers.ps1`).
- Run `powershell -NoProfile -ExecutionPolicy Bypass -File tools\check_contract_headers.ps1` to verify SHA256 parity of vendored headers against sibling `GakuLoader-API`/`GakuLoader`, `GakuMotion`, and `GakuAutoTools` checkouts.
- For `frontend/` changes, run `npm run typecheck`, `npm test`, and `powershell -NoProfile -ExecutionPolicy Bypass -File frontend\build.ps1` (keep `base: './'` in `vite.config.ts` for offline `ScreenshotManager.UI` virtual-host assets).

## Contract & ABI Stability

- Preserve C ABI and schema stability for `screenshotmanager.capture/v1` (`include/GakuScreenshot.h`) and `gakuautotools.registry/v1` (`include/GakuAutoToolsRegistry.h`).

## Hygiene & Boundaries

- Keep all `.ps1` scripts strictly ASCII-only (Windows PowerShell 5.1 ANSI parsing).
- Store local handoff/planning notes under `DevAgents/handoffs/` (gitignored via `DevAgents/`).
- Do not deploy to any game directory or push to remote repositories unless authorized.
