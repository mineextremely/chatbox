import { describe, expect, it } from 'vitest'
import {
  AIProviderNoImplementedChatError,
  AIProviderNoImplementedPaintError,
  ApiError,
  BaseError,
  isContextLengthError,
  MESSAGE_ERROR_CODES,
  NetworkError,
  OCRError,
} from './errors'

describe('BaseError', () => {
  it('sets message and default code', () => {
    const error = new BaseError('base failure')

    expect(error.message).toBe('base failure')
    expect(error.code).toBe(1)
  })
})

describe('ApiError', () => {
  it('sets code, prefixes message, and stores responseBody', () => {
    const error = new ApiError('bad request', '{"error":"bad"}', 400, 'req-123')

    expect(error.code).toBe(10001)
    expect(error.message).toBe('API Error: bad request')
    expect(error.responseBody).toBe('{"error":"bad"}')
    expect(error.statusCode).toBe(400)
    expect(error.requestId).toBe('req-123')
  })

  it('keeps responseBody undefined when not provided', () => {
    const error = new ApiError('missing payload')

    expect(error.code).toBe(10001)
    expect(error.message).toBe('API Error: missing payload')
    expect(error.responseBody).toBeUndefined()
  })
})

describe('NetworkError', () => {
  it('sets code, prefixes message, and stores host', () => {
    const error = new NetworkError('connection timeout', 'api.example.com')

    expect(error.code).toBe(10002)
    expect(error.message).toBe('Network Error: connection timeout')
    expect(error.host).toBe('api.example.com')
  })
})

describe('AIProviderNoImplementedPaintError', () => {
  it('sets code and includes provider name in message', () => {
    const error = new AIProviderNoImplementedPaintError('OpenAI')

    expect(error.code).toBe(10003)
    expect(error.message).toContain('OpenAI')
    expect(error.message).toBe('Current AI Provider OpenAI Does Not Support Painting')
  })
})

describe('AIProviderNoImplementedChatError', () => {
  it('sets code and includes provider name in message', () => {
    const error = new AIProviderNoImplementedChatError('OpenAI')

    expect(error.code).toBe(10005)
    expect(error.message).toContain('OpenAI')
    expect(error.message).toBe('Current AI Provider OpenAI Does Not Support Chat Completions API')
  })
})

describe('OCRError', () => {
  it('sets code, stores ocrProvider and cause error', () => {
    const cause = new Error('OCR engine crashed')
    const error = new OCRError('tesseract', cause)

    expect(error.code).toBe(10006)
    expect(error.ocrProvider).toBe('tesseract')
    expect(error.cause).toBe(cause)
    expect(error.message).toBe('OCR Error (tesseract): OCR engine crashed')
  })
})

describe('MESSAGE_ERROR_CODES', () => {
  it('keeps every persisted message error code unique', () => {
    const codes = Object.values(MESSAGE_ERROR_CODES)
    expect(new Set(codes).size).toBe(codes.length)
  })
})

describe('Error inheritance', () => {
  it('all exported errors are instanceof Error and BaseError', () => {
    const errors = [
      new BaseError('base'),
      new ApiError('api'),
      new NetworkError('network', 'example.com'),
      new AIProviderNoImplementedPaintError('ProviderA'),
      new AIProviderNoImplementedChatError('ProviderB'),
      new OCRError('ocr-provider', new Error('ocr failed')),
    ]

    for (const error of errors) {
      expect(error).toBeInstanceOf(Error)
      expect(error).toBeInstanceOf(BaseError)
    }
  })
})

describe('isContextLengthError', () => {
  it.each([
    'context_length_exceeded',
    "This model's maximum context length is 8192 tokens. However, your messages resulted in 9100 tokens.",
    'prompt is too long: 210000 tokens > 200000 maximum',
    'The input token count (1200000) exceeds the maximum number of tokens allowed (1048576). Input token limit',
    'Requested tokens exceed context window limit',
    'Error: no user query found in messages',
  ])('recognizes %s', (text) => {
    expect(isContextLengthError(text)).toBe(true)
  })

  it.each([
    undefined,
    null,
    '',
    '401 Unauthorized: invalid api key',
    'Rate limit reached for requests',
    'fetch failed',
  ])('rejects %s', (text) => {
    expect(isContextLengthError(text)).toBe(false)
  })
})
