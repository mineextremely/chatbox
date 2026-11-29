import { describe, expect, it } from 'vitest'
import { resolveWebBrowsing } from './web-browsing'

describe('resolveWebBrowsing', () => {
  it.each([
    { explicit: undefined, expected: false },
    { explicit: true, expected: true },
    { explicit: false, expected: false },
  ] as const)('resolves explicit=$explicit to $expected', ({ explicit, expected }) => {
    expect(resolveWebBrowsing(explicit)).toBe(expected)
  })
})
