export class BaseError extends Error {
  public code = 1
  public requestId: string | undefined
  constructor(message: string, options?: { requestId?: string }) {
    super(message)
    this.requestId = options?.requestId
  }
}

export const MESSAGE_ERROR_CODES = {
  OCR_FAILED: 10006,
  MODEL_PROVIDER_NOT_FOUND: 10007,
  FILE_PREPROCESS_FAILED: 20041,
  FILE_STORAGE_QUOTA_EXCEEDED: 20042,
  EMPTY_ATTACHMENT_CONTENT: 20043,
} as const

// 10000 - 19999 为通用网络接口错误

export class ApiError extends BaseError {
  public code = 10001
  public responseBody: string | undefined
  public statusCode: number | undefined
  public retryAfter: string | undefined
  constructor(message: string, responseBody?: string, statusCode?: number, requestId?: string, retryAfter?: string) {
    super('API Error: ' + message, { requestId })
    this.responseBody = responseBody
    this.statusCode = statusCode
    this.retryAfter = retryAfter
  }
}

// Upstream failed after part of the response had already streamed. Never safe
// to auto-retry: the provider may have billed the partial generation, and the
// partial text has already reached the UI, so a silent retry would duplicate it.
export class MidStreamApiError extends ApiError {}

/** The server may already have accepted this request; automatic replay is unsafe. */
export class NonReplayableRequestError extends ApiError {}

export class NetworkError extends BaseError {
  public code = 10002
  public host: string
  constructor(message: string, host: string) {
    super('Network Error: ' + message)
    this.host = host
  }
}

export class AIProviderNoImplementedPaintError extends BaseError {
  public code = 10003
  constructor(aiProvider: string) {
    super(`Current AI Provider ${aiProvider} Does Not Support Painting`)
  }
}

export class AIProviderNoImplementedChatError extends BaseError {
  public code = 10005
  constructor(aiProvider: string) {
    super(`Current AI Provider ${aiProvider} Does Not Support Chat Completions API`)
  }
}

/** The session references a provider that no longer exists (e.g. a deleted custom provider). */
export class ModelProviderNotFoundError extends BaseError {
  public code: number = MESSAGE_ERROR_CODES.MODEL_PROVIDER_NOT_FOUND
  public providerId: string
  constructor(providerId: string) {
    super(`Model provider ${providerId} is no longer available. Please select another model.`)
    this.providerId = providerId
  }
}

export class OCRError extends BaseError {
  public code: number
  public ocrProvider: string
  public cause: Error
  constructor(ocrProvider: string, cause: Error) {
    super(`OCR Error (${ocrProvider}): ${cause.message}`)
    this.ocrProvider = ocrProvider
    this.cause = cause
    this.code = MESSAGE_ERROR_CODES.OCR_FAILED
  }
}
