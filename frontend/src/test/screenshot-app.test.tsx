import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '@/App'
import { getScreenshotBridge, ScreenshotMockBridgeClient, setScreenshotBridge } from '@/bridge'
import { cn } from '@/lib/utils'
import { screenshotStore } from '@/store'

let bridge: ScreenshotMockBridgeClient

beforeEach(async () => {
  bridge = new ScreenshotMockBridgeClient()
  setScreenshotBridge(bridge)
  screenshotStore.reset()
  await screenshotStore.start()
})

afterEach(() => {
  getScreenshotBridge()?.close()
  bridge.close()
  screenshotStore.reset()
  setScreenshotBridge(null)
  vi.restoreAllMocks()
})

describe('ScreenshotManager UI', () => {
  it('renders resolution presets, live green screen badge, and recent captures', () => {
    render(<App />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('截图')
    expect(screen.getByTestId('runtime-status-badge')).toHaveTextContent('就绪')
    expect(screen.getByTestId('greenscreen-badge')).toHaveTextContent('绿幕已开启')
    expect(screen.getByTestId('active-resolution-badge')).toHaveTextContent('3840×2160')
    expect(screen.getByTestId('effective-alpha-badge')).toHaveTextContent('透明 RGBA')
    expect(screen.getByTestId('recent-captures-list')).toHaveTextContent('Gakumas_20261118_201500_000.png')
  })

  it('switches resolution presets and applies custom WxH dimensions', async () => {
    const user = userEvent.setup()
    const spy = vi.spyOn(bridge, 'request')
    render(<App />)

    await user.click(screen.getByTestId('preset-portrait_4k'))
    await waitFor(() => expect(screen.getByTestId('active-resolution-badge')).toHaveTextContent('2160×3840'))

    await user.click(screen.getByTestId('preset-native'))
    await waitFor(() => expect(screen.getByTestId('active-resolution-badge')).toHaveTextContent('窗口原生 (1920×1080)'))

    await user.click(screen.getByTestId('preset-custom'))
    const wInput = screen.getByLabelText('宽度')
    const hInput = screen.getByLabelText('高度')
    await user.clear(wInput)
    await user.type(wInput, '1600')
    await user.clear(hInput)
    await user.type(hInput, '900')
    await user.click(screen.getByTestId('apply-custom-resolution'))

    await waitFor(() => expect(screen.getByTestId('active-resolution-badge')).toHaveTextContent('1600×900'))
    expect(spy).toHaveBeenCalledWith('config.set', { width: 1600, height: 900 })
  })

  it('reflects live GakuMotion green screen changes and alpha mode selection', async () => {
    render(<App />)
    expect(screen.getByTestId('effective-alpha-badge')).toHaveTextContent('透明 RGBA')

    bridge.setGreenScreen(false)
    await waitFor(() => {
      expect(screen.getByTestId('greenscreen-badge')).toHaveTextContent('绿幕未开启')
      expect(screen.getByTestId('effective-alpha-badge')).toHaveTextContent('不透明 RGB')
    })

    await screenshotStore.setAlphaMode('force_transparent')
    await waitFor(() => {
      expect(screen.getByTestId('effective-alpha-badge')).toHaveTextContent('透明 RGBA')
    })

    await screenshotStore.setImageFormat('jpeg')
    await waitFor(() => {
      expect(screen.getByTestId('effective-alpha-badge')).toHaveTextContent('不透明 RGB')
    })
  })

  it('offers actor cutout without green screen and keeps it restricted to PNG', async () => {
    const user = userEvent.setup()
    const spy = vi.spyOn(bridge, 'request')
    render(<App />)

    act(() => bridge.setGreenScreen(false))
    await act(async () => {
      await user.click(screen.getByRole('combobox', { name: '透明通道' }))
      await user.click(screen.getByRole('option', { name: '角色抠图' }))
    })
    await waitFor(() => {
      expect(spy).toHaveBeenCalledWith('config.set', { alphaMode: 'actor_cutout' })
      expect(screen.getByTestId('effective-alpha-badge')).toHaveTextContent('透明 RGBA')
    })

    await act(async () => {
      await user.click(screen.getByRole('combobox', { name: '格式' }))
    })
    expect(screen.getByRole('option', { name: 'JPEG' })).toHaveAttribute('data-disabled')
    await act(async () => {
      await user.keyboard('{Escape}')
    })

    act(() => bridge.push('capture.completed', {
      ticket: 1,
      ok: false,
      path: '',
      fileName: '',
      width: 0,
      height: 0,
      imageFormat: 'png',
      hasAlpha: false,
      sizeBytes: 0,
      timestamp: '',
      error: 'No actor pixels in the deferred mask',
      actorCutoutError: 'no_actor',
    }))
    await waitFor(() => {
      expect(screen.getByTestId('action-notice')).toHaveTextContent('画面中未找到可抠取的角色。')
    })
  })

  it('triggers capture.take and appends completed screenshot to recent captures', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.click(screen.getByTestId('capture-now-button'))
    await waitFor(() => {
      expect(screen.getByTestId('recent-captures-list')).toHaveTextContent('Gakumas_mock_0001.png')
      expect(screen.getByTestId('action-notice')).toHaveTextContent('截图已保存')
    })
  })

  it('browses and opens output folder and handles bridge reconnect', async () => {
    const user = userEvent.setup()
    const spy = vi.spyOn(bridge, 'request')
    render(<App />)

    await user.click(screen.getByTestId('browse-folder-button'))
    await waitFor(() => {
      expect(screen.getByLabelText('截图保存目录')).toHaveValue('D:\\Captures\\Gakumas')
    })

    await user.click(screen.getByTestId('open-folder-button'))
    expect(spy).toHaveBeenCalledWith('folder.open', {})

    bridge.push('bridge.closed', { reason: 'detach' })
    await waitFor(() => expect(screen.getByRole('button', { name: '重新连接' })).toBeInTheDocument())
    await user.click(screen.getByRole('button', { name: '重新连接' }))
    await waitFor(() => expect(screen.getByTestId('capture-now-button')).toBeInTheDocument())
  })

  it('rejects out-of-range custom resolution and reacts to appearance.changed theme events', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.click(screen.getByTestId('preset-custom'))
    const wInput = screen.getByLabelText('宽度')
    await user.clear(wInput)
    await user.type(wInput, '9999')
    await user.click(screen.getByTestId('apply-custom-resolution'))
    await waitFor(() => {
      expect(screen.getByTestId('action-notice')).toHaveTextContent('分辨率设置失败')
    })

    bridge.setAppearance(2, 1.25)
    await waitFor(() => {
      expect(document.documentElement.dataset.theme).toBe('paper')
      expect(document.documentElement.dataset.gakuTheme).toBe('paper')
      expect(document.documentElement.style.zoom).toBe('1.25')
    })
  })

  it('syncs 4 host languages via language.changed and updates documentElement.lang', async () => {
    render(<App />)
    expect(document.documentElement.lang).toBe('zh-CN')

    act(() => {
      bridge.setLanguage('en')
    })
    await waitFor(() => {
      expect(document.documentElement.lang).toBe('en')
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Screenshot')
      expect(screen.getByTestId('runtime-status-badge')).toHaveTextContent('Ready')
    })

    act(() => {
      bridge.setLanguage('zh-TW')
    })
    await waitFor(() => {
      expect(document.documentElement.lang).toBe('zh-TW')
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('截圖')
    })

    act(() => {
      bridge.setLanguage('ja')
    })
    await waitFor(() => {
      expect(document.documentElement.lang).toBe('ja')
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('スクリーンショット')
    })
  })

  it('shows concise empty state when there are no recent captures', async () => {
    const emptyBridge = new ScreenshotMockBridgeClient({ recentCaptures: [] })
    setScreenshotBridge(emptyBridge)
    screenshotStore.reset()
    await screenshotStore.start()
    render(<App />)
    expect(screen.getByTestId('recent-captures-empty')).toHaveTextContent('暂无截图记录')
    emptyBridge.close()
  })

  it('preserves foreground text colors when merging custom text-gaku-* font-size tokens', () => {
    const merged = cn('bg-primary text-primary-foreground', 'text-gaku-base').split(/\s+/)
    expect(merged).toContain('bg-primary')
    expect(merged).toContain('text-primary-foreground')
    expect(merged).toContain('text-gaku-base')

    const overriddenSize = cn('text-gaku-base text-primary-foreground', 'text-gaku-sm').split(/\s+/)
    expect(overriddenSize).toContain('text-primary-foreground')
    expect(overriddenSize).toContain('text-gaku-sm')
    expect(overriddenSize).not.toContain('text-gaku-base')

    render(<App />)
    const captureBtn = screen.getByTestId('capture-now-button')
    expect(captureBtn.className.split(/\s+/)).toContain('text-primary-foreground')
    expect(captureBtn.className.split(/\s+/)).toContain('text-gaku-base')

    const selectedPresetBtn = screen.getByTestId('preset-4k')
    expect(selectedPresetBtn.className.split(/\s+/)).toContain('text-primary-foreground')
    expect(selectedPresetBtn.className.split(/\s+/)).toContain('text-gaku-sm')
  })
})
