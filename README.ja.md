[English](README.md) | [简体中文](README.zh-CN.md) | **日本語**

# ScreenshotManager

マルチ解像度オフスクリーン撮影および ACES キャリブレーション済みグリーンスクリーンアルファ抽出を提供する、独立した GakuLoader v1 ネイティブプラグインです。

## 主な機能

- **マルチ解像度オフスクリーンレンダリング**：`Camera.main` を一時的な `RenderTexture` ターゲットへ直接レンダリングし、ネイティブウィンドウサイズから 4K（`3840x2160`）、縦向き 4K（`2160x3840`）、カスタム解像度（最大 `7680px`）まで対応します。撮影前後で `targetTexture`、`aspect`、`clearFlags`、`backgroundColor`、および URP `renderScale` を保存・復元します。
- **D3D11 GPU リードバック＋フォールバック**：`Texture.GetNativeTexturePtr()` とプールされた `ID3D11Texture2D` ステージングバッファ経由でピクセルを読み戻し、`Texture2D.ReadPixels` フォールバックも備えています。
- **ACES キャリブレーション済みアルファマット（`src/AlphaMatte.hpp`）**：黒・白背景の 2 パス差分マッティングにより、背景サンプルからトーンマップ後の白上限差分をキャリブレーションし、緑・黒・白フリンジのないストレート（非乗算済み）RGB を復元します。
- **アトミック WIC 画像エンコード（`src/WicImageWriter.hpp`）**：バックグラウンドスレッドで PNG（`32bppBGRA` / `24bppBGR`）および JPEG（`24bppBGR` + `ImageQuality`）をエンコードし、一時ファイルからのアトミック置換で出力します。
- **公開サービスおよびホスト連携**：
  - `screenshotmanager.capture/v1`（`include/GakuScreenshot.h`）により `GakuScreenshotServiceV1` を公開：チケット方式の非同期ファイルキャプチャ（`requestFileCapture` / `pollCapture` / `releaseTicket`）、同期 `captureFrameImmediate`、および不透明フルウィンドウコンシューマー（`VideoExporter` 等）向けの `IDXGISwapChain::Present` バックバッファキャプチャフック（`armPresentCapture`、`consumePresentCapture`、`cancelPresentCapture`）を提供します。
  - `screenshotmanager.web-panel/v1`（`include/GakuWebPanel.h`）による WebView2 コントロールパネル（`ScreenshotManager.UI`）。
  - オプションのフォアグラウンドホットキー `take-screenshot`（`VK_F7`）。
  - `gakumotion.stage-state/v1`（`include/GakuMotionStageState.h`）と遅延連携して GakuMotion のグリーンスクリーンモード有効状態を検出し、`gakumotion.clock/v1`（`include/GakuMotionClock.h`）の `beginOffscreenCapture` / `endOffscreenCapture` でオフスクリーン撮影を挟み込みます。
  - オプションの `gakuautotools.registry/v1`（`include/GakuAutoToolsRegistry.h`）アダプターにより、`screenshot.capabilities` と `screenshot.capture_3d` ツール、およびトップダウン BGR24 Present バックバッファフレームプロバイダーを登録します。
  - `GakuPlugin_QueryMetadata` および `gakuloader.plugins`（`include/GakuPluginMetadata.h`）によるプラグインメタデータ・ロード状態相互運用に対応し、`gakumotion` が利用できない場合は不要な `GakuMotion` サービスクエリをスキップします。

## ビルドとオフライン検証

```powershell
# ネイティブ DLL のビルド、ScreenshotManager.UI のステージング、C++ 単体・ABI テストの実行
powershell -NoProfile -File build.ps1 -Target All

# フロントエンドの型チェックと Vitest スイート
Push-Location frontend
npm run typecheck
npm test
Pop-Location
```

出力ファイルはローカルの `build/native/` 配下に生成されます：
- `build/native/ScreenshotManager.dll`
- `build/native/ScreenshotManager.UI/`
