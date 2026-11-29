import { type NativeWebSearchCredentialSources, resolveNativeWebSearchApiKey } from '@shared/services/native-web-search'
import type { WebSearchProviderValue } from './constants'

export type WebSearchReadinessSettings = NativeWebSearchCredentialSources & {
  extension: { webSearch: { provider: WebSearchProviderValue; searxngBaseUrl?: string } }
}

export type WebSearchConfigurationIssue =
  | 'deepseek-api-key'
  | 'tavily-api-key'
  | 'bocha-api-key'
  | 'querit-api-key'
  | 'searxng-instance'

export function getWebSearchConfigurationIssue(
  settings: WebSearchReadinessSettings,
  provider: WebSearchProviderValue = settings.extension.webSearch.provider
): WebSearchConfigurationIssue | null {
  switch (provider) {
    case 'build-in':
      // Removed provider: no credentials can satisfy it; runtime reports it as unsupported.
      return null
    case 'searxng':
      return settings.extension.webSearch.searxngBaseUrl?.trim() ? null : 'searxng-instance'
    case 'bing':
      return null
    default:
      return resolveNativeWebSearchApiKey(settings, provider).trim() ? null : (`${provider}-api-key` as const)
  }
}
