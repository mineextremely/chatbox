import { z } from 'zod'
import type { RequestAdapter } from '../../types/adapters'
import type { ImageGenerationAsyncClient } from './types'

export interface ImageCompletionRequest {
  model: string
  prompt: string
  response_format: 'b64_json'
  style?: string
  aspect_ratio?: string
  quantity?: number
  images?: Array<{ image_url: string }>
}

export const ImageGenerationItemSchema = z.object({
  uuid: z.string(),
  status: z.enum(['pending', 'processing', 'completed', 'failed']),
  created_at: z.string(),
  image_url: z.string().optional(),
  thumbnail_url: z.string().optional(),
  generated_at: z.string().optional(),
  error_code: z.string().optional(),
  error_message: z.string().optional(),
})

export const ImageGenerationTaskResponseSchema = z.object({
  items: z.array(ImageGenerationItemSchema),
  is_finished: z.boolean(),
  task_id: z.string(),
})

export type ImageGenerationItem = z.infer<typeof ImageGenerationItemSchema>
export type ImageGenerationAPIResponse = z.infer<typeof ImageGenerationTaskResponseSchema>

export interface ImageGenerationAsyncClientOptions {
  request: Pick<RequestAdapter, 'fetchWithOptions'>
  getLicenseKey(): string | Promise<string>
  getHeaders?(): Record<string, string> | Promise<Record<string, string>>
  apiOrigin?: string
}

/**
 * TODO(chatbox-ai-removal): this client spoke the Chatbox AI async image protocol, whose
 * origin/license plumbing no longer exists locally. Nothing constructs it today; the
 * remaining `provider === 'chatbox-ai'` branch in ImageGenerationService is unreachable
 * dead code kept only while its upstream tests are still present. Delete both together.
 */
export function createImageGenerationAsyncClient(_options: ImageGenerationAsyncClientOptions): ImageGenerationAsyncClient {
  throw new Error('Chatbox AI async image generation was removed from this build.')
}
