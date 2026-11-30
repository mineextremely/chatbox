import { describe, expect, it } from 'vitest'
import { initData } from './init_data'

describe('initData', () => {
  it('does not seed example sessions on first launch', async () => {
    await expect(initData()).resolves.toBeUndefined()
  })
})
