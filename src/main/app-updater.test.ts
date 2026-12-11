import { EventEmitter } from 'node:events'
import type { BrowserWindow } from 'electron'
import { ipcMain } from 'electron'
import { autoUpdater } from 'electron-updater'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AppUpdater } from './app-updater'

vi.mock('electron', () => ({
  ipcMain: { handle: vi.fn(), removeHandler: vi.fn() },
}))

vi.mock('electron-updater', () => ({
  autoUpdater: Object.assign(new EventEmitter(), {
    setFeedURL: vi.fn(),
    checkForUpdates: vi.fn(),
  }),
}))

vi.mock('./store-node', () => ({
  getSettings: () => ({ autoUpdate: false, betaUpdate: false }),
}))

vi.mock('./util', () => ({
  getLogger: () => ({ transports: { file: {} }, error: vi.fn(), info: vi.fn() }),
}))

function setup() {
  const send = vi.fn()
  const window = { webContents: { send }, isDestroyed: () => false } as unknown as BrowserWindow
  new AppUpdater(() => window)
  const check = vi.mocked(ipcMain.handle).mock.calls.find(([channel]) => channel === 'updater:check')?.[1]
  if (!check) throw new Error('Expected updater:check IPC handler')
  return { send, check: () => check({} as Parameters<typeof check>[0]) }
}

beforeEach(() => {
  vi.resetAllMocks()
  autoUpdater.removeAllListeners()
})

// This fork ships no update feed: the previous endpoints belonged to the removed
// Chatbox AI service, so a check must stay a local no-op instead of contacting them.
describe('desktop update checks without a feed', () => {
  it('reports not-available without contacting any update server', async () => {
    const { send, check } = setup()

    await expect(check()).resolves.toEqual({ started: true })

    expect(autoUpdater.setFeedURL).not.toHaveBeenCalled()
    expect(autoUpdater.checkForUpdates).not.toHaveBeenCalled()
    expect(send.mock.calls).toEqual([['updater:not-available', undefined]])
  })

  it('still forwards updater events to the renderer', () => {
    const { send } = setup()

    autoUpdater.emit('error', new Error('offline'))

    expect(send.mock.calls).toEqual([['updater:error', { message: 'offline' }]])
  })
})
