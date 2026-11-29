import { isExpectedGenerationError } from '@shared/models/error-classification'
import { ApiError, BaseError, NetworkError, OCRError } from '@shared/models/errors'
import { extractStreamErrorMessage } from '@shared/models/utils/stream-error-message'
import type { AgentModeValue, Message, SessionSettings, SessionType, Settings } from '@shared/types'
import { resolveCommandApprovalMode } from '@shared/types/command-execution'
import { identity, pickBy } from 'lodash'
import { getLogger } from '@/lib/utils'
import { captureAgentModeException } from '@/observability/agent-mode'
import { getMessageProviderName, getModelDisplayName } from '@/packages/model-setting-utils'
import { uiStore } from '../uiStore'
import type { AgentModeEntrySource } from './types'
import { resolveWebBrowsingMode } from './web-browsing'

const log = getLogger('generation')

/**
 * Get session-level web browsing setting
 * Returns user's explicit setting if set, otherwise returns default based on provider
 */
export function getSessionWebBrowsing(sessionId: string, provider: string | undefined): boolean {
  const { sessionWebBrowsingMap, newSessionWebBrowsingDefault } = uiStore.getState()
  return resolveWebBrowsingMode(sessionId, provider, sessionWebBrowsingMap, newSessionWebBrowsingDefault)
}

/**
 * Initialize target message with generating state
 */
export async function initializeTargetMessage(
  targetMsg: Message,
  settings: SessionSettings,
  globalSettings: Settings,
  sessionType: SessionType | undefined
): Promise<Message> {
  // Keep thinking signatures on disk across provider/model restamps. The
  // converter decides what goes on the wire (signed Anthropic subset vs omit).
  // Wiping storage here would prevent switching back to the minting realm.
  return {
    ...targetMsg,
    aiProvider: settings.provider,
    aiProviderName: getMessageProviderName(settings, globalSettings),
    model: await getModelDisplayName(settings, globalSettings, sessionType || 'chat'),
    // Raw id alongside the display name: display names are neither stable nor
    // parseable, so this is the message's machine-readable provenance.
    modelId: settings.modelId,
    generating: true,
    errorCode: undefined,
    error: undefined,
    errorExtra: undefined,
    status: [],
    firstTokenLatency: undefined,
    isStreamingMode: settings.stream !== false,
  }
}

/**
 * Handle generation error and return updated message with error info
 */
export function handleGenerationError(
  err: unknown,
  targetMsg: Message,
  settings: SessionSettings,
  errorContext?: { operationType?: 'send_message' | 'regenerate'; agentMode?: AgentModeValue }
): Message {
  const error = err instanceof Error ? err : new Error(typeof err === 'string' ? err : 'Non-Error generation failure')
  const userFacingErrorMessage = extractStreamErrorMessage(err)
  if (!isExpectedGenerationError(err)) {
    if (errorContext?.agentMode === 'on') {
      captureAgentModeException(error, {
        operation: 'generation',
        provider: settings.provider,
        model: settings.modelId,
        agentMode: errorContext.agentMode,
        fullAccess: resolveCommandApprovalMode(settings) === 'full_access',
        operationType: errorContext.operationType,
      })
    } else {
      log.error('ai-generation/generation failed', {
        operation: errorContext?.operationType ?? 'generation',
        provider: settings.provider,
        modelId: settings.modelId,
      }, error)
    }
  }

  let errorCode: number | undefined
  if (err instanceof BaseError) {
    errorCode = err.code
  }

  const ocrError = error instanceof OCRError ? error : undefined
  const causeError = ocrError?.cause

  return {
    ...targetMsg,
    generating: false,
    errorCode,
    error: userFacingErrorMessage,
    errorExtra: pickBy(
      {
        aiProvider: ocrError ? ocrError.ocrProvider : settings.provider,
        causeErrorCode: causeError instanceof BaseError ? causeError.code : undefined,
        host:
          error instanceof NetworkError ? error.host : causeError instanceof NetworkError ? causeError.host : undefined,
        responseBody:
          error instanceof ApiError
            ? error.responseBody
            : causeError instanceof ApiError
              ? causeError.responseBody
              : undefined,
        httpStatusCode:
          error instanceof ApiError
            ? error.statusCode
            : causeError instanceof ApiError
              ? causeError.statusCode
              : undefined,
        requestId:
          error instanceof BaseError
            ? error.requestId
            : causeError instanceof BaseError
              ? causeError.requestId
              : undefined,
      },
      identity
    ),
    status: [],
  }
}
