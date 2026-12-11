/**
 * @vitest-environment jsdom
 */

import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { render, screen } from '@/test-utils'

const mocks = vi.hoisted(() => ({
  renderAsync: vi.fn(),
}))

vi.mock('pele/lazy', () => ({
  renderAsync: mocks.renderAsync,
}))

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}))

vi.mock('@/packages/navigator', () => ({
  copyToClipboard: vi.fn(),
}))

vi.mock('@/packages/pic_utils', () => ({
  svgCodeToBase64: vi.fn(),
  svgToPngBase64: vi.fn(),
}))

vi.mock('@/platform', () => ({
  default: { type: 'desktop' },
}))

vi.mock('@/stores/uiStore', () => ({
  useUIStore: () => vi.fn(),
}))

vi.mock('../stores/toastActions', () => ({
  add: vi.fn(),
}))

import { MessageMermaid } from './Mermaid'

describe('MessageMermaid', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    mocks.renderAsync.mockReset()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  test('shows the source and error reason when rendering fails', async () => {
    const source = 'graph TD\nA --> B'
    mocks.renderAsync.mockRejectedValue(new Error('Parse error on line 2'))

    render(<MessageMermaid source={source} />)

    expect(await screen.findByText('Parse error on line 2')).toBeTruthy()
    expect(document.querySelector('code')?.textContent).toBe(source)
    expect(mocks.renderAsync).toHaveBeenCalledWith(source, expect.objectContaining({ links: false, images: false }))
  })
})
