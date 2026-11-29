import { describe, expect, it } from 'vitest'
import { LOCAL_PARSER_FILE_TOO_LARGE_ERROR } from '../../shared/file-parse-errors'
import { normalizeKnowledgeBaseFileError } from './file-error'

describe('normalizeKnowledgeBaseFileError', () => {
  it('preserves stable error codes for renderer-side presentation', () => {
    expect(normalizeKnowledgeBaseFileError(LOCAL_PARSER_FILE_TOO_LARGE_ERROR)).toBe(LOCAL_PARSER_FILE_TOO_LARGE_ERROR)
  })

  it('keeps extracting a user-facing message from JSON API failures', () => {
    const errorMessage =
      'Status Code 500, {"error":{"code":"unknown_api_error","detail":"Server unavailable","status":500}}'

    expect(normalizeKnowledgeBaseFileError(errorMessage)).toBe('Server unavailable')
  })
})
