// @vitest-environment jsdom

import { MantineProvider } from '@mantine/core'
import { TestId } from '@shared/automation/testids'
import type { Message } from '@shared/types'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactElement } from 'react'
import { afterEach, expect, test, vi } from 'vitest'
import i18n from '@/i18n'
import { settingsStore } from '@/stores/settingsStore'
import { fireEvent, render as renderWithProviders, screen, waitFor } from '@/test-utils'
import MessageErrTips from './MessageErrTips'

let queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
function render(ui: ReactElement) {
  return renderWithProviders(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>)
}

vi.mock('@/packages/translation', () => ({
  translateTexts: vi.fn(async (texts: string[]) => texts),
}))

Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: vi.fn(
    (query: string): MediaQueryList => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(() => false),
    })
  ),
})

const initialSettings = settingsStore.getState()

afterEach(() => {
  queryClient.clear()
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  settingsStore.setState(initialSettings)
})

function apiMessage(overrides: Partial<Message> = {}): Message {
  return {
    id: 'assistant-api-error',
    role: 'assistant',
    contentParts: [],
    error: 'API Error',
    errorCode: 10001,
    aiProvider: 'openai',
    ...overrides,
  } as Message
}

test('renders nothing when the message has no error', () => {
  const { container } = render(<MessageErrTips msg={{ ...apiMessage(), error: '' } as Message} />)

  expect(container.firstChild).toBeNull()
})

test.each([401, 500])('shows the HTTP status guidance for %i', (httpStatusCode) => {
  settingsStore.setState((state) => ({ ...state, language: 'en' }))

  render(
    <MantineProvider>
      <MessageErrTips msg={apiMessage({ errorExtra: { httpStatusCode } })} />
    </MantineProvider>
  )

  expect(screen.getByRole('alert').textContent).toContain(`(${httpStatusCode}).`)
})

test('mentions the provider when the API error has no HTTP status', () => {
  settingsStore.setState((state) => ({ ...state, language: 'en' }))

  render(
    <MantineProvider>
      <MessageErrTips msg={apiMessage()} />
    </MantineProvider>
  )

  const guidance = screen.getByRole('alert').textContent || ''
  expect(guidance).toContain('Connection to')
  expect(guidance).toContain('OpenAI')
})

test('shows the host of a network failure', () => {
  settingsStore.setState((state) => ({ ...state, language: 'en' }))

  render(
    <MantineProvider>
      <MessageErrTips
        msg={apiMessage({ error: 'Network Error', errorCode: 10002, errorExtra: { host: 'api.openai.com' } })}
      />
    </MantineProvider>
  )

  expect(screen.getByRole('alert').textContent).toContain('api.openai.com')
})

test('explains a removed model provider', () => {
  settingsStore.setState((state) => ({ ...state, language: 'en' }))

  render(
    <MantineProvider>
      <MessageErrTips msg={apiMessage({ errorCode: 10007, error: 'provider missing' })} />
    </MantineProvider>
  )

  expect(screen.getByRole('alert').textContent).toContain('has been removed')
})

test('calls onRetry once and disables the button while retrying', async () => {
  settingsStore.setState((state) => ({ ...state, language: 'en' }))
  let resolveRetry: () => void = () => {}
  const onRetry = vi.fn(
    () =>
      new Promise<void>((resolve) => {
        resolveRetry = resolve
      })
  )

  render(
    <MantineProvider>
      <MessageErrTips msg={apiMessage()} onRetry={onRetry} />
    </MantineProvider>
  )

  const retryButton = screen.getByTestId(TestId.message.errorRetry) as HTMLButtonElement
  fireEvent.click(retryButton)

  expect(onRetry).toHaveBeenCalledTimes(1)
  expect(retryButton.disabled).toBe(true)
  resolveRetry()
  await waitFor(() => expect(retryButton.disabled).toBe(false))
})

test('truncates a long error message and expands it on demand', () => {
  settingsStore.setState((state) => ({ ...state, language: 'en' }))
  const longError = `API Error: ${'x'.repeat(400)}`

  render(
    <MantineProvider>
      <MessageErrTips msg={apiMessage({ error: longError })} />
    </MantineProvider>
  )

  expect(screen.getByRole('alert').textContent).toContain('xxx...')
  fireEvent.click(screen.getByRole('button', { name: 'Show more' }))
  expect(screen.getByRole('alert').textContent).toContain(longError)
})