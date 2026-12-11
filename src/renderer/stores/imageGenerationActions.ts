import {
  type GenerateImageParams,
  type ImageGenerationHandle,
  ImageGenerationService,
  type StartImageGenerationOptions,
} from '@chatbox/core/application/image-generation'
import { getImageGenerationQueryBridge, type ImageGenerationQueryBridge } from '@chatbox/react'
import { getModel } from '@shared/providers'
import { validateImageGenerationRequest } from '@shared/providers/definitions/image-models'
import type { ImageGeneration } from '@shared/types'
import { useInfiniteQuery, useQueries, useQuery } from '@tanstack/react-query'
import { t } from 'i18next'
import { useSyncExternalStore } from 'react'
import { createModelDependencies } from '@/adapters'
import { currentBlobStorage } from '@/adapters/CurrentBlobStorage'
import i18n from '@/i18n'
import { getLogger } from '@/lib/utils'
import { getImageModelCapabilities } from '@/packages/image-model-catalog'
import { normalizeReferenceImage } from '@/packages/normalizeReferenceImage'
import platform from '@/platform'
import { StorageKeyGenerator } from '@/storage/StoreStorage'
import { imageGenerationStore } from './imageGenerationStore'
import { queryClient } from './queryClient'
import { settingsStore } from './settingsStore'

export type { GenerateImageParams, ImageGenerationHandle, StartImageGenerationOptions }

const log = getLogger('image-generation-actions')
let service: ImageGenerationService | undefined
let queries: ImageGenerationQueryBridge | undefined

/** The renderer facade and CLI share the same application-owned image jobs. */
export function getImageGenerationService(): ImageGenerationService {
  if (!service) {
    const instance = new ImageGenerationService({
      storage: platform.getImageGenerationStorage(),
      blobStorage: currentBlobStorage,
      // Cloud image jobs no longer exist; legacy task records fail explicitly.
      asyncClient: {
        submit: async () => {
          throw new Error('Cloud image generation is no longer available')
        },
        poll: async () => {
          throw new Error('Cloud image generation is no longer available')
        },
      },
      createModel: async (model) =>
        getModel(
          { provider: model.provider, modelId: model.modelId },
          settingsStore.getState().getSettings(),
          await platform.getConfig(),
          await createModelDependencies()
        ),
      resolveReferenceImage: async (key) => (await createModelDependencies()).storage.getImage(key),
      prepareReferenceImage: async (data) => {
        try {
          return await normalizeReferenceImage(data)
        } catch {
          throw new Error(t('Unable to open file') || 'Unable to open file')
        }
      },
      validateRequest: async (params, signal) => {
        const capabilities = await getImageModelCapabilities(
          params.model,
          settingsStore.getState().getSettings(),
          signal
        )
        validateImageGenerationRequest({
          modelId: params.model.modelId,
          capabilities,
          aspectRatio: params.aspectRatio,
          referenceCount: params.referenceImages.length,
        })
      },
      authorizeRequest: async () => {},
      createImageKey: (recordId) => StorageKeyGenerator.picture(`image-gen:${recordId}`),
      onError: (error) => log.error('Image generation failed:', error),
    })
    instance.subscribeRecords((event) => {
      if (event.type === 'deleted') {
        if (imageGenerationStore.getState().currentRecordId === event.id) {
          imageGenerationStore.getState().setCurrentRecordId(null)
        }
      }
    })
    queries = getImageGenerationQueryBridge(instance, queryClient)
    service = instance
  }
  return service
}

export function getImageGenerationQueries(): ImageGenerationQueryBridge {
  getImageGenerationService()
  if (!queries) throw new Error('Image generation queries are unavailable.')
  return queries
}

export function getCurrentGeneratingId(): string | null {
  return getImageGenerationService().getSnapshot().currentGeneratingId
}

export function isGenerating(): boolean {
  return getCurrentGeneratingId() !== null
}

export function useCurrentGeneratingId(): string | null {
  const instance = getImageGenerationService()
  return useSyncExternalStore(instance.subscribe, getCurrentGeneratingId, getCurrentGeneratingId)
}

export function useImageGenerationHistory(pageSize = 20) {
  return useInfiniteQuery(getImageGenerationQueries().historyOptions(pageSize))
}

export function useImageGenerationRecord(id: string | null) {
  return useQuery(getImageGenerationQueries().recordOptions(id))
}

export function useImageGenerationRecords(ids: string[]) {
  return useQueries({
    queries: ids.map((id) => getImageGenerationQueries().recordOptions(id)),
    combine: (results) => results.map((result) => result.data ?? null),
  })
}

export function deleteRecord(id: string): Promise<void> {
  return getImageGenerationService().deleteRecord(id)
}

export async function startImageGeneration(
  params: GenerateImageParams,
  options: StartImageGenerationOptions = {}
): Promise<ImageGenerationHandle> {
  const handle = await getImageGenerationService().start(params, { interactive: true, ...options })
  imageGenerationStore.getState().setCurrentRecordId(handle.recordId)
  return handle
}

export async function createAndGenerate(
  params: GenerateImageParams,
  options?: StartImageGenerationOptions
): Promise<string> {
  return (await startImageGeneration(params, options)).recordId
}

export function cancelGeneration(): void {
  getImageGenerationService().cancel()
}

export function resumeGeneration(recordId: string): Promise<ImageGeneration | null> {
  return getImageGenerationService().resume(recordId)
}

export async function retryGeneration(recordId: string): Promise<void> {
  try {
    await getImageGenerationService().retry(recordId, { interactive: true })
  } catch (error) {
    if (!(error instanceof Error && error.name === 'AbortError')) throw error
  }
}
