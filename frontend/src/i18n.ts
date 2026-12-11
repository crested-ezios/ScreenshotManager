import type { ActorCutoutError, AlphaMode, ImageFormat, ResolutionPresetId, UiLanguage } from './protocol'

const STRINGS = {
  'zh-CN': {
    appTitle: '截图',
    connecting: '正在连接…',
    bridgeUnavailableTitle: '无法连接插件桥接',
    bridgeUnavailableHelp: '未检测到宿主 WebView2 桥接。请在 GakuLoader 中打开此面板。',
    bridgeDisconnected: '插件会话已断开。请点击“重新连接”恢复连接。',
    reconnect: '重新连接',
    mockBanner: '预览模式：本地模拟，不触发游戏渲染。',
    previewThemeLabel: '主题',
    previewThemeAria: '预览主题',
    previewGreenOn: '开启绿幕',
    previewGreenOff: '关闭绿幕',
    statusReady: '就绪',
    statusWaitingCamera: '等待相机',
    statusWaitingRuntime: '等待初始化',
    greenScreenOn: '绿幕已开启',
    greenScreenOff: '绿幕未开启',
    openFolder: '打开目录',
    browse: '浏览…',
    captureNow: '截图 (F7)',
    close: '关闭',
    sectionResolution: '分辨率',
    presetNative: '窗口原生',
    presetPortrait1080: '竖屏 1080p',
    presetPortrait4k: '竖屏 4K',
    presetCustom: '自定义',
    widthLabel: '宽度',
    heightLabel: '高度',
    apply: '应用',
    highResWarning: '4K 及以上分辨率会临时分配更大的离屏渲染缓冲。',
    sectionFormatAlpha: '格式与透明通道',
    outputRgba: '透明 RGBA',
    outputRgb: '不透明 RGB',
    alphaModeLabel: '透明通道',
    alphaAuto: '自动绿幕',
    alphaForce: '强制透明',
    alphaActorCutout: '角色抠图',
    actorCutoutPng: '角色抠图需要 PNG。',
    actorCutoutDirect3D: '角色抠图需要 Direct3D 11。切换图形后端后重试。',
    actorCutoutAttachment: '无法读取角色遮罩。可切换至强制透明。',
    actorCutoutNoActor: '画面中未找到可抠取的角色。调整镜头后重试。',
    alphaOpaque: '不透明',
    fileFormatLabel: '格式',
    formatPng: 'PNG',
    formatJpeg: 'JPEG',
    jpegQualityLabel: 'JPEG 质量',
    jpegAlphaWarning: 'JPEG 不支持透明通道，将输出不透明 RGB 图像。',
    sectionOutputFolder: '保存目录',
    outputDirAria: '截图保存目录',
    sectionRecentCaptures: '最近截图',
    recentEmpty: '暂无截图记录',
  },
  'zh-TW': {
    appTitle: '截圖',
    connecting: '正在連線…',
    bridgeUnavailableTitle: '無法連線外掛橋接',
    bridgeUnavailableHelp: '未偵測到宿主 WebView2 橋接。請在 GakuLoader 中開啟此面板。',
    bridgeDisconnected: '外掛工作階段已中斷。請點擊「重新連線」恢復連線。',
    reconnect: '重新連線',
    mockBanner: '預覽模式：本機模擬，不觸發遊戲算繪。',
    previewThemeLabel: '主題',
    previewThemeAria: '預覽主題',
    previewGreenOn: '開啟綠幕',
    previewGreenOff: '關閉綠幕',
    statusReady: '就緒',
    statusWaitingCamera: '等待相機',
    statusWaitingRuntime: '等待初始化',
    greenScreenOn: '綠幕已開啟',
    greenScreenOff: '綠幕未開啟',
    openFolder: '開啟資料夾',
    browse: '瀏覽…',
    captureNow: '截圖 (F7)',
    close: '關閉',
    sectionResolution: '解析度',
    presetNative: '視窗原生',
    presetPortrait1080: '直向 1080p',
    presetPortrait4k: '直向 4K',
    presetCustom: '自訂',
    widthLabel: '寬度',
    heightLabel: '高度',
    apply: '套用',
    highResWarning: '4K 及以上解析度會暫時配置較大的離屏算繪緩衝區。',
    sectionFormatAlpha: '格式與透明通道',
    outputRgba: '透明 RGBA',
    outputRgb: '不透明 RGB',
    alphaModeLabel: '透明通道',
    alphaAuto: '自動綠幕',
    alphaForce: '強制透明',
    alphaActorCutout: '角色去背',
    actorCutoutPng: '角色去背需要 PNG。',
    actorCutoutDirect3D: '角色去背需要 Direct3D 11。切換圖形後端後重試。',
    actorCutoutAttachment: '無法讀取角色遮罩。可切換至強制透明。',
    actorCutoutNoActor: '畫面中找不到可去背的角色。調整鏡頭後重試。',
    alphaOpaque: '不透明',
    fileFormatLabel: '格式',
    formatPng: 'PNG',
    formatJpeg: 'JPEG',
    jpegQualityLabel: 'JPEG 品質',
    jpegAlphaWarning: 'JPEG 不支援透明通道，將輸出不透明 RGB 影像。',
    sectionOutputFolder: '儲存目錄',
    outputDirAria: '截圖儲存目錄',
    sectionRecentCaptures: '最近截圖',
    recentEmpty: '暫無截圖記錄',
  },
  en: {
    appTitle: 'Screenshot',
    connecting: 'Connecting…',
    bridgeUnavailableTitle: 'Plugin bridge unavailable',
    bridgeUnavailableHelp: 'Host WebView2 bridge was not found. Open this panel inside GakuLoader.',
    bridgeDisconnected: 'Plugin session disconnected. Click Reconnect to restore the session.',
    reconnect: 'Reconnect',
    mockBanner: 'Preview mode: simulated locally without game rendering.',
    previewThemeLabel: 'Theme',
    previewThemeAria: 'Preview theme',
    previewGreenOn: 'Enable green screen',
    previewGreenOff: 'Disable green screen',
    statusReady: 'Ready',
    statusWaitingCamera: 'Waiting for camera',
    statusWaitingRuntime: 'Waiting for runtime',
    greenScreenOn: 'Green screen on',
    greenScreenOff: 'Green screen off',
    openFolder: 'Open folder',
    browse: 'Browse…',
    captureNow: 'Capture (F7)',
    close: 'Close',
    sectionResolution: 'Resolution',
    presetNative: 'Window native',
    presetPortrait1080: 'Portrait 1080p',
    presetPortrait4k: 'Portrait 4K',
    presetCustom: 'Custom',
    widthLabel: 'Width',
    heightLabel: 'Height',
    apply: 'Apply',
    highResWarning: '4K and higher resolutions allocate larger offscreen render buffers.',
    sectionFormatAlpha: 'Format and alpha',
    outputRgba: 'RGBA',
    outputRgb: 'RGB',
    alphaModeLabel: 'Alpha mode',
    alphaAuto: 'Auto green screen',
    alphaForce: 'Force transparent',
    alphaActorCutout: 'Actor cutout',
    actorCutoutPng: 'Actor cutout requires PNG.',
    actorCutoutDirect3D: 'Actor cutout requires Direct3D 11. Switch graphics backends and try again.',
    actorCutoutAttachment: 'The actor mask is unavailable. Try Force transparent.',
    actorCutoutNoActor: 'No actors were found in the mask. Adjust the camera and try again.',
    alphaOpaque: 'Opaque',
    fileFormatLabel: 'Format',
    formatPng: 'PNG',
    formatJpeg: 'JPEG',
    jpegQualityLabel: 'JPEG quality',
    jpegAlphaWarning: 'JPEG does not support alpha; output will be opaque RGB.',
    sectionOutputFolder: 'Output folder',
    outputDirAria: 'Screenshot output folder',
    sectionRecentCaptures: 'Recent captures',
    recentEmpty: '暂无截图记录'.length ? 'No screenshots yet.' : 'No screenshots yet.',
  },
  ja: {
    appTitle: 'スクリーンショット',
    connecting: '接続中…',
    bridgeUnavailableTitle: 'プラグインブリッジに接続できません',
    bridgeUnavailableHelp: 'ホストの WebView2 ブリッジが見つかりません。GakuLoader 内でこのパネルを開いてください。',
    bridgeDisconnected: 'セッションが切断されました。「再接続」をクリックして復旧してください。',
    reconnect: '再接続',
    mockBanner: 'プレビューモード：ローカル模擬（ゲーム描画なし）。',
    previewThemeLabel: 'テーマ',
    previewThemeAria: 'プレビューテーマ',
    previewGreenOn: 'グリーンスクリーン有効化',
    previewGreenOff: 'グリーンスクリーン無効化',
    statusReady: '準備完了',
    statusWaitingCamera: 'カメラ待機中',
    statusWaitingRuntime: '初期化待機中',
    greenScreenOn: 'グリーンスクリーン有効',
    greenScreenOff: 'グリーンスクリーン無効',
    openFolder: 'フォルダを開く',
    browse: '参照…',
    captureNow: '撮影 (F7)',
    close: '閉じる',
    sectionResolution: '解像度',
    presetNative: 'ウィンドウ基準',
    presetPortrait1080: '縦画面 1080p',
    presetPortrait4k: '縦画面 4K',
    presetCustom: 'カスタム',
    widthLabel: '幅',
    heightLabel: '高さ',
    apply: '適用',
    highResWarning: '4K 以上の解像度では一時的に大きなオフスクリーンバッファを使用します。',
    sectionFormatAlpha: '形式とアルファ',
    outputRgba: '透過 RGBA',
    outputRgb: '不透明 RGB',
    alphaModeLabel: 'アルファモード',
    alphaAuto: 'グリーンスクリーン自動',
    alphaForce: '強制透過',
    alphaActorCutout: 'キャラクター切り抜き',
    actorCutoutPng: 'キャラクター切り抜きには PNG が必要です。',
    actorCutoutDirect3D: '切り抜きには Direct3D 11 が必要です。グラフィックス API を切り替えてください。',
    actorCutoutAttachment: 'キャラクターのマスクを取得できません。強制透過に切り替えてください。',
    actorCutoutNoActor: '切り抜けるキャラクターが見つかりません。カメラを調整してください。',
    alphaOpaque: '不透明',
    fileFormatLabel: '形式',
    formatPng: 'PNG',
    formatJpeg: 'JPEG',
    jpegQualityLabel: 'JPEG 品質',
    jpegAlphaWarning: 'JPEG は透過非対応のため、不透明 RGB として出力されます。',
    sectionOutputFolder: '保存先フォルダ',
    outputDirAria: 'スクリーンショット保存先フォルダ',
    sectionRecentCaptures: '最近のスクリーンショット',
    recentEmpty: 'スクリーンショットはありません',
  },
} as const

export type I18nKey = keyof (typeof STRINGS)['zh-CN']

export function normalizeUiLanguage(value: unknown): UiLanguage {
  if (value === 'en' || value === 'zh-CN' || value === 'zh-TW' || value === 'ja') {
    return value
  }
  return 'zh-CN'
}

export function t(lang: UiLanguage, key: I18nKey): string {
  return STRINGS[lang]?.[key] ?? STRINGS['zh-CN'][key]
}

export function presetLabel(lang: UiLanguage, id: Exclude<ResolutionPresetId, 'custom'>, fallback: string): string {
  switch (id) {
    case 'native':
      return t(lang, 'presetNative')
    case 'portrait_1080p':
      return t(lang, 'presetPortrait1080')
    case 'portrait_4k':
      return t(lang, 'presetPortrait4k')
    default:
      return fallback
  }
}

export function alphaModeLabel(lang: UiLanguage, mode: AlphaMode): string {
  switch (mode) {
    case 'auto_greenscreen':
      return t(lang, 'alphaAuto')
    case 'force_transparent':
      return t(lang, 'alphaForce')
    case 'actor_cutout':
      return t(lang, 'alphaActorCutout')
    case 'opaque':
      return t(lang, 'alphaOpaque')
  }
}

export function imageFormatLabel(lang: UiLanguage, format: ImageFormat): string {
  return format === 'jpeg' ? t(lang, 'formatJpeg') : t(lang, 'formatPng')
}

export function formatRecentCount(lang: UiLanguage, count: number): string {
  switch (lang) {
    case 'en':
      return `${count}`
    case 'ja':
      return `${count} 件`
    case 'zh-TW':
      return `共 ${count} 筆`
    default:
      return `共 ${count} 条`
  }
}

export function msgInvalidResolution(lang: UiLanguage, max: number): string {
  switch (lang) {
    case 'en':
      return `Invalid resolution: width and height must be 1 to ${max} px. Adjust the values and try again.`
    case 'ja':
      return `解像度エラー：幅と高さは 1〜${max} px の範囲で入力して再試行してください。`
    case 'zh-TW':
      return `解析度設定失敗：寬高須為 1 至 ${max} 像素。請修改後重試。`
    default:
      return `分辨率设置失败：宽高须为 1 至 ${max} 像素。请修改后重试。`
  }
}

export function msgCaptureSubmitted(lang: UiLanguage, ticket: number): string {
  switch (lang) {
    case 'en':
      return `Capture queued (#${ticket}).`
    case 'ja':
      return `撮影タスクを送信しました (#${ticket})。`
    case 'zh-TW':
      return `已提交截圖任務 #${ticket}`
    default:
      return `已提交截图任务 #${ticket}`
  }
}

export function msgCaptureSaved(
  lang: UiLanguage,
  width: number,
  height: number,
  hasAlpha: boolean,
  fileName: string,
): string {
  const alphaTag = hasAlpha ? ' RGBA' : ''
  switch (lang) {
    case 'en':
      return `Saved ${fileName} (${width}×${height}${alphaTag}).`
    case 'ja':
      return `保存しました：${fileName} (${width}×${height}${alphaTag})`
    case 'zh-TW':
      return `截圖已儲存 (${width}×${height}${alphaTag})：${fileName}`
    default:
      return `截图已保存 (${width}×${height}${alphaTag})：${fileName}`
  }
}

export function msgCaptureFailed(lang: UiLanguage, detail: string, actorError?: ActorCutoutError | ''): string {
  switch (actorError) {
    case 'direct3d11':
      return t(lang, 'actorCutoutDirect3D')
    case 'attachment':
      return t(lang, 'actorCutoutAttachment')
    case 'no_actor':
      return t(lang, 'actorCutoutNoActor')
  }
  const cause = detail || (lang === 'en' ? 'unknown error' : lang === 'ja' ? '不明なエラー' : '未知错误')
  switch (lang) {
    case 'en':
      return `Capture failed: ${cause}. Check that the game camera and output folder are ready, then try again.`
    case 'ja':
      return `撮影に失敗しました：${cause}。カメラ状態と保存先フォルダを確認して再試行してください。`
    case 'zh-TW':
      return `截圖失敗：${cause}。請確認遊戲畫面與輸出目錄可用後重試。`
    default:
      return `截图失败：${cause}。请确认游戏画面与输出目录可用后重试。`
  }
}

export function msgFolderOpened(lang: UiLanguage, path: string): string {
  switch (lang) {
    case 'en':
      return `Opened folder: ${path}`
    case 'ja':
      return `フォルダを開きました：${path}`
    case 'zh-TW':
      return `已開啟目錄：${path}`
    default:
      return `已打开目录：${path}`
  }
}

export function msgFolderUpdated(lang: UiLanguage, path: string): string {
  switch (lang) {
    case 'en':
      return `Output folder updated: ${path}`
    case 'ja':
      return `保存先を更新しました：${path}`
    case 'zh-TW':
      return `儲存目錄已更新：${path}`
    default:
      return `保存目录已更新：${path}`
  }
}

export function msgActionFailed(
  lang: UiLanguage,
  action: 'resync' | 'config' | 'capture' | 'openFolder' | 'browseFolder',
  detail: string,
): string {
  const clean = detail.trim() || (lang === 'en' ? 'unknown error' : lang === 'ja' ? '不明なエラー' : '未知错误')
  if (lang === 'en') {
    switch (action) {
      case 'resync':
        return `Refresh failed: ${clean}. Check host connection and retry.`
      case 'config':
        return `Save settings failed: ${clean}. Check input values and file permissions.`
      case 'capture':
        return `Capture request failed: ${clean}. Ensure the scene camera is active and retry.`
      case 'openFolder':
        return `Open folder failed: ${clean}. Verify the folder path exists.`
      case 'browseFolder':
        return `Browse folder failed: ${clean}. Enter the path manually or retry.`
    }
  }
  if (lang === 'ja') {
    switch (action) {
      case 'resync':
        return `状態の更新に失敗しました：${clean}。接続状態を確認して再試行してください。`
      case 'config':
        return `設定の保存に失敗しました：${clean}。入力値と書き込み権限を確認してください。`
      case 'capture':
        return `撮影の開始に失敗しました：${clean}。カメラ状態を確認して再試行してください。`
      case 'openFolder':
        return `フォルダを開けませんでした：${clean}。パスが有効か確認してください。`
      case 'browseFolder':
        return `フォルダの選択に失敗しました：${clean}。パスを手入力するか再試行してください。`
    }
  }
  if (lang === 'zh-TW') {
    switch (action) {
      case 'resync':
        return `重新整理狀態失敗：${clean}。請檢查外掛連線後重試。`
      case 'config':
        return `儲存設定失敗：${clean}。請檢查輸入值與目錄權限。`
      case 'capture':
        return `送出截圖失敗：${clean}。請確認場景相機可用後重試。`
      case 'openFolder':
        return `開啟目錄失敗：${clean}。請確認路徑存在且可存取。`
      case 'browseFolder':
        return `選擇目錄失敗：${clean}。請手動輸入路徑或重試。`
    }
  }
  switch (action) {
    case 'resync':
      return `刷新状态失败：${clean}。请检查插件连接后重试。`
    case 'config':
      return `保存设置失败：${clean}。请检查输入值与目录权限。`
    case 'capture':
      return `提交截图失败：${clean}。请确认场景相机可用后重试。`
    case 'openFolder':
      return `打开目录失败：${clean}。请确认路径存在且可访问。`
    case 'browseFolder':
      return `选择目录失败：${clean}。请手动输入路径或重试。`
  }
}
