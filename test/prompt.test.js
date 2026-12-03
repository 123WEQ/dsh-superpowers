import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { apply, inject } from '../index.js'

test('declares every Cordis service the plugin touches', () => {
  assert.deepEqual(inject, ['skills', 'systemPrompt', 'workspaceRegistry'])
})

test('registers a static bootstrap prompt section and no workspace side effects', () => {
  const sections = []
  const ctx = {
    skills: { registerProvider() {} },
    systemPrompt: { section(s) { sections.push(s) } },
    workspaceRegistry: { list() { throw new Error('must not touch workspaces before ready') } },
    on() {},
  }
  apply(ctx, {})
  assert.equal(sections.length, 1)
  assert.equal(sections[0].name, 'superpowers')
  assert.equal(sections[0].order, 9000)
  assert.equal(sections[0].interpolate, false)
  assert.match(sections[0].text, /You have superpowers/)
  assert.match(sections[0].text, /`skill` tool/)
  const shipped = readFileSync(new URL('../bootstrap.md', import.meta.url), 'utf8').trim()
  assert.equal(sections[0].text.trim(), shipped)
})
