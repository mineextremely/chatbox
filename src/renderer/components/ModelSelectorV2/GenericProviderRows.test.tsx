import { ModelProviderEnum } from '@shared/types'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { GenericProviderRows } from './GenericProviderRows'

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }),
}))
vi.mock('./ModelRow', () => ({
  ModelRow: ({ detail }: { detail: { name: string } }) => <button>{detail.name}</button>,
}))
vi.mock('./ProviderRowHeader', () => ({
  ProviderRowHeader: ({ provider }: { provider: { name: string } }) => <header>{provider.name}</header>,
}))

const provider = { id: ModelProviderEnum.OpenAI, name: 'OpenAI' }
const model = { modelId: 'gpt-4o', nickname: 'GPT-4o' }
const noop = () => undefined

function renderRows(favoriteOnly: boolean, withByok = false) {
  return renderToStaticMarkup(
    <GenericProviderRows
      favoriteOnly={favoriteOnly}
      genericProviders={[
        { ...provider, models: [model] },
        ...(withByok ? [{ id: 'custom', name: 'Custom', models: [{ modelId: 'byok-chat' }] }] : []),
      ]}
      favoritedModels={[{ provider, model }]}
      collapsedProviders={{}}
      search=""
      isMobile={false}
      isFavorited={() => true}
      onToggleProvider={noop}
      onSelect={noop}
      onToggleFavorite={noop}
      onShowMobileDetail={noop}
      onDesktopDetailOpen={noop}
      onDesktopDetailClose={noop}
      onDisabledSelect={noop}
    />
  )
}

describe('generic provider rows', () => {
  it.each([false, true])('renders provider models in both list modes, favoriteOnly=%s', (favoriteOnly) => {
    const html = renderRows(favoriteOnly)
    expect(html).toContain('GPT-4o')
    expect(html).not.toContain('BYOK')
  })

  it('places the BYOK section after provider models', () => {
    const html = renderRows(false, true)
    expect(html.indexOf('GPT-4o')).toBeLessThan(html.indexOf('BYOK'))
    expect(html.indexOf('BYOK')).toBeLessThan(html.indexOf('byok-chat'))
  })

  it('gives the sticky BYOK divider a plain bar fill instead of a second glass layer', () => {
    const html = renderRows(false, true)
    expect(html).toContain('chatbox-glass-bar')
    expect(html).not.toContain('chatbox-glass-surface')
  })
})
