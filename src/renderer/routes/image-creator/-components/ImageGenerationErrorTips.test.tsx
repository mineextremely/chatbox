// @vitest-environment jsdom
import { MantineProvider } from '@mantine/core'
import type { ImageGeneration } from '@shared/types'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@/test-utils'
import { ImageGenerationErrorTips } from './ImageGenerationErrorTips'

vi.mock('@/hooks/useCopied', () => ({ useCopied: () => ({ copied: false, copy: vi.fn() }) }))
vi.mock('@/components/ui/tooltip', () => ({ AppTooltip: ({ children }: { children: ReactNode }) => children }))
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }),
  Trans: ({ i18nKey }: { i18nKey: string }) => i18nKey,
}))
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: vi.fn(() => ({
    matches: false,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })),
})

const record: ImageGeneration = {
  id: 'image',
  createdAt: 1,
  model: { provider: 'openai', modelId: 'gpt-image-1' },
  prompt: 'cat',
  referenceImages: [],
  generatedImages: [],
  status: 'error',
  error: 'Provider rejected the request',
}

describe('ImageGenerationErrorTips', () => {
  it('shows the provider error and retries', () => {
    const onRetry = vi.fn()
    render(
      <MantineProvider>
        <ImageGenerationErrorTips record={record} onRetry={onRetry} isRetrying={false} />
      </MantineProvider>
    )
    expect(screen.getByText('Generation Failed')).toBeTruthy()
    expect(screen.getByText('Provider rejected the request')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(onRetry).toHaveBeenCalledOnce()
  })

  it('renders a known task error message instead of the raw error', () => {
    render(
      <MantineProvider>
        <ImageGenerationErrorTips
          record={{ ...record, errorCode: 'image_generation_failed' }}
          onRetry={vi.fn()}
          isRetrying
        />
      </MantineProvider>
    )
    expect(screen.getByText('Image generation failed. Please try again.')).toBeTruthy()
  })
})
