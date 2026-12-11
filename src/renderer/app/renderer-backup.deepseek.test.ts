import type { DeepSeekImportResult } from '@chatbox/core/importers/deepseek'
import { beforeEach, expect, it, vi } from 'vitest'
import { rendererBackupService } from './renderer-backup'

const mocks = vi.hoisted(() => ({
  import: vi.fn(),
  download: vi.fn(),
  click: vi.fn(),
  auto: vi.fn(),
  dispose: vi.fn(),
  refresh: vi.fn(),
  settingsReload: vi.fn(),
  memoryReload: vi.fn(),
  copilotsReload: vi.fn(),
}))
vi.mock('@chatbox/core/application/session', () => ({ SessionRowMigration: class {}, SessionRowWriteQueue: class {} }))
vi.mock('@chatbox/core/backup-export', () => ({ exportBackupStream: vi.fn() }))
vi.mock('@chatbox/core/backup-host', () => ({
  cleanupBackupImport: vi.fn(),
  commitBackupSettings: vi.fn(),
  createBackupExportSource: vi.fn(),
  createBackupImportTarget: vi.fn(),
}))
vi.mock('@chatbox/core/backup-import', () => ({ importBackup: vi.fn() }))
vi.mock('@chatbox/core/importers/deepseek', () => ({ importDeepSeekArchive: mocks.import }))
vi.mock('@/adapters/backup-resources', () => ({ createRendererBackupResources: () => ({}) }))
vi.mock('@/adapters/CurrentSessionRecordStore', () => ({ CurrentSessionRecordStore: class {} }))
vi.mock('@/adapters/deepseek-download', async (original) => ({
  ...(await original<typeof import('@/adapters/deepseek-download')>()),
  downloadDeepSeekArchive: mocks.download,
}))
vi.mock('@/platform', () => ({
  default: { type: 'web', getSessionRowStore: () => ({}), getSessionMetaStorage: () => ({}) },
}))
vi.mock('@/storage/BackupWorkspace', () => ({
  IndexedDBBackupWorkspace: class {
    dispose = mocks.dispose
  },
}))
vi.mock('@/stores/memoryRuntime', () => ({
  reloadCopilotDefinitions: mocks.copilotsReload,
  rendererMemoryService: { reload: mocks.memoryReload },
}))
vi.mock('./renderer-application', () => ({
  rendererApplication: {
    settings: { reloadFromStorage: mocks.settingsReload },
    sessions: { reloadFromStorage: mocks.refresh },
    queryClient: { resetQueries: () => Promise.resolve() },
  },
}))

const imported = (patch: Partial<DeepSeekImportResult> = {}): DeepSeekImportResult => ({
  total: 2,
  processed: 2,
  importedSessions: 1,
  importedMessages: 2,
  importedImages: 0,
  skippedSessions: 1,
  importedConversations: [{ id: 'local', name: 'Private title' }],
  issueCount: 0,
  issues: [],
  cancelled: false,
  ...patch,
})
beforeEach(() => {
  vi.clearAllMocks()
  mocks.import.mockResolvedValue(imported())
  mocks.download.mockResolvedValue({ source: new Blob(['zip']), close: () => Promise.resolve() })
  mocks.dispose.mockResolvedValue(undefined)
  mocks.refresh.mockResolvedValue(undefined)
})
it.each(['zip', 'link'] as const)('imports an accepted %s source and finishes the task', async (source) => {
  const input = source === 'zip' ? new Blob(['zip']) : 'https://example.com/export.zip?Signature=a%2Bb'
  await rendererBackupService.importDeepSeek(input, 'Failed')
  expect(rendererBackupService.getSnapshot()).toBeNull()
  if (source === 'link') expect(mocks.download.mock.calls[0][0]).toBe(input)
})
it.each(['invalid', 'http://example.com/export.zip', 'https://user:password@example.com/export.zip'])(
  'rejects invalid URL %s before downloading',
  async (url) => {
    await expect(rendererBackupService.importDeepSeek(url, 'Failed')).rejects.toThrow()
    expect(mocks.download).not.toHaveBeenCalled()
    expect(rendererBackupService.getSnapshot()).toBeNull()
  }
)
it('does not report a duplicate start while a task is active and retains its original source', async () => {
  let finish: (result: DeepSeekImportResult) => void = () => {}
  mocks.import.mockReturnValueOnce(
    new Promise<DeepSeekImportResult>((resolve) => {
      finish = resolve
    })
  )
  const first = rendererBackupService.importDeepSeek(new Blob(['zip']), 'Failed')
  expect(rendererBackupService.getSnapshot()?.deepSeekSource).toBe('zip')
  try {
    await expect(rendererBackupService.importDeepSeek('https://example.com/export.zip', 'Failed')).rejects.toThrow(
      'already in progress'
    )
    expect(rendererBackupService.getSnapshot()?.deepSeekSource).toBe('zip')
  } finally {
    finish(imported())
    await first
  }
})
it.each([{ cancelled: true }, { error: 'Storage failure' }, { importedSessions: 0 }])(
  'clears the task for a non-successful result %j',
  async (patch) => {
    mocks.import.mockResolvedValueOnce(imported(patch))
    await rendererBackupService.importDeepSeek(new Blob(['zip']), 'Failed')
    }
)
it('counts an accepted download attempt but not its network failure as success', async () => {
  mocks.download.mockRejectedValueOnce(new Error('Network failed'))
  await expect(rendererBackupService.importDeepSeek('https://example.com/export.zip', 'Failed')).rejects.toThrow(
    'Network failed'
  )
  expect(rendererBackupService.getSnapshot()).toBeNull()
  expect(rendererBackupService.getSnapshot()).toBeNull()
})

it('does not report success when cancellation is requested during final list refresh', async () => {
  mocks.refresh.mockImplementationOnce(() => {
    rendererBackupService.cancel()
    return Promise.resolve()
  })
  const result = await rendererBackupService.importDeepSeek(new Blob(['zip']), 'Failed')
  expect(result.importedSessions).toBe(1)
})

it('keeps current global preferences when importing conversations only', async () => {
  await rendererBackupService.importDeepSeek(new Blob(['zip']), 'Failed')
  expect(mocks.refresh).toHaveBeenCalledOnce()
  expect(mocks.settingsReload).not.toHaveBeenCalled()
  expect(mocks.memoryReload).not.toHaveBeenCalled()
  expect(mocks.copilotsReload).not.toHaveBeenCalled()
})
