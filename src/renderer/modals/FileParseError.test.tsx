// @vitest-environment jsdom

import NiceModal from '@ebay/nice-modal-react'
import { MantineProvider } from '@mantine/core'
import { type ButtonHTMLAttributes, type ReactNode } from 'react'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { act, render, screen } from '@/test-utils'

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

Object.defineProperty(globalThis, 'ResizeObserver', {
  writable: true,
  value: class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
})

vi.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: vi.fn() },
  useTranslation: () => ({ t: (key: string) => key }),
}))

vi.mock('@/hooks/useScreenChange', () => ({
  useIsSmallScreen: () => false,
}))

vi.mock('@/components/common/AdaptiveModal', () => {
  const AdaptiveModal = ({ children, title }: { children: ReactNode; title?: ReactNode }) => (
    <div>
      <h2>{title}</h2>
      {children}
    </div>
  )
  AdaptiveModal.Actions = ({ children }: { children: ReactNode }) => <div>{children}</div>
  AdaptiveModal.CloseButton = (props: ButtonHTMLAttributes<HTMLButtonElement>) => (
    <button type="button" {...props}>
      {props.children ?? 'Cancel'}
    </button>
  )
  return { AdaptiveModal }
})

import FileParseError from './FileParseError'

const modalId = 'file-parse-error-test'
NiceModal.register(modalId, FileParseError)

function showFileParseError(errorCode: string, fileName?: string) {
  render(
    <MantineProvider>
      <NiceModal.Provider />
    </MantineProvider>
  )
  act(() => {
    void NiceModal.show(modalId, { errorCode, fileName })
  })
}

describe('FileParseError', () => {
  beforeEach(() => {
    NiceModal.remove(modalId)
    NiceModal.register(modalId, FileParseError)
  })

  test('explains a password-protected PDF', async () => {
    showFileParseError('pdf_password_protected', 'secret.pdf')

    expect(await screen.findByText('File: secret.pdf')).toBeTruthy()
    expect(
      screen.getByText(
        'This PDF is password-protected, so its content cannot be read. Remove the password and upload it again.'
      )
    ).toBeTruthy()
  })

  test('explains an oversized PDF', async () => {
    showFileParseError('local_parser_file_too_large', 'huge.pdf')

    expect(
      await screen.findByText(
        'This PDF is too large to process (max {{size}}). Please upload a smaller file.'
      )
    ).toBeTruthy()
  })

  test('explains a too-large chat attachment', async () => {
    showFileParseError('session_attachment_rag_requires_knowledge_base', 'report.pdf')

    expect(
      await screen.findByText(
        'This attachment is too large for chat attachments. Please upload it through Knowledge Base instead.'
      )
    ).toBeTruthy()
  })

  test('falls back to a generic message for unknown codes', async () => {
    showFileParseError('something_unexpected', 'notes.txt')

    expect(
      await screen.findByText('Failed to parse file. Please try again or use a different file format.')
    ).toBeTruthy()
  })
})