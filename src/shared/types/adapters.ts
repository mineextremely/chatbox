import type { OAuthCredentials } from '../oauth/types'
import type { PlatformType } from '../platform'

/** Minimal cross-host shape used when a signal is only forwarded or inspected. */
export interface AbortSignalLike {
  readonly aborted: boolean
}

export interface ApiRequestOptions {
  url: string
  method?: string
  headers?: Record<string, string>
  body?: RequestInit['body']
  useProxy?: boolean
  signal?: AbortSignalLike
  retry?: number
}

export interface StorageAdapter {
  saveImage(folder: string, dataUrl: string): Promise<string>
  getImage(storageKey: string): Promise<string>
}

export interface OAuthAdapter {
  refreshCredential(providerId: string, credential: OAuthCredentials): Promise<OAuthCredentials>
  persistCredential(providerId: string, credential: OAuthCredentials): void
  clearCredential(providerId: string): void
}

export interface RequestAdapter {
  fetchWithOptions(
    url: string,
    init?: RequestInit,
    options?: { retry?: number }
  ): Promise<Response>
  apiRequest(options: ApiRequestOptions): Promise<Response>
}

export interface ModelDependencies {
  request: RequestAdapter
  storage: StorageAdapter
  getRemoteConfig(): any
  oauth?: OAuthAdapter
  /** Current platform type, used for OAuth auth resolution */
  platformType?: PlatformType
}
