import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { userDataRoot } = vi.hoisted(() => ({ userDataRoot: { current: '' } }))

vi.mock('electron', () => ({
  app: {
    getPath: vi.fn(() => userDataRoot.current),
  },
}))

vi.mock('../util', () => ({
  getLogger: () => ({
    warn: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  }),
}))

vi.mock('./builtin', () => ({
  builtinSkills: [
    {
      metadata: { name: 'seeded-skill', description: 'seed description' },
      body: 'seed body',
      version: 1,
    },
  ],
}))

import { discoverBuiltinSkills, ensureBuiltinSeeded, getBuiltinSkillsDir } from './builtin-sync'

describe('builtin skill snapshot', () => {
  beforeEach(() => {
    userDataRoot.current = fs.mkdtempSync(path.join(os.tmpdir(), 'chatbox-builtin-skills-'))
  })

  afterEach(() => {
    fs.rmSync(userDataRoot.current, { recursive: true, force: true })
  })

  it('writes packaged seed skills into the snapshot directory', () => {
    ensureBuiltinSeeded()

    const content = fs.readFileSync(path.join(getBuiltinSkillsDir(), 'seeded-skill', 'SKILL.md'), 'utf-8')
    expect(content).toContain('seeded-skill')
    expect(content).toContain('seed body')
  })

  it('discovers seeded skills as builtin entries', () => {
    const skills = discoverBuiltinSkills()

    expect(skills).toHaveLength(1)
    expect(skills[0]).toMatchObject({
      name: 'seeded-skill',
      isBuiltin: true,
      source: { type: 'builtin' },
    })
  })
})
