import type { ImageModelOption } from '@chatbox/core/application/image-generation'
import { fetchOpenRouterImageModels } from '@shared/providers/definitions/models/openrouter-image-api'
import { ModelProviderEnum } from '@shared/types'

export type { ImageModelOption } from '@chatbox/core/application/image-generation'

import { createModelDependencies } from '@/adapters'
export interface ImageModelCatalogOptions {
  apiKey?: string
  language?: string
}

export async function loadProviderImageModels(
  provider: ModelProviderEnum,
  options: ImageModelCatalogOptions = {}
): Promise<ImageModelOption[]> {
  if (provider === ModelProviderEnum.OpenRouter && options.apiKey) {
    try {
      const dependencies = await createModelDependencies()
      const models = await fetchOpenRouterImageModels(options.apiKey, dependencies)
      return models.map((model) => ({
        modelId: model.modelId,
        displayName: model.nickname,
        ...(model.description ? { description: model.description } : {}),
        capabilities: model.capabilities,
      }))
    } catch {
      // Fall through to the provider manifest when OpenRouter is unreachable.
    }
  }

  // The hosted model manifest was removed with the Chatbox AI service; only models the
  // user configured locally are discoverable for this provider.
  return []
}
