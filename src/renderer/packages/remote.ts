import { ofetch } from 'ofetch'
import { z } from 'zod'
import { getLogger } from '@/lib/utils'
import { type ClaimedAgentModeReward, ClaimFreeAgentModeRewardResponseSchema } from '@/packages/agent-mode-reward'
import { VibedropEmailRequiredError } from '@/packages/vibedrop-errors'
import platform from '@/platform'
import { authInfoStore } from '@/stores/authInfoStore'
import { CHATBOX_BUILD_CHANNEL, USE_BETA_CHATBOX, USE_LOCAL_CHATBOX } from '@/variables'
import { ApiError } from '../../shared/models/errors'
import { createAfetch, createAuthenticatedAfetch, uploadFile } from '../../shared/request/request'
import {
  type NativeLicenseRequestOptions,
  validateNativeLicense,
} from '../../shared/services/native-license'
import { reportNativeContent } from '../../shared/services/native-report'
import {
  type ChatboxAIPlanType,
  type Config,
  type CopilotDetail,
  type ModelProvider,
  ProviderModelInfoSchema,
  type RemoteConfig,
  type SessionRagConfig,
  type Settings,
} from '../../shared/types'
import { getOS } from './navigator'

const log = getLogger('remote-api')

let _afetch: ReturnType<typeof createAfetch> | null = null
let afetchPromise: Promise<ReturnType<typeof createAfetch>> | null = null

async function initAfetch(): Promise<ReturnType<typeof createAfetch>> {
  if (afetchPromise) return afetchPromise

  afetchPromise = (async () => {
    _afetch = createAfetch({
      type: platform.type,
      platform: await platform.getPlatform(),
      os: getOS(),
      version: await platform.getVersion(),
    })
    return _afetch
  })()

  return afetchPromise
}

async function getAfetch() {
  if (!_afetch) {
    return await initAfetch()
  }
  return _afetch
}

// ========== Authenticated Afetch (带 token 自动刷新) ==========

let _authenticatedAfetch: ReturnType<typeof createAuthenticatedAfetch> | null = null
let authenticatedAfetchPromise: Promise<ReturnType<typeof createAuthenticatedAfetch>> | null = null

async function initAuthenticatedAfetch(): Promise<ReturnType<typeof createAuthenticatedAfetch>> {
  if (authenticatedAfetchPromise) return authenticatedAfetchPromise

  authenticatedAfetchPromise = (async () => {
    _authenticatedAfetch = createAuthenticatedAfetch({
      platformInfo: {
        type: platform.type,
        platform: await platform.getPlatform(),
        os: getOS(),
        version: await platform.getVersion(),
      },
      getTokens: async () => {
        const tokens = authInfoStore.getState().getTokens()
        return tokens
      },
      refreshTokens: async (refreshToken: string) => {
        const result = await refreshAccessToken({ refreshToken })
        authInfoStore.getState().setTokens(result)
        return result
      },
      clearTokens: async () => {
        authInfoStore.getState().clearTokens()
      },
    })
    return _authenticatedAfetch
  })()

  return authenticatedAfetchPromise
}

async function getAuthenticatedAfetch() {
  if (!_authenticatedAfetch) {
    return await initAuthenticatedAfetch()
  }
  return _authenticatedAfetch
}

// ========== API ORIGIN 根据可用性维护 ==========

// const RELEASE_ORIGIN = 'https://releases.chatboxai.app'
export function getAPIOrigin() {
  return getChatboxOrigin()
}

export function getChatboxOrigin() {
  if (USE_LOCAL_CHATBOX) {
    return 'http://localhost:3002'
  } else if (USE_BETA_CHATBOX) {
    return 'https://beta.chatboxai.app'
  } else {
    return 'https://chatboxai.app'
  }
}

const getChatboxHeaders = async () => {
  return {
    'CHATBOX-PLATFORM': await platform.getPlatform(),
    'CHATBOX-PLATFORM-TYPE': platform.type,
    'CHATBOX-CHANNEL': CHATBOX_BUILD_CHANNEL,
    'CHATBOX-VERSION': await platform.getVersion(),
    'CHATBOX-OS': getOS(),
  }
}

// ========== 各个接口方法 ==========

export async function checkNeedUpdate(version: string, os: string, config: Config, settings: Settings) {
  type Response = {
    need_update?: boolean
  }
  // const res = await ofetch<Response>(`${RELEASE_ORIGIN}/chatbox_need_update/${version}`, {
  const res = await ofetch<Response>(`${getAPIOrigin()}/chatbox_need_update/${version}`, {
    method: 'POST',
    retry: 3,
    body: {
      uuid: config.uuid,
      os: os,
    },
  })
  return !!res.need_update
}


export async function listCopilotTags(lang: string) {
  type Response = {
    data: string[]
  }
  const res = await ofetch<Response>(`${getAPIOrigin()}/api/system_copilots/tags/${lang}`, {
    method: 'GET',
    retry: 3,
  })
  return res.data
}

export async function listCopilotsByCursor(
  lang: string,
  filters?: {
    limit?: number
    cursor?: string
    tag?: string
    search?: string
  }
) {
  type Response = {
    data: CopilotDetail[]
    next_cursor: string | null
  }
  const res = await ofetch<Response>(`${getAPIOrigin()}/api/system_copilots/list`, {
    method: 'POST',
    retry: 3,
    body: { lang, ...filters },
  })
  return res
}

export async function recordCopilotUsage(params: {
  id: string
  action: 'create_session' | 'create_thread' | 'create_message' | 'use_copilot'
}) {
  await ofetch(`${getAPIOrigin()}/api/system_copilots/record_usage`, {
    method: 'POST',
    body: {
      ...params,
      device_id: (await platform.getConfig()).uuid,
    },
  })
}

export async function recordCopilotShare(detail: CopilotDetail) {
  await ofetch(`${getAPIOrigin()}/api/copilots/share-record`, {
    method: 'POST',
    body: {
      detail: detail,
    },
  })
}

export async function getPremiumPrice() {
  type Response = {
    data: {
      price: number
      discount: number
      discountLabel: string
    }
  }
  const res = await ofetch<Response>(`${getAPIOrigin()}/api/premium/price`, {
    retry: 3,
  })
  return res.data
}

export async function getRemoteConfig(config: keyof RemoteConfig) {
  type Response = {
    data: Pick<RemoteConfig, typeof config>
  }
  const res = await ofetch<Response>(`${getAPIOrigin()}/api/remote_config/${config}`, {
    retry: 3,
    headers: await getChatboxHeaders(),
  })
  return res['data']
}

/**
 * In-memory cache for session RAG remote config. The config controls toolset
 * capabilities (rerank availability, rerank model) which the renderer needs every time
 * a tool set is built — once per generation. Hitting the network on each call is
 * wasteful and adds latency to message submission. The remote config changes rarely
 * (capability flag flips, model swaps), so a 10-minute TTL is comfortable.
 *
 * Each cache entry stores the in-flight promise so concurrent callers share a single
 * request. On rejection the entry is evicted so the next caller retries.
 */
type SessionRagConfigCacheEntry = {
  expiresAt: number
  promise: Promise<SessionRagConfig>
}

const SESSION_RAG_CONFIG_CACHE_TTL_MS = 10 * 60 * 1000
const sessionRagConfigCache = new Map<string, SessionRagConfigCacheEntry>()

export async function getSessionRagConfig(params?: { licenseKey?: string }) {
  type Response = {
    data: SessionRagConfig
  }
  const cacheKey = params?.licenseKey ?? ''
  const now = Date.now()
  const cached = sessionRagConfigCache.get(cacheKey)
  if (cached && cached.expiresAt > now) {
    return cached.promise
  }

  const promise = (async () => {
    const headers = await getChatboxHeaders()
    const res = await ofetch<Response>(`${getAPIOrigin()}/api/session_rag/config`, {
      retry: 3,
      headers: {
        ...(params?.licenseKey ? { Authorization: `Bearer ${params.licenseKey}` } : {}),
        ...headers,
      },
    })
    return res.data
  })()

  const entry: SessionRagConfigCacheEntry = {
    expiresAt: now + SESSION_RAG_CONFIG_CACHE_TTL_MS,
    promise,
  }
  sessionRagConfigCache.set(cacheKey, entry)

  // Evict on failure so the next caller retries instead of being stuck with a rejected
  // promise for the entire TTL window.
  promise.catch(() => {
    if (sessionRagConfigCache.get(cacheKey) === entry) {
      sessionRagConfigCache.delete(cacheKey)
    }
  })

  return promise
}

/**
 * Invalidate cached session RAG config. Call this when the license changes or when the
 * caller has reason to believe the remote config has been updated (e.g. user just
 * activated a new license, signed out).
 */
export function invalidateSessionRagConfigCache(licenseKey?: string) {
  if (licenseKey === undefined) {
    sessionRagConfigCache.clear()
    return
  }
  sessionRagConfigCache.delete(licenseKey)
}

export interface DialogConfig {
  markdown: string
  buttons: { label: string; url: string }[]
}

export async function getDialogConfig(params: { uuid: string; language: string; version: string }) {
  type Response = {
    data: null | DialogConfig
  }
  const res = await ofetch<Response>(`${getAPIOrigin()}/api/dialog_config`, {
    method: 'POST',
    retry: 3,
    body: params,
    headers: await getChatboxHeaders(),
  })
  return res['data'] || null
}

export async function parseUserLinkFree(params: { url: string }) {
  const afetch = await getAfetch()
  const res = await afetch(params.url, { method: 'GET' })
  const html = await res.text()
  const titleMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)
  const title = decodeHtmlEntities(titleMatch?.[1] ?? '').trim()
  const text = decodeHtmlEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<\/(p|div|li|h[1-6]|tr|section|article)>/gi, '\n')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/[ \t]+/g, ' ')
    .replace(/\s*\n\s*/g, '\n')
    .trim()
  return { title: title || params.url, text }
}

function decodeHtmlEntities(value: string) {
  return value
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCharCode(Number(code)))
}
async function getLicenseRequestOptions(): Promise<NativeLicenseRequestOptions> {
  const afetch = await getAfetch()
  return {
    apiOrigin: getAPIOrigin(),
    fetchFn: (input, init) => afetch(input, init, { retry: 5 }),
    headers: await getChatboxHeaders(),
  }
}

export async function validateLicense(params: { licenseKey: string; instanceId: string }) {
  return { valid: await validateNativeLicense(params.licenseKey, params.instanceId, await getLicenseRequestOptions()) }
}

const RemoteModelInfoSchema = z.object({
  modelId: z.string(),
  modelName: z.string(),
  description: z.string().optional(),
  points_per_image: z.number().int().positive().optional().catch(undefined),
  labels: z.array(z.string()).optional(),
  type: z.enum(['chat', 'embedding', 'rerank', 'image']).optional(),
  apiStyle: z.enum(['google', 'openai', 'openai-responses', 'anthropic']).optional(),
  contextWindow: z.number().optional(),
  capabilities: z.array(z.enum(['vision', 'tool_use', 'reasoning'])).optional(),
})

export type RemoteModelInfo = z.infer<typeof RemoteModelInfoSchema>

// Model catalogs may include protocols or capabilities this client cannot use.
const RemoteModelListSchema = z.array(z.unknown()).transform((items) =>
  items.flatMap((item) => {
    const result = RemoteModelInfoSchema.safeParse(item)
    return result.success ? [result.data] : []
  })
)

const ModelManifestResponseSchema = z.object({
  success: z.boolean().optional(),
  data: z.object({
    groupName: z.string(),
    models: RemoteModelListSchema,
    imageModels: RemoteModelListSchema.optional().default([]),
  }),
})

export async function getModelManifest(params: { aiProvider: ModelProvider; licenseKey?: string; language?: string }) {
  const afetch = await getAfetch()
  const res = await afetch(
    `${getAPIOrigin()}/api/model_manifest`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(await getChatboxHeaders()),
      },
      body: JSON.stringify({
        aiProvider: params.aiProvider,
        licenseKey: params.licenseKey,
        language: params.language,
      }),
    },
    {
      retry: 2,
    }
  )
  const { success, data, error } = ModelManifestResponseSchema.safeParse(await res.json())
  if (!success) {
    log.error('getModelManifest error', error)
    throw error
  }
  return data.data
}

export async function reportContent(params: { id: string; type: string; details: string }) {
  const afetch = await getAfetch()
  await reportNativeContent({
    ...params,
    apiOrigin: getAPIOrigin(),
    fetchFn: (input, init) => afetch(input, init),
    headers: await getChatboxHeaders(),
  })
}

const ProviderInfoResponseSchema = z.object({
  success: z.boolean(),
  data: z.record(z.string(), ProviderModelInfoSchema.nullable()),
})

export async function getProviderModelsInfo(params: { modelIds: string[] }) {
  const afetch = await getAfetch()
  const res = await afetch(
    `${getAPIOrigin()}/api/provider_models_info`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(await getChatboxHeaders()),
      },
      body: JSON.stringify(params),
    },
    {
      retry: 2,
    }
  )
  const json = ProviderInfoResponseSchema.parse(await res.json())
  return json.data
}

export async function requestLoginTicketId() {
  type Response = {
    data: {
      ticket_id: string
    }
  }
  const afetch = await getAfetch()

  let deviceType: string
  if (platform.type === 'mobile') {
    deviceType = await platform.getPlatform()
  } else if (platform.type === 'desktop') {
    const os = getOS()
    deviceType = os
  } else {
    // web 或其他
    deviceType = platform.type
  }
  const appVersion = await platform.getVersion()
  const deviceName = await platform.getDeviceName()

  const res = await afetch(
    `${getAPIOrigin()}/api/auth/request_login_ticket`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(await getChatboxHeaders()),
      },
      body: JSON.stringify({
        device_type: deviceType,
        app_version: appVersion,
        device_name: deviceName,
      }),
    },
    {
      retry: 3,
    }
  )
  const json: Response = await res.json()
  return json.data.ticket_id
}

export async function sendEmailLoginCode(params: { email: string; lang?: string; signal?: AbortSignal }) {
  type Response = {
    data: {
      result: string
    }
  }
  const afetch = await getAfetch()
  const res = await afetch(
    `${getAPIOrigin()}/api/auth/send_email_login_code`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(await getChatboxHeaders()),
      },
      body: JSON.stringify({
        email: params.email,
        lang: params.lang,
      }),
      signal: params.signal,
    },
    {
      retry: 2,
    }
  )
  const json: Response = await res.json()
  return json.data.result
}

export async function loginOrSignupWithEmailCode(params: { email: string; code: string }) {
  type Response = {
    data: {
      access_token: string
      refresh_token: string
    }
    success: boolean
  }
  const afetch = await getAfetch()
  const res = await afetch(
    `${getAPIOrigin()}/api/auth/login_or_signup_with_email_code`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(await getChatboxHeaders()),
      },
      body: JSON.stringify({
        email: params.email,
        code: params.code,
      }),
    },
    {
      retry: 1,
    }
  )
  const json: Response = await res.json()
  return {
    accessToken: json.data.access_token,
    refreshToken: json.data.refresh_token,
  }
}

export async function getWebAuthToken(): Promise<string> {
  type Response = {
    data: {
      web_auth_token: string
    }
    success: boolean
  }
  const afetch = await getAuthenticatedAfetch()
  const res = await afetch(
    `${getAPIOrigin()}/api/auth/web_auth_token/generate`,
    {
      method: 'POST',
      headers: {
        ...(await getChatboxHeaders()),
      },
    },
    {
      retry: 2,
    }
  )
  const json: Response = await res.json()
  return json.data.web_auth_token
}

export async function checkLoginStatus(ticketId: string) {
  type Response = {
    data: {
      status?: 'success' | 'rejected' | 'pending'
      access_token?: string
      refresh_token?: string
    }
    success: boolean
  }
  const afetch = await getAfetch()
  const res = await afetch(
    `${getAPIOrigin()}/api/auth/login_status`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(await getChatboxHeaders()),
      },
      body: JSON.stringify({ ticket_id: ticketId }),
    },
    {
      retry: 2,
    }
  )
  const json: Response = await res.json()
  const responseStatus = json.data.status
  const accessToken = json.data.access_token || null
  const refreshToken = json.data.refresh_token || null

  let status: 'pending' | 'success' | 'rejected' = 'pending'
  if (responseStatus === 'success' && accessToken && refreshToken) {
    status = 'success'
  } else if (responseStatus === 'rejected') {
    status = 'rejected'
  }

  return {
    status,
    accessToken,
    refreshToken,
  }
}

export async function refreshAccessToken(params: { refreshToken: string }) {
  type Response = {
    data: {
      result: string
    }
  }
  const afetch = await getAfetch()
  const res = await afetch(
    `${getAPIOrigin()}/api/auth/token_refresh`,
    {
      method: 'POST',
      headers: {
        'x-chatbox-refresh-token': params.refreshToken,
        ...(await getChatboxHeaders()),
      },
    },
    {
      retry: 2,
    }
  )
  const json: Response = await res.json()
  // log.info('✅ refreshAccessToken response', json)

  const accessToken = res.headers.get('x-chatbox-access-token')
  const refreshToken = res.headers.get('x-chatbox-refresh-token')

  if (!accessToken || !refreshToken) {
    log.error('❌ Missing tokens in response headers:', {
      accessToken: accessToken ? 'present' : 'missing',
      refreshToken: refreshToken ? 'present' : 'missing',
    })
    throw new Error('Failed to refresh token: missing tokens in response headers')
  }

  return {
    accessToken,
    refreshToken,
  }
}

export async function getUserProfile() {
  type Response = {
    data: {
      email: string
      id: string
      created_at: string
    }
  }
  const afetch = await getAuthenticatedAfetch()
  const res = await afetch(
    `${getAPIOrigin()}/api/user/profile`,
    {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(await getChatboxHeaders()),
      },
    },
    {
      retry: 2,
    }
  )
  const json: Response = await res.json()
  return json.data
}

/**
 * Issue (or fetch the cached) VibeDrop publish key for the logged-in user.
 * chatbox-backend acts as a trusted VibeDrop partner: it derives the email from
 * the JWT and returns a key bound to that account. Throws
 * VibedropEmailRequiredError when the account has no email.
 */
export async function issueVibedropKey(): Promise<{ vdKey: string; tier: string }> {
  const afetch = await getAuthenticatedAfetch()
  try {
    const res = await afetch(
      `${getAPIOrigin()}/api/vibedrop/issue-key`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(await getChatboxHeaders()),
        },
      },
      // No retry: issue-key is a fast upsert; email_required is a deterministic
      // 400 and retrying it just wastes a round-trip (afetch retries all non-2xx).
      { retry: 0 }
    )
    const json: { vd_key: string; tier: string } = await res.json()
    return { vdKey: json.vd_key, tier: json.tier }
  } catch (e) {
    if (e instanceof ApiError && e.responseBody) {
      try {
        const parsed = JSON.parse(e.responseBody)
        if (parsed?.error?.code === 'email_required') {
          throw new VibedropEmailRequiredError('email required')
        }
      } catch (parseErr) {
        if (parseErr instanceof VibedropEmailRequiredError) throw parseErr
      }
    }
    throw e
  }
}

export interface UserLicense {
  id: number
  key: string
  status: string
  platform: string
  product_name: string
  plan?: ChatboxAIPlanType
  payment_type: string
  image_usage: number
  unified_token_usage: number
  unified_token_limit: number
  unified_token_usage_details: Array<{
    type: string
    token_usage: number
    token_limit: number
  }>
  image_limit: number
  next_token_refresh_at: string
  expires_at: string
  created_at: string
  recurring_canceled: boolean
  quota_packs: UserLicenseQuotaPack[]
}

export interface UserLicenseQuotaPack {
  id: number
  license_key: string
  product_name: string
  quantity: number
  quota_limit: number
  quota_usage: number
  status: string
  current_period_start: string | null
  current_period_end: string | null
}

export async function listLicensesByUser(): Promise<UserLicense[]> {
  type Response = {
    data: UserLicense[]
  }
  const afetch = await getAuthenticatedAfetch()
  const res = await afetch(
    `${getAPIOrigin()}/api/license/list_by_user`,
    {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(await getChatboxHeaders()),
      },
    },
    {
      retry: 2,
    }
  )
  const json: Response = await res.json()
  return json.data
}

export async function claimProTrial(licenseKey: string) {
  const afetch = await getAuthenticatedAfetch()
  await afetch(
    `${getAPIOrigin()}/api/license/claim_pro_trial`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(await getChatboxHeaders()),
      },
      body: JSON.stringify({ license_key: licenseKey }),
    }
  )
}

export async function claimFreeAgentModeReward(licenseKey: string): Promise<ClaimedAgentModeReward> {
  const normalizedLicenseKey = licenseKey.trim()
  if (!normalizedLicenseKey) {
    throw new Error('A license key is required to claim the Agent Mode reward')
  }

  const afetch = await getAfetch()
  const res = await afetch(
    `${getAPIOrigin()}/api/license/claim-free-agent-mode-reward`,
    {
      method: 'POST',
      headers: {
        ...(await getChatboxHeaders()),
        Authorization: `Bearer ${normalizedLicenseKey}`,
      },
    },
    {
      retry: 0,
    }
  )
  return ClaimFreeAgentModeRewardResponseSchema.parse(await res.json())
}
