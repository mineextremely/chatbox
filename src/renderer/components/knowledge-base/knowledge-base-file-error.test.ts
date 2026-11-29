import { describe, expect, test, vi } from 'vitest'
import { getKnowledgeBaseFileErrorLabel } from './knowledge-base-file-error'

describe('knowledge base file error label', () => {
  test('formats parsed-content limits instead of exposing the internal error code', () => {
    const t = vi.fn((key: string, options?: { limit: string }) => (options?.limit ? `${key} ${options.limit}` : key))

    expect(getKnowledgeBaseFileErrorLabel('knowledge_base_parsed_content_too_large', t)).toBe(
      'Parsed document content must be {{limit}} or smaller. 20 MB'
    )
  })

  test('prefers the detail from a JSON error response', () => {
    expect(getKnowledgeBaseFileErrorLabel('failed: {"error":{"detail":"No pages found"}}', (key) => key)).toBe('No pages found')
  })

  test('falls back to the title from a JSON error response', () => {
    expect(getKnowledgeBaseFileErrorLabel('failed: {"error":{"title":"Parser crashed"}}', (key) => key)).toBe('Parser crashed')
  })

  test('returns the original message when it is not JSON', () => {
    const t = vi.fn((key: string) => `translated:${key}`)

    expect(getKnowledgeBaseFileErrorLabel('Unsupported file type', t)).toBe('translated:Unsupported file type')
  })
})
