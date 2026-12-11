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

const moderationRecord: ImageGeneration = {
  id: 'error',
  prompt: 'A scene',
  referenceImages: [],
  generatedImages: [],
  createdAt: 1,
  model: { provider: 'chatbox-ai', modelId: 'image-model' },
  status: 'error',
  errorCode: 'image_content_moderation_blocked',
  taskId: 'task-debug',
  errorItemUuid: 'item-debug',
}

describe('image error actions', () => {
  it('asks for edits after moderation failure and keeps identifiers behind details', () => {
    const retry = vi.fn()
    const edit = vi.fn()
    render(
      <MantineProvider>
        <ImageGenerationErrorTips record={moderationRecord} onRetry={retry} onEdit={edit} isRetrying={false} />
      </MantineProvider>
    )
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull()
    expect(screen.getByText('Content not allowed')).toBeTruthy()
    expect(screen.getByText(/task-debug/)).toBeTruthy()
    expect(screen.queryByText(/item-debug/)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Show more' }))
    expect(screen.getByText(/item-debug/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Edit prompt' }))
    expect(edit).toHaveBeenCalledOnce()
    expect(retry).not.toHaveBeenCalled()
  })
  it('offers retry for a temporary provider failure', () => {
    const retry = vi.fn()
    render(
      <MantineProvider>
        <ImageGenerationErrorTips
          record={{ ...moderationRecord, errorCode: 'ai_provider_error' }}
          onRetry={retry}
          isRetrying={false}
        />
      </MantineProvider>
    )
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(retry).toHaveBeenCalledOnce()
    expect(screen.queryByRole('button', { name: 'Edit prompt' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Resume Generation' })).toBeNull()
  })
  it('resumes an interrupted task that kept its task ID instead of only offering a paid retry', () => {
    const retry = vi.fn()
    const resume = vi.fn()
    render(
      <MantineProvider>
        <ImageGenerationErrorTips
          record={{ ...moderationRecord, errorCode: undefined, error: 'Image generation was interrupted.' }}
          onRetry={retry}
          onResume={resume}
          isRetrying={false}
        />
      </MantineProvider>
    )
    fireEvent.click(screen.getByRole('button', { name: 'Resume Generation' }))
    expect(resume).toHaveBeenCalledOnce()
    expect(retry).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Retry' })).toBeTruthy()
  })
  it('keeps the moderation action when the blocked task also has a task ID', () => {
    render(
      <MantineProvider>
        <ImageGenerationErrorTips
          record={moderationRecord}
          onRetry={vi.fn()}
          onEdit={vi.fn()}
          onResume={vi.fn()}
          isRetrying={false}
        />
      </MantineProvider>
    )
    expect(screen.getByRole('button', { name: 'Edit prompt' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Resume Generation' })).toBeNull()
  })
})
