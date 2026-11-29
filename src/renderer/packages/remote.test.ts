import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  checkLoginStatus,
  getModelManifest,
  getUserProfile,
  getWebAuthToken,
  listLicensesByUser,
  loginOrSignupWithEmailCode,
  refreshAccessToken,
  requestLoginTicketId,
  sendEmailLoginCode,
} from './remote'

const { afetch } = vi.hoisted(() => ({ afetch: vi.fn() }))

vi.mock('@shared/request/request', () => ({
  createAfetch: () => afetch,
  createAuthenticatedAfetch: () => afetch,
}))
vi.mock('@/lib/utils', () => ({ getLogger: () => ({ error: vi.fn() }) }))
vi.mock('@/platform', () => ({
  default: {
    type: 'web',
    getPlatform: async () => 'web',
    getVersion: async () => 'test',
    getDeviceName: async () => 'test',
  },
}))
vi.mock('@/stores/authInfoStore', () => ({ authInfoStore: {} }))
vi.mock('@/variables', () => ({ CHATBOX_BUILD_CHANNEL: 'test', USE_BETA_CHATBOX: false, USE_LOCAL_CHATBOX: false }))
vi.mock('./navigator', () => ({ getOS: () => 'Unknown' }))

const supportedModels = [
  { modelId: 'chat', modelName: 'Chat', apiStyle: 'openai' },
  { modelId: 'responses', modelName: 'Responses', apiStyle: 'openai-responses' },
  { modelId: 'legacy', modelName: 'Legacy' },
]
const incompatibleModels = [
  { modelId: 'future', modelName: 'Future', apiStyle: 'future-api' },
  { modelId: 'future-capability', modelName: 'Future capability', capabilities: ['future-capability'] },
  { modelId: 'malformed' },
  null,
]
const image = {
  modelId: 'image',
  modelName: 'Image',
  type: 'image',
  apiStyle: 'openai',
  description: 'Create detailed images from text and reference images.',
}

function respond(data: unknown) {
  afetch.mockResolvedValue({ json: async () => ({ success: true, data }) })
}

describe('remote model catalog compatibility', () => {
  beforeEach(() => afetch.mockReset())

  it('keeps supported manifest models and images when other entries are incompatible', async () => {
    respond({
      groupName: 'Provider',
      models: [...supportedModels, ...incompatibleModels],
      imageModels: [...incompatibleModels, image],
    })

    const result = await getModelManifest({ aiProvider: 'openai' })

    expect(result.models).toEqual(supportedModels)
    expect(result.imageModels).toEqual([image])
  })

  it('returns empty collections when every model is incompatible', async () => {
    respond({ groupName: 'Provider', models: incompatibleModels })
    expect(await getModelManifest({ aiProvider: 'openai' })).toMatchObject({ models: [], imageModels: [] })
  })

  it('rejects malformed response envelopes', async () => {
    respond({ groupName: 'Provider', models: {} })
    await expect(getModelManifest({ aiProvider: 'openai' })).rejects.toThrow()
  })
})
describe('account API origin', () => {
  beforeEach(() => {
    afetch.mockReset().mockResolvedValue({ json: async () => ({ data: {} }), headers: { get: () => 'token' } })
  })

  it('passes the email-code abort signal to the request', async () => {
    const signal = new AbortController().signal
    await sendEmailLoginCode({ email: 'user@example.test', signal })
    expect(afetch.mock.calls[0][1].signal).toBe(signal)
  })

  it.each([
    ['/api/auth/request_login_ticket', () => requestLoginTicketId()],
    ['/api/auth/send_email_login_code', () => sendEmailLoginCode({ email: 'user@example.test' })],
    [
      '/api/auth/login_or_signup_with_email_code',
      () => loginOrSignupWithEmailCode({ email: 'user@example.test', code: '1' }),
    ],
    ['/api/auth/web_auth_token/generate', () => getWebAuthToken()],
    ['/api/auth/login_status', () => checkLoginStatus('ticket')],
    ['/api/auth/token_refresh', () => refreshAccessToken({ refreshToken: 'refresh' })],
    ['/api/user/profile', () => getUserProfile()],
    ['/api/license/list_by_user', () => listLicensesByUser()],
  ])('sends %s to the selected Chatbox API origin', async (path, call) => {
    await call()

    expect(afetch.mock.calls[0][0]).toBe(`https://example.test${path}`)
  })
})

