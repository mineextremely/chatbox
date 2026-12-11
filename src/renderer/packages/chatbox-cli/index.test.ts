import { abortError } from '@chatbox/core/utils/abort'
import { describe, expect, it, vi } from 'vitest'

const chatList = vi.hoisted(() => vi.fn())

vi.mock('./chats', () => ({
  chatCommands: [{ path: ['chats', 'list'], description: '', usage: '', execute: chatList }],
}))

import { executeChatboxCli } from './index'

describe('executeChatboxCli cancellation', () => {
  it.each([
    ['a DOMException AbortError', () => new DOMException('Aborted', 'AbortError')],
    ['an Error named AbortError', () => abortError(undefined)],
  ])('propagates %s instead of reporting a failed command', async (_label, createError) => {
    const error = createError()
    chatList.mockRejectedValueOnce(error)

    await expect(executeChatboxCli({ command: 'chats list' }, { toolCallId: 'call-1' })).rejects.toBe(error)
  })

  it('reports other command errors as a failed result', async () => {
    chatList.mockRejectedValueOnce(new Error('network down'))

    await expect(executeChatboxCli({ command: 'chats list' }, { toolCallId: 'call-1' })).resolves.toMatchObject({
      ok: false,
      error: 'network down',
    })
  })
})
