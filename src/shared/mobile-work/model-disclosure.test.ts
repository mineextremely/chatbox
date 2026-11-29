import { describe, expect, it, vi } from 'vitest'
import { ModelProviderType } from '../types/provider'
import { workModelDisclosure } from './model-disclosure'

vi.mock('../providers/registry', () => ({
  getProviderDefinition: (id: string) => (id === 'openai' ? { name: 'OpenAI' } : undefined),
}))

describe('work model disclosure', () => {
  it('shows the configured recipient and model name independently of its internal identity', () => {
    const settings = { provider: 'custom-provider-secret-id', modelId: 'gpt-4o' }
    const globalSettings = {
      customProviders: [
        { id: settings.provider, name: 'Company Gateway', isCustom: true as const, type: ModelProviderType.OpenAI },
      ],
      providers: { [settings.provider]: { models: [{ modelId: 'gpt-4o', nickname: 'Analysis Model' }] } },
    }
    expect(workModelDisclosure(settings, globalSettings)).toEqual({
      modelName: 'Company Gateway / Analysis Model',
      modelIdentity: JSON.stringify([settings.provider, settings.modelId]),
    })
    const renamed = {
      ...globalSettings,
      customProviders: [{ ...globalSettings.customProviders[0], name: 'Renamed Gateway' }],
    }
    expect(workModelDisclosure(settings, renamed).modelIdentity).toBe(
      workModelDisclosure(settings, globalSettings).modelIdentity
    )
  })

  it('resolves a known built-in provider by its display name', () => {
    expect(workModelDisclosure({ provider: 'openai', modelId: 'gpt-4o' }, {})).toEqual({
      modelName: 'OpenAI / gpt-4o',
      modelIdentity: JSON.stringify(['openai', 'gpt-4o']),
    })
  })
})
