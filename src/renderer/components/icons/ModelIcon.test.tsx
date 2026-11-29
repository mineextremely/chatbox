// @vitest-environment jsdom

import { MantineProvider } from '@mantine/core'
import { ModelProviderEnum } from '@shared/types'
import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ModelIcon } from './ModelIcon'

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

function renderModelIcon(modelId: string, providerId?: ModelProviderEnum) {
  return render(
    <MantineProvider>
      <ModelIcon modelId={modelId} providerId={providerId} size={18} />
    </MantineProvider>
  )
}

describe('ModelIcon', () => {
  it('uses a model-specific icon when the model has one', () => {
    const { container } = renderModelIcon('gpt-4o', ModelProviderEnum.OpenAI)

    expect(container.querySelector('svg')).not.toBeNull()
    expect(screen.queryByRole('img')).toBeNull()
  })

  it('falls back to the provider image for a model without a model brand', () => {
    renderModelIcon('unbranded-model', ModelProviderEnum.OpenAI)

    expect(screen.getByRole('img', { name: 'openai image icon' })).not.toBeNull()
  })
})
