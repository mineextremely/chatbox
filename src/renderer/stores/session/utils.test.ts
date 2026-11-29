// @vitest-environment jsdom

import type { Message, Session, SessionSettings, Settings } from '@shared/types'
import { InMemorySessionRepository } from '@chatbox/core/testing'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { resolveMessageErrorPresentation } from '@/components/chat/message-error-presentation'


vi.mock('@/platform', () => ({ default: { type: 'desktop', isDesktopLike: true } }))
vi.mock('@/packages/model-setting-utils', () => ({
  getMessageProviderName: vi.fn(() => 'Claude'),
  getModelDisplayName: vi.fn(),
}))
vi.mock('@/app/renderer-application', () => ({
  rendererApplication: {
    sessionHooks: { useSession: vi.fn(() => ({ session: null })) },
  },
}))

import { uiStore } from '../uiStore'
import { handleGenerationError, initializeTargetMessage } from './utils'

describe('handleGenerationError', () => {
  beforeEach(() => {
    uiStore.setState({ sessionAgentModeMap: {} })
  })


  test('keeps primitive details local', () => {
    const message = {
      id: 'message-1',
      role: 'assistant',
      contentParts: [],
    } as Message
    const settings = {
      modelId: 'private-model-name',
      provider: 'custom-provider-private',
    } as SessionSettings

    const result = handleGenerationError('quota exceeded', message, settings, { operationType: 'send_message' })

    expect(result.error).toBe('quota exceeded')
  })

  test('shows provider error payloads to the user', () => {
    const message = {
      id: 'message-1',
      role: 'assistant',
      contentParts: [],
    } as Message
    const settings = {
      modelId: 'private-model-name',
      provider: 'custom-provider-private',
    } as SessionSettings

    const result = handleGenerationError(
      { message: 'provider unavailable, please retry', type: 'server_error', apiKey: 'sk-private-secret' },
      message,
      settings,
      { operationType: 'send_message' }
    )

    expect(result.error).toBe('provider unavailable, please retry')
  })

})

describe('row context compaction ownership', () => {
  const sessionPoint = { summaryMessageId: 'active-summary', boundaryMessageId: 'active-a1', createdAt: 2000 }
  const threadPoint = { summaryMessageId: 'thread-summary', boundaryMessageId: 'thread-a1', createdAt: 1000 }

  function makeSessionWithThread(): Session {
    const msg = (id: string, overrides: Partial<Message> = {}): Message => ({
      id,
      role: 'assistant',
      contentParts: [],
      ...overrides,
    })
    return {
      id: 'session-1',
      name: 'Test',
      messages: [msg('active-u1', { role: 'user' }), msg('active-a1'), msg('active-summary', { isSummary: true })],
      compactionPoints: [sessionPoint],
      threads: [
        {
          id: 'thread-1',
          name: 'archived',
          createdAt: 500,
          messages: [msg('thread-u1', { role: 'user' }), msg('thread-a1'), msg('thread-summary', { isSummary: true })],
          compactionPoints: [threadPoint],
        },
      ],
      messageForksHash: {
        'thread-u1': {
          position: 0,
          createdAt: 1,
          lists: [
            { id: 'list-0', messages: [] },
            { id: 'list-1', messages: [msg('thread-fork-alt')] },
          ],
        },
      },
    }
  }

  async function readTargetContext(targetMessageId: string) {
    const repository = new InMemorySessionRepository()
    await repository.seedSession(makeSessionWithThread())
    return repository.getSessionContextSource({ sessionId: 'session-1', targetMessageId })
  }

  test('uses the active thread points for active-conversation messages', async () => {
    expect((await readTargetContext('active-a1'))?.compactionPoints).toEqual([sessionPoint])
  })

  test('uses the archived thread points when retrying from a thread', async () => {
    expect((await readTargetContext('thread-a1'))?.compactionPoints).toEqual([threadPoint])
  })

  test('uses the owning thread points for its inactive branch', async () => {
    expect((await readTargetContext('thread-fork-alt'))?.compactionPoints).toEqual([threadPoint])
  })

  test('rejects an unknown message target', async () => {
    await expect(readTargetContext('missing')).rejects.toThrow('Context target is missing')
  })
})

describe('initializeTargetMessage', () => {
  const signedMessage = (): Message => ({
    id: 'assistant-1',
    role: 'assistant',
    aiProvider: 'claude',
    modelId: 'claude-sonnet-5',
    contentParts: [
      {
        type: 'reasoning',
        text: '',
        providerMetadata: { anthropic: { redactedData: 'encrypted' } },
        protocolOnly: true,
      },
      {
        type: 'reasoning',
        text: 'Let me look that up.',
        providerMetadata: { anthropic: { signature: 'signature-a' } },
      },
      {
        type: 'tool-call',
        state: 'result',
        toolCallId: 'tool-1',
        toolName: 'lookup',
        args: {},
        result: { value: 'found' },
      },
    ],
  })
  const globalSettings = {} as Settings

  test('keeps replay metadata when the append run switches models', async () => {
    const result = await initializeTargetMessage(
      signedMessage(),
      { provider: 'claude', modelId: 'claude-opus-5' } as SessionSettings,
      globalSettings,
      'chat'
    )

    expect(result.modelId).toBe('claude-opus-5')
    expect(result.contentParts).toEqual(signedMessage().contentParts)
  })

  test('records the provider display name with the provider and model', async () => {
    const result = await initializeTargetMessage(
      signedMessage(),
      { provider: 'claude', modelId: 'claude-opus-5' } as SessionSettings,
      globalSettings,
      'chat'
    )
    expect(result).toMatchObject({ aiProvider: 'claude', aiProviderName: 'Claude', modelId: 'claude-opus-5' })
  })

  test('keeps replay metadata when the identity is unchanged or was never stamped', async () => {
    const sameModel = await initializeTargetMessage(
      signedMessage(),
      { provider: 'claude', modelId: 'claude-sonnet-5' } as SessionSettings,
      globalSettings,
      'chat'
    )
    expect(sameModel.contentParts).toEqual(signedMessage().contentParts)

    const legacy = signedMessage()
    legacy.aiProvider = undefined
    legacy.modelId = undefined
    const unstamped = await initializeTargetMessage(
      legacy,
      { provider: 'claude', modelId: 'claude-opus-5' } as SessionSettings,
      globalSettings,
      'chat'
    )
    expect(unstamped.contentParts).toEqual(signedMessage().contentParts)
  })
})
