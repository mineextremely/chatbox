import { MESSAGE_ERROR_CODES } from '@shared/models/errors'
import type { Message } from '@shared/types'
import { describe, expect, it } from 'vitest'
import { resolveMessageErrorPresentation } from './message-error-presentation'

function message(overrides: Partial<Message>): Message {
  return {
    id: 'assistant-error',
    role: 'assistant',
    contentParts: [],
    error: 'request failed',
    ...overrides,
  } as Message
}

describe('resolveMessageErrorPresentation', () => {
  it('detects context length failures from the provider message', () => {
    expect(
      resolveMessageErrorPresentation(
        message({ error: "This model's maximum context length is 8192 tokens" })
      )
    ).toMatchObject({ kind: 'context-limit' })
  })

  it('routes OCR failures with their provider name', () => {
    expect(
      resolveMessageErrorPresentation(
        message({ error: 'OCR Error: boom', errorCode: MESSAGE_ERROR_CODES.OCR_FAILED, errorExtra: { aiProvider: 'openai' } })
      )
    ).toMatchObject({ kind: 'ocr-failed', provider: 'openai' })
  })

  it('resolves normalized generic error variants before rendering', () => {
    expect(
      resolveMessageErrorPresentation(
        message({ error: 'provider failed', errorCode: 10001, errorExtra: { httpStatusCode: 429 } })
      )
    ).toMatchObject({ kind: 'api', httpStatusCode: 429 })
    expect(
      resolveMessageErrorPresentation(
        message({ error: 'offline', errorCode: 10002, aiProvider: 'custom-provider', errorExtra: { host: 'api.test' } })
      )
    ).toMatchObject({ kind: 'network', host: 'api.test', providerId: 'custom-provider' })
  })

  it('maps the paint-not-supported code to its own presentation', () => {
    expect(
      resolveMessageErrorPresentation(message({ errorCode: 10003, aiProvider: 'openai' }))
    ).toMatchObject({ kind: 'paint-not-supported', providerId: 'openai' })
  })

  it('maps a removed provider to the provider-missing presentation', () => {
    const presentation = resolveMessageErrorPresentation(
      message({ errorCode: MESSAGE_ERROR_CODES.MODEL_PROVIDER_NOT_FOUND })
    )

    expect(presentation.kind).toBe('provider-missing')
  })

  it('keeps unrelated failures in the unknown presentation', () => {
    expect(resolveMessageErrorPresentation(message({ errorCode: 99999 })).kind).toBe('unknown')
  })

  it('pretty prints a JSON response body', () => {
    const presentation = resolveMessageErrorPresentation(
      message({ error: 'API Error', errorCode: 10001, errorExtra: { responseBody: '{"error":{"message":"bad"}}' } })
    )

    expect(presentation.errorMessage).toBe(
      ['{', '  "error": {', '    "message": "bad"', '  }', '}'].join('\n')
    )
  })

  it('ignores an HTML error page body and keeps the message', () => {
    const presentation = resolveMessageErrorPresentation(
      message({ error: 'Bad gateway', errorExtra: { responseBody: '<!doctype html><html></html>' } })
    )

    expect(presentation.errorMessage).toBe('Bad gateway')
  })

  it('deduplicates request ids for display', () => {
    expect(
      resolveMessageErrorPresentation(message({ errorExtra: { requestId: 'req-a, req-b, req-a' } })).requestId
    ).toBe('req-a, req-b')
  })
})