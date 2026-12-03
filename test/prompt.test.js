import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { apply, inject } from '../index.js'

test('declares only the services the methodology itself needs', () => {
  assert.deepEqual(inject, ['skills', 'systemPrompt'])
})

test('registers a static bootstrap section, and works on a host without the workspace service', () => {
  const sections = []
  const providers = []
  const ctx = {
    skills: { registerProvider(fn) { providers.push(fn) } },
    systemPrompt: { section(s) { sections.push(s) } },
    get() { return undefined },
    on() {},
    logger: { warn() {}, info() {} },
  }
  apply(ctx, {})
  assert.equal(providers.length, 1)
  assert.equal(sections.length, 1)
  assert.equal(sections[0].name, 'superpowers')
  assert.equal(sections[0].order, 9000)
  assert.equal(sections[0].interpolate, false)
  assert.match(sections[0].text, /You have superpowers/)
  assert.match(sections[0].text, /`skill` tool/)
})

test('the bootstrap tells subagents to stand down and survives a missing file', () => {
  const shipped = readFileSync(new URL('../bootstrap.md', import.meta.url), 'utf8').trim()
  assert.ok(shipped.startsWith('<EXTREMELY_IMPORTANT>'))
  assert.match(shipped, /<SUBAGENT-STOP>/)
  assert.match(shipped, /Dispatched subagents: ignore this bootstrap/)
})

test('the bootstrap does not deny harness features this build actually mounts', () => {
  const shipped = readFileSync(new URL('../bootstrap.md', import.meta.url), 'utf8')
  assert.ok(!/Plan mode .* do not exist here/.test(shipped))
  assert.ok(!/slash commands .* do not exist here/.test(shipped))
  assert.match(shipped, /plan mode/i)
})

test('a missing bootstrap file costs the prompt section, not the skills', async () => {
  const { mkdtempSync, mkdirSync, copyFileSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const { join } = await import('node:path')
  const { pathToFileURL } = await import('node:url')
  const dir = mkdtempSync(join(tmpdir(), 'sp-noboot-'))
  copyFileSync(new URL('../index.js', import.meta.url), join(dir, 'index.js'))
  mkdirSync(join(dir, 'skills'))
  const { apply: applyCopy } = await import(pathToFileURL(join(dir, 'index.js')).href)
  const sections = []
  const providers = []
  const warns = []
  applyCopy({
    skills: { registerProvider(fn) { providers.push(fn) } },
    systemPrompt: { section(s) { sections.push(s) } },
    get() { return undefined },
    on() {},
    logger: { warn(m) { warns.push(String(m)) }, info() {} },
  }, {})
  const bootstrapWarns = warns.filter((m) => /cannot read the bootstrap/i.test(m))
  assert.equal(providers.length, 1)
  assert.equal(sections.length, 0)
  assert.equal(bootstrapWarns.length, 1)
  assert.match(bootstrapWarns[0], /bootstrap/)
})
