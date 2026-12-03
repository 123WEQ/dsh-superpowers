import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { apply } from '../index.js'

function fakeCtx() {
  const captured = { provider: null, warns: [] }
  const ctx = {
    skills: { registerProvider(fn) { captured.provider = fn({ invalidate() {} }) } },
    systemPrompt: { section() {} },
    workspaceRegistry: { list: () => [], create: () => ({}) },
    on() {},
    logger: { warn(m) { captured.warns.push(m) } },
  }
  return { ctx, captured }
}

test('lists the 14 packaged skills with parsed descriptions', async () => {
  const { ctx, captured } = fakeCtx()
  apply(ctx, {})
  const { candidates, complete } = await captured.provider.list({})
  assert.equal(candidates.length, 14)
  assert.equal(complete, true)
  const brain = candidates.find((c) => c.name === 'brainstorming')
  assert.match(brain.description, /before any creative work/)
  assert.ok(!brain.description.startsWith('"') && !brain.description.endsWith('"'))
  assert.equal(brain.rank, 600)
  assert.equal(brain.provider, 'superpowers')
  assert.equal(brain.source, 'bundled')
  assert.equal(brain.invocation.modelInvocable, true)
  assert.ok(!brain.resourceBase.path.includes('\\'))
})

test('get returns the body without frontmatter', async () => {
  const { ctx, captured } = fakeCtx()
  apply(ctx, {})
  const { candidates } = await captured.provider.list({})
  const brain = candidates.find((c) => c.name === 'brainstorming')
  const skill = await captured.provider.get(brain, {})
  assert.ok(skill.content.startsWith('# Brainstorming'))
  assert.ok(!skill.content.includes('---\nname:'))
  assert.equal(skill.rank, undefined)
})

test('a malformed skill is omitted and reported once, others survive', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'sp-skills-'))
  mkdirSync(join(dir, 'good'))
  writeFileSync(join(dir, 'good', 'SKILL.md'), '---\nname: good\ndescription: works\n---\n\nbody')
  mkdirSync(join(dir, 'bad'))
  writeFileSync(join(dir, 'bad', 'SKILL.md'), 'no frontmatter at all')
  const { ctx, captured } = fakeCtx()
  apply(ctx, { assetRoot: dir })
  const { candidates, complete } = await captured.provider.list({})
  assert.equal(candidates.length, 1)
  assert.equal(candidates[0].name, 'good')
  assert.equal(complete, false)
  assert.equal(captured.warns.length, 1)
  rmSync(dir, { recursive: true, force: true })
})
