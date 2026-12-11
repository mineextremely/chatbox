import type { ImageGenerationServiceOptions } from '@chatbox/core/application/image-generation'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  options: undefined as ImageGenerationServiceOptions | undefined,
  service: {
    subscribe: vi.fn(),
    subscribeRecords: vi.fn(),
    getSnapshot: vi.fn(),
    start: vi.fn(),
    cancel: vi.fn(),
    getRecord: vi.fn(),
    resume: vi.fn(),
    retry: vi.fn(),
  },
  bridge: {},
  setCurrentRecordId: vi.fn(),
  setCurrentGeneratingId: vi.fn(),
  getModel: vi.fn(),
  getImage: vi.fn(),
  capabilities: vi.fn(),
  normalize: vi.fn(async (data: string) => data),
  storage: {},
  blobs: {},
  config: { uuid: 'config' },
  settings: { providers: {} },
}))

vi.mock('@chatbox/core/application/image-generation', () => ({
  ImageGenerationService: class {
    constructor(options: ImageGenerationServiceOptions) {
      mocks.options = options
      Object.assign(this, mocks.service)
    }
  },
}))
vi.mock('@chatbox/react', () => ({ getImageGenerationQueryBridge: () => mocks.bridge }))
vi.mock('@shared/providers', () => ({ getModel: mocks.getModel }))
vi.mock('@/adapters', () => ({ createModelDependencies: async () => ({ storage: { getImage: mocks.getImage } }) }))
vi.mock('@/adapters/CurrentBlobStorage', () => ({ currentBlobStorage: mocks.blobs }))
vi.mock('@/packages/image-model-catalog', () => ({ getImageModelCapabilities: mocks.capabilities }))
vi.mock('@/i18n', () => ({ default: { t: (key: string) => key } }))
vi.mock('@/packages/normalizeReferenceImage', () => ({ normalizeReferenceImage: mocks.normalize }))
vi.mock('@/platform', () => ({
  default: { getConfig: async () => mocks.config, getImageGenerationStorage: () => mocks.storage },
}))
vi.mock('@/storage/StoreStorage', () => ({ StorageKeyGenerator: { picture: (key: string) => `picture:${key}:uuid` } }))
vi.mock('./imageGenerationStore', () => ({
  imageGenerationStore: {
    getState: () => ({
      currentRecordId: null,
      setCurrentRecordId: mocks.setCurrentRecordId,
    }),
  },
}))
vi.mock('./queryClient', () => ({ queryClient: {} }))
vi.mock('./settingsStore', () => ({
  settingsStore: { getState: () => ({ getSettings: () => mocks.settings }) },
}))
vi.mock('@/lib/utils', () => ({ getLogger: () => ({ error: vi.fn() }) }))

import {
  cancelGeneration,
  createAndGenerate,
  getImageGenerationQueries,
  getImageGenerationService,
  isGenerating,
  resumeGeneration,
  retryGeneration,
  startImageGeneration,
} from './imageGenerationActions'

const params = { prompt: 'bird', referenceImages: [], model: { provider: 'openai', modelId: 'gpt-image-1' } }

describe('renderer image-generation facade', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.service.getSnapshot.mockReturnValue({ currentGeneratingId: null, phase: 'idle' })
    mocks.service.start.mockResolvedValue({ recordId: 'record', startedAt: 123, completion: Promise.resolve(null) })
  })

  it('shares one service and query bridge for renderer and CLI entry points', () => {
    expect(getImageGenerationService()).toBe(getImageGenerationService())
    expect(getImageGenerationQueries()).toBe(mocks.bridge)
    expect(mocks.options?.storage).toBe(mocks.storage)
    expect(mocks.options?.blobStorage).toBe(mocks.blobs)
  })

  it('forwards source, the durable-record callback and completion without changing the CLI contract', async () => {
    const onRecordCreated = vi.fn()
    const source = { type: 'chatbox_cli' as const, sessionId: 'session', toolCallId: 'tool' }
    const handle = await startImageGeneration({ ...params, source }, { interactive: false, onRecordCreated })
    expect(mocks.service.start).toHaveBeenCalledWith({ ...params, source }, { interactive: false, onRecordCreated })
    expect(mocks.setCurrentRecordId).toHaveBeenCalledWith('record')
    expect(handle.completion).toBeInstanceOf(Promise)
    await expect(createAndGenerate(params)).resolves.toBe('record')
    expect(mocks.service.start).toHaveBeenLastCalledWith(params, { interactive: true })
  })

  it('delegates stop, retry and resume without replacing the active job', async () => {
    getImageGenerationService()
    mocks.service.getRecord.mockResolvedValue({ id: 'history' })
    mocks.service.resume.mockResolvedValue({ id: 'task', status: 'done' })
    cancelGeneration()
    await retryGeneration('retry')
    await expect(resumeGeneration('task')).resolves.toEqual({ id: 'task', status: 'done' })
    expect(mocks.service.cancel).toHaveBeenCalledOnce()
    expect(mocks.service.retry).toHaveBeenCalledWith('retry', { interactive: true })
    mocks.service.getSnapshot.mockReturnValue({ currentGeneratingId: 'task', phase: 'generating' })
    expect(isGenerating()).toBe(true)
  })

  it('prepares stored reference images for image generation', async () => {
    getImageGenerationService()
    mocks.normalize.mockResolvedValueOnce('data:image/png;base64,cG5n')
    await expect(mocks.options?.prepareReferenceImage?.('data:image/bmp;base64,Ym1w')).resolves.toBe(
      'data:image/png;base64,cG5n'
    )
    expect(mocks.normalize).toHaveBeenCalledWith('data:image/bmp;base64,Ym1w')
  })

  it('reports unreadable stored references with a localized error', async () => {
    getImageGenerationService()
    mocks.normalize.mockRejectedValueOnce(new Error('invalid bytes'))
    await expect(mocks.options?.prepareReferenceImage?.('data:image/png;base64,YmFk')).rejects.toThrow(
      'Unable to open file'
    )
  })

  it('uses the renderer model factory, storage resolver and current catalog validation', async () => {
    getImageGenerationService()
    await mocks.options?.createModel(params.model)
    expect(mocks.getModel).toHaveBeenCalledWith(
      params.model,
      mocks.settings,
      mocks.config,
      expect.objectContaining({ storage: expect.objectContaining({ getImage: mocks.getImage }) })
    )
    await mocks.options?.resolveReferenceImage('reference')
    expect(mocks.getImage).toHaveBeenCalledWith('reference')
    const signal = new AbortController().signal
    await mocks.options?.validateRequest?.(params, signal)
    expect(mocks.capabilities).toHaveBeenCalledWith(params.model, mocks.settings, signal)
  })
})
