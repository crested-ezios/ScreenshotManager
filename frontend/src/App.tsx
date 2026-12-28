import * as React from 'react'
import {
  RiCameraLensFill,
  RiCheckFill,
  RiErrorWarningFill,
  RiFileSearchFill,
  RiFlaskFill,
  RiFolderOpenFill,
  RiLoader4Fill,
  RiPlugFill,
  RiRefreshFill,
} from '@remixicon/react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Slider } from '@/components/ui/slider'
import { TooltipProvider } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'
import { getScreenshotBridge, ScreenshotMockBridgeClient } from './bridge'
import { useScreenshotAppearanceEffect, useScreenshotLanguageEffect, useScreenshotTextInputBridge } from './hooks'
import {
  alphaModeLabel,
  formatRecentCount,
  imageFormatLabel,
  presetLabel,
  t,
} from './i18n'
import {
  ALPHA_MODE_VALUES,
  MAX_CAPTURE_DIMENSION,
  RESOLUTION_PRESETS,
  formatFileSize,
  resolvePresetId,
  type AlphaMode,
  type ImageFormat,
  type UiLanguage,
} from './protocol'
import { screenshotStore, useScreenshotStore } from './store'

function isStandalonePreview(): boolean {
  if (import.meta.env.MODE === 'preview') return true
  if (typeof window === 'undefined') return false
  return new URLSearchParams(window.location.search).get('preview') === '1'
}

const PREVIEW_THEMES = [
  { value: 0, label: 'Dark' },
  { value: 1, label: 'Sapphire' },
  { value: 2, label: 'Paper' },
  { value: 3, label: 'Apple Light' },
  { value: 4, label: 'Apple Dark' },
]

function BootScreen({
  lang,
  error,
  canReconnect,
}: {
  lang: UiLanguage
  error: string | null
  canReconnect: boolean
}) {
  return (
    <div className="flex h-full min-h-full w-full flex-col items-center justify-center gap-4 bg-background p-6 text-muted-foreground">
      {error ? (
        <div className="flex max-w-md flex-col items-center gap-3 rounded-md border bg-card p-6 text-center">
          <div className="flex size-10 items-center justify-center rounded-md bg-destructive/15 text-destructive">
            <RiPlugFill className="size-5" />
          </div>
          <div className="space-y-1">
            <p className="text-gaku-md font-medium text-foreground">{t(lang, 'bridgeUnavailableTitle')}</p>
            <p className="text-gaku-xs leading-relaxed text-muted-foreground">{error}</p>
          </div>
          {canReconnect && (
            <Button type="button" variant="outline" size="sm" onClick={() => void screenshotStore.restart()}>
              <RiRefreshFill className="size-4" />
              {t(lang, 'reconnect')}
            </Button>
          )}
        </div>
      ) : (
        <div className="flex flex-col items-center gap-2.5">
          <RiLoader4Fill className="size-7 animate-spin text-primary" />
          <p className="text-gaku-base">{t(lang, 'connecting')}</p>
        </div>
      )}
    </div>
  )
}

function PreviewToolbar({ lang }: { lang: UiLanguage }) {
  const appearance = useScreenshotStore((s) => s.appearance)
  const greenScreen = useScreenshotStore((s) => s.capabilities.greenScreenDetected)
  const bridge = getScreenshotBridge()
  const mock = bridge instanceof ScreenshotMockBridgeClient ? bridge : null
  if (!mock) return null
  return (
    <div className="ml-auto flex flex-wrap items-center gap-2" data-testid="preview-toolbar">
      <label className="flex items-center gap-1.5 text-gaku-xs">
        <span className="text-muted-foreground">{t(lang, 'previewThemeLabel')}</span>
        <select
          aria-label={t(lang, 'previewThemeAria')}
          className="h-7 rounded border bg-background px-2 text-gaku-xs text-foreground"
          value={appearance.theme}
          onChange={(e) => mock.setAppearance(Number(e.target.value), appearance.uiScale)}
        >
          {PREVIEW_THEMES.map((theme) => (
            <option key={theme.value} value={theme.value}>
              {theme.label}
            </option>
          ))}
        </select>
      </label>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="h-7 min-h-7 px-2.5 text-gaku-xs"
        onClick={() => mock.setGreenScreen(!greenScreen)}
      >
        {greenScreen ? t(lang, 'previewGreenOff') : t(lang, 'previewGreenOn')}
      </Button>
    </div>
  )
}

export default function App() {
  const ready = useScreenshotStore((s) => s.ready)
  const connected = useScreenshotStore((s) => s.connected)
  const bridgeKind = useScreenshotStore((s) => s.bridgeKind)
  const error = useScreenshotStore((s) => s.error)
  const actionNotice = useScreenshotStore((s) => s.actionNotice)
  const busyCapture = useScreenshotStore((s) => s.busyCapture)
  const busyBrowse = useScreenshotStore((s) => s.busyBrowse)
  const language = useScreenshotStore((s) => s.language)
  const config = useScreenshotStore((s) => s.config)
  const capabilities = useScreenshotStore((s) => s.capabilities)
  const captureStatus = useScreenshotStore((s) => s.captureStatus)
  const recentCaptures = useScreenshotStore((s) => s.recentCaptures)
  const appearance = useScreenshotStore((s) => s.appearance)
  const supportedMethods = useScreenshotStore((s) => s.supportedMethods)

  const [customActive, setCustomActive] = React.useState(false)
  const [customWidthText, setCustomWidthText] = React.useState(() =>
    String(config.width > 0 ? config.width : 1920),
  )
  const [customHeightText, setCustomHeightText] = React.useState(() =>
    String(config.height > 0 ? config.height : 1080),
  )
  const [dirText, setDirText] = React.useState(config.outputDir)

  React.useEffect(() => {
    void screenshotStore.start()
  }, [])

  React.useEffect(() => {
    if (config.width > 0 && config.height > 0) {
      setCustomWidthText(String(config.width))
      setCustomHeightText(String(config.height))
    }
  }, [config.width, config.height])

  React.useEffect(() => {
    setDirText(config.outputDir)
  }, [config.outputDir])

  useScreenshotAppearanceEffect(appearance)
  useScreenshotLanguageEffect(language)
  useScreenshotTextInputBridge(supportedMethods.includes('shell.setTextInputActive'))

  const detectedPresetId = resolvePresetId(config.width, config.height)
  const activePresetId = customActive && detectedPresetId !== 'custom' ? 'custom' : detectedPresetId

  const actorCutout = config.alphaMode === 'actor_cutout'
  const actorCutoutNeedsPng = actorCutout && config.imageFormat === 'jpeg'
  const effectiveAlphaActive =
    config.imageFormat === 'png' &&
    (actorCutout || config.alphaMode === 'force_transparent' ||
      (config.alphaMode === 'auto_greenscreen' && capabilities.greenScreenDetected))

  const effectiveWidth = config.width === 0 ? capabilities.windowWidth : config.width
  const effectiveHeight = config.height === 0 ? capabilities.windowHeight : config.height
  const highResWarning = Math.max(effectiveWidth, effectiveHeight) >= 3840

  const handleApplyCustom = () => {
    const w = Number.parseInt(customWidthText.trim(), 10)
    const h = Number.parseInt(customHeightText.trim(), 10)
    void screenshotStore.setCustomResolution(w, h)
  }

  const handleApplyOutputDir = () => {
    const trimmed = dirText.trim()
    if (trimmed && trimmed !== config.outputDir) {
      void screenshotStore.setOutputDir(trimmed)
    }
  }

  const standalonePreview = isStandalonePreview()

  return (
    <TooltipProvider delayDuration={250}>
      {!ready || !connected ? (
        <BootScreen
          lang={language}
          error={error ?? (ready ? t(language, 'bridgeDisconnected') : null)}
          canReconnect={ready}
        />
      ) : (
        <div className="flex h-full min-h-full w-full flex-col overflow-hidden bg-background text-foreground">
          {bridgeKind === 'mock' && (
            <Alert variant="warning" className="rounded-none border-x-0 border-t-0 py-2" data-testid="mock-banner">
              <RiFlaskFill className="size-4" />
              <AlertDescription className="flex flex-wrap items-center gap-2 text-gaku-xs">
                <span>{t(language, 'mockBanner')}</span>
                {standalonePreview && <PreviewToolbar lang={language} />}
              </AlertDescription>
            </Alert>
          )}

          {/* Header */}
          <header className="flex w-full shrink-0 flex-wrap items-center justify-between gap-3 border-b bg-card px-5 py-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-gaku-title font-semibold leading-tight tracking-tight">{t(language, 'appTitle')}</h1>
              <Badge
                variant={capabilities.cameraAvailable ? 'success' : 'muted'}
                data-testid="runtime-status-badge"
              >
                {capabilities.cameraAvailable
                  ? t(language, 'statusReady')
                  : capabilities.runtimeReady
                    ? t(language, 'statusWaitingCamera')
                    : t(language, 'statusWaitingRuntime')}
              </Badge>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void screenshotStore.openFolder()}
                data-testid="header-open-folder"
              >
                <RiFolderOpenFill className="size-4" />
                {t(language, 'openFolder')}
              </Button>
              <Button
                type="button"
                disabled={busyCapture || !capabilities.cameraAvailable || actorCutoutNeedsPng}
                onClick={() => void screenshotStore.takeCapture()}
                data-testid="capture-now-button"
              >
                {busyCapture || captureStatus.inFlight ? (
                  <RiLoader4Fill className="size-4 animate-spin" />
                ) : (
                  <RiCameraLensFill className="size-4" />
                )}
                {t(language, 'captureNow')}
              </Button>
            </div>
          </header>

          {/* Main scrollable body */}
          <main className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
            <div className="w-full space-y-4">
              {actionNotice && (
                <Alert
                  variant={actionNotice.kind === 'error' ? 'destructive' : actionNotice.kind === 'success' ? 'info' : 'default'}
                  data-testid="action-notice"
                >
                  {actionNotice.kind === 'error' ? (
                    <RiErrorWarningFill className="size-4" />
                  ) : (
                    <RiCheckFill className="size-4" />
                  )}
                  <AlertDescription className="flex items-center justify-between gap-2 text-gaku-base">
                    <span className="break-all">{actionNotice.text}</span>
                    <button
                      type="button"
                      className="shrink-0 text-gaku-sm text-muted-foreground underline hover:text-foreground"
                      onClick={() => screenshotStore.clearNotice()}
                    >
                      {t(language, 'close')}
                    </button>
                  </AlertDescription>
                </Alert>
              )}

              <div className="grid gap-4 lg:grid-cols-2">
                {/* Resolution Card */}
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="flex flex-wrap items-center justify-between gap-2 text-gaku-md">
                      <span>{t(language, 'sectionResolution')}</span>
                      <Badge variant="outline" className="font-mono text-gaku-xs" data-testid="active-resolution-badge">
                        {config.width === 0
                          ? `${t(language, 'presetNative')}${effectiveWidth > 0 ? ` (${effectiveWidth}×${effectiveHeight})` : ''}`
                          : `${config.width}×${config.height}`}
                      </Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {RESOLUTION_PRESETS.map((preset) => {
                        const selected = activePresetId === preset.id
                        return (
                          <Button
                            key={preset.id}
                            type="button"
                            variant={selected ? 'default' : 'outline'}
                            size="sm"
                            className="justify-center px-2.5"
                            data-testid={`preset-${preset.id}`}
                            onClick={() => {
                              setCustomActive(false)
                              void screenshotStore.applyPreset(preset)
                            }}
                          >
                            {presetLabel(language, preset.id, preset.label)}
                          </Button>
                        )
                      })}
                      <Button
                        type="button"
                        variant={activePresetId === 'custom' ? 'default' : 'outline'}
                        size="sm"
                        className="justify-center px-2.5 sm:col-span-3"
                        data-testid="preset-custom"
                        onClick={() => setCustomActive(true)}
                      >
                        {t(language, 'presetCustom')}
                      </Button>
                    </div>

                    {(activePresetId === 'custom' || customActive) && (
                      <div
                        className="flex flex-wrap items-end gap-2 rounded-md border bg-muted/40 p-3"
                        data-testid="custom-resolution-panel"
                      >
                        <div className="min-w-[96px] flex-1 space-y-1.5">
                          <Label htmlFor="custom-width" className="text-muted-foreground">
                            {t(language, 'widthLabel')}
                          </Label>
                          <Input
                            id="custom-width"
                            type="number"
                            min={1}
                            max={MAX_CAPTURE_DIMENSION}
                            className="font-mono"
                            value={customWidthText}
                            onChange={(e) => setCustomWidthText(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleApplyCustom()
                            }}
                          />
                        </div>
                        <span className="pb-2 text-gaku-base text-muted-foreground">×</span>
                        <div className="min-w-[96px] flex-1 space-y-1.5">
                          <Label htmlFor="custom-height" className="text-muted-foreground">
                            {t(language, 'heightLabel')}
                          </Label>
                          <Input
                            id="custom-height"
                            type="number"
                            min={1}
                            max={MAX_CAPTURE_DIMENSION}
                            className="font-mono"
                            value={customHeightText}
                            onChange={(e) => setCustomHeightText(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleApplyCustom()
                            }}
                          />
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          data-testid="apply-custom-resolution"
                          onClick={handleApplyCustom}
                        >
                          {t(language, 'apply')}
                        </Button>
                      </div>
                    )}

                    {highResWarning && (
                      <p className="rounded border border-warning/40 bg-warning/10 px-3 py-2 text-gaku-xs leading-relaxed text-warning">
                        {t(language, 'highResWarning')}
                      </p>
                    )}
                  </CardContent>
                </Card>

                {/* Format & Alpha Card */}
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="flex flex-wrap items-center justify-between gap-2 text-gaku-md">
                      <span>{t(language, 'sectionFormatAlpha')}</span>
                      <Badge variant={effectiveAlphaActive ? 'success' : 'secondary'} data-testid="effective-alpha-badge">
                        {effectiveAlphaActive ? t(language, 'outputRgba') : t(language, 'outputRgb')}
                      </Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3.5">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <Label htmlFor="alpha-mode-select">{t(language, 'alphaModeLabel')}</Label>
                        <Badge
                          variant={capabilities.greenScreenDetected ? 'success' : 'muted'}
                          data-testid="greenscreen-badge"
                        >
                          {capabilities.greenScreenDetected
                            ? t(language, 'greenScreenOn')
                            : t(language, 'greenScreenOff')}
                        </Badge>
                      </div>
                      <Select
                        value={config.alphaMode}
                        onValueChange={(value) => void screenshotStore.setAlphaMode(value as AlphaMode)}
                      >
                        <SelectTrigger id="alpha-mode-select" aria-label={t(language, 'alphaModeLabel')}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {ALPHA_MODE_VALUES.map((mode) => (
                            <SelectItem
                              key={mode}
                              value={mode}
                              disabled={mode === 'actor_cutout' && config.imageFormat === 'jpeg'}
                            >
                              {alphaModeLabel(language, mode)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <Separator />

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="format-select">{t(language, 'fileFormatLabel')}</Label>
                        <Select
                          value={config.imageFormat}
                          onValueChange={(value) => void screenshotStore.setImageFormat(value as ImageFormat)}
                        >
                          <SelectTrigger id="format-select" aria-label={t(language, 'fileFormatLabel')}>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="png">{imageFormatLabel(language, 'png')}</SelectItem>
                            <SelectItem value="jpeg" disabled={actorCutout}>{imageFormatLabel(language, 'jpeg')}</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <Label
                            htmlFor="jpeg-quality-slider"
                            className={cn(config.imageFormat !== 'jpeg' && 'text-muted-foreground')}
                          >
                            {t(language, 'jpegQualityLabel')}
                          </Label>
                          <span className="font-mono text-gaku-sm tabular-nums text-muted-foreground" data-testid="jpeg-quality-value">
                            {config.jpegQuality}%
                          </span>
                        </div>
                        <div className="flex h-gaku-control items-center">
                          <Slider
                            id="jpeg-quality-slider"
                            aria-label={t(language, 'jpegQualityLabel')}
                            min={1}
                            max={100}
                            step={1}
                            disabled={config.imageFormat !== 'jpeg'}
                            value={[config.jpegQuality]}
                            onValueChange={(vals) => {
                              if (vals[0] !== undefined) void screenshotStore.setJpegQuality(vals[0])
                            }}
                          />
                        </div>
                      </div>
                    </div>

                    {actorCutoutNeedsPng && (
                      <p className="text-gaku-xs leading-relaxed text-warning">
                        {t(language, 'actorCutoutPng')}
                      </p>
                    )}
                    {config.imageFormat === 'jpeg' && !actorCutout && config.alphaMode !== 'opaque' && (
                      <p className="text-gaku-xs leading-relaxed text-warning">
                        {t(language, 'jpegAlphaWarning')}
                      </p>
                    )}
                  </CardContent>
                </Card>
              </div>

              {/* Output Folder */}
              <Card>
                <CardHeader className="pb-2.5">
                  <CardTitle className="text-gaku-md">
                    <Label htmlFor="output-dir-input" className="text-gaku-md font-semibold">
                      {t(language, 'sectionOutputFolder')}
                    </Label>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap items-center gap-2">
                    <Input
                      id="output-dir-input"
                      aria-label={t(language, 'outputDirAria')}
                      className="min-w-[220px] flex-1 font-mono"
                      value={dirText}
                      onChange={(e) => setDirText(e.target.value)}
                      onBlur={handleApplyOutputDir}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleApplyOutputDir()
                      }}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={busyBrowse}
                      data-testid="browse-folder-button"
                      onClick={() => void screenshotStore.browseFolder()}
                    >
                      <RiFileSearchFill className="size-4" />
                      {t(language, 'browse')}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      data-testid="open-folder-button"
                      onClick={() => void screenshotStore.openFolder()}
                    >
                      <RiFolderOpenFill className="size-4" />
                      {t(language, 'openFolder')}
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* Recent Captures (flattened list, no nested Card) */}
              <section className="space-y-2" aria-labelledby="recent-captures-heading">
                <div className="flex items-center justify-between px-0.5">
                  <h2 id="recent-captures-heading" className="text-gaku-md font-semibold tracking-tight">
                    {t(language, 'sectionRecentCaptures')}
                  </h2>
                  <span className="text-gaku-xs text-muted-foreground">
                    {formatRecentCount(language, recentCaptures.length)}
                  </span>
                </div>
                {recentCaptures.length === 0 ? (
                  <div
                    className="rounded-md border border-dashed bg-card px-4 py-5 text-center text-gaku-sm text-muted-foreground"
                    data-testid="recent-captures-empty"
                  >
                    {t(language, 'recentEmpty')}
                  </div>
                ) : (
                  <div className="divide-y rounded-md border bg-card" data-testid="recent-captures-list">
                    {recentCaptures.map((item) => (
                      <div
                        key={item.id}
                        className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 text-gaku-base"
                      >
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="break-all font-mono text-gaku-base font-medium text-foreground">{item.fileName}</div>
                          <div className="break-all font-mono text-gaku-xs text-muted-foreground">{item.path}</div>
                        </div>
                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                          <Badge variant="outline" className="font-mono text-gaku-micro">
                            {item.width}×{item.height}
                          </Badge>
                          <Badge variant={item.hasAlpha ? 'success' : 'secondary'} className="text-gaku-micro">
                            {item.imageFormat.toUpperCase()} {item.hasAlpha ? 'RGBA' : 'RGB'}
                          </Badge>
                          <span className="min-w-[4.5rem] text-right font-mono text-gaku-xs text-muted-foreground tabular-nums">
                            {formatFileSize(item.sizeBytes)}
                          </span>
                          <span className="hidden text-gaku-xs text-muted-foreground sm:inline">
                            {item.timestamp}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </main>
        </div>
      )}
    </TooltipProvider>
  )
}
