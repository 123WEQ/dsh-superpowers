import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { apply } from '../index.js'

const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/

function fakeCtx() {
  const captured = { provider: null, warns: [] }
  const ctx = {
    skills: { registerProvider(fn) { captured.provider = fn({ invalidate() {} }) } },
    systemPrompt: { section() {} },
    get() { return undefined },
    on() {},
    logger: {
      warn(m) { captured.warns.push(String(m)) },
      info() {},
    },
  }
  return { ctx, captured }
}

test('lists the 14 packaged skills with a candidate shape the registry accepts', async () => {
  const { ctx, captured } = fakeCtx()
  apply(ctx, {})
  const { candidates, complete } = await captured.provider.list({})
  assert.equal(candidates.length, 14)
  assert.equal(complete, true)
  const brain = candidates.find((c) => c.name === 'brainstorming')
  assert.match(brain.description, /before any creative work/)
  assert.ok(!brain.description.startsWith('"') && !brain.description.endsWith('"'))
  for (const candidate of candidates) {
    assert.match(candidate.name, KEBAB)
    assert.ok(candidate.description.length > 0)
    assert.equal(candidate.provider, captured.provider.name)
    assert.equal(candidate.source, 'bundled')
    assert.equal(Number.isFinite(candidate.rank), true)
    assert.equal(candidate.invocation.modelInvocable, true)
    assert.equal(candidate.invocation.userInvocable, true)
    assert.equal(candidate.resourceBase.kind, 'directory')
    assert.ok(!candidate.resourceBase.path.includes('\\'))
    assert.ok(candidate.locator.endsWith('SKILL.md'))
  }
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

test('a malformed skill is omitted and the catalog stays complete (persistent failure, not transient)', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'sp-skills-'))
  mkdirSync(join(dir, 'good'))
  writeFileSync(join(dir, 'good', 'SKILL.md'), '---\nname: good\ndescription: works\n---\n\nbody')
  mkdirSync(join(dir, 'bad'))
  writeFileSync(join(dir, 'bad', 'SKILL.md'), 'no frontmatter at all')
  const { ctx, captured } = fakeCtx()
  apply(ctx, { assetRoot: dir })
  const { candidates, complete } = await captured.provider.list({})
  const skillWarns = captured.warns.filter((m) => !/no workspace service/.test(m))
  assert.equal(candidates.length, 1)
  assert.equal(candidates[0].name, 'good')
  assert.equal(complete, true)
  assert.equal(skillWarns.length, 1)
  assert.match(skillWarns[0], /bad/)
  rmSync(dir, { recursive: true, force: true })
})

test('an unreadable skill marks the observation transient so the registry retries', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'sp-skills-'))
  mkdirSync(join(dir, 'good'))
  writeFileSync(join(dir, 'good', 'SKILL.md'), '---\nname: good\ndescription: works\n---\n\nbody')
  mkdirSync(join(dir, 'empty'))
  const { ctx, captured } = fakeCtx()
  apply(ctx, { assetRoot: dir })
  const { candidates, complete } = await captured.provider.list({})
  assert.equal(candidates.length, 1)
  assert.equal(complete, false)
  assert.equal(captured.warns.filter((m) => !/no workspace service/.test(m)).length, 1)
  rmSync(dir, { recursive: true, force: true })
})

test('a relative assetRoot is a configuration error, not a silent rebase', () => {
  const { ctx } = fakeCtx()
  assert.throws(() => apply(ctx, { assetRoot: 'skills' }), /assetRoot/)
})
