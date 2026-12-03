import { test, mock } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, statSync, copyFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { apply } from '../index.js'

const tick = () => new Promise((resolve) => setTimeout(resolve, 40))

function fakeWorkspaceCtx(projects) {
  const captured = { listCalls: 0, created: [], ready: null, agentCreated: null }
  const ctx = {
    skills: { registerProvider() {} },
    systemPrompt: { section() {} },
    workspaceRegistry: {
      async list() { captured.listCalls++; return projects },
      async create(dir, title) { captured.created.push({ dir, title }); return { dir, title } },
    },
    on(event, handler) {
      if (event === 'ready') captured.ready = handler
      if (event === 'agent/created') captured.agentCreated = handler
    },
  }
  return { ctx, captured }
}

test('creates the workspace from apply, without waiting for a ready event', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'sp-ws-'))
  const { ctx, captured } = fakeWorkspaceCtx([])
  apply(ctx, { workspacePath: join(dir, 'software-dev') })
  await tick()
  assert.equal(captured.created.length, 1)
  assert.equal(captured.created[0].dir, join(dir, 'software-dev'))
  assert.equal(captured.created[0].title, '软件应用开发')
})

test('creates it only once when apply, ready, and a new session all fire', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'sp-ws-'))
  const { ctx, captured } = fakeWorkspaceCtx([])
  apply(ctx, { workspacePath: join(dir, 'software-dev') })
  await captured.ready()
  captured.agentCreated()
  await tick()
  assert.equal(captured.created.length, 1)
})

test('reuses an existing workspace, matching Windows paths case-insensitively', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'sp-ws-'))
  const { ctx, captured } = fakeWorkspaceCtx([{ dir: join(dir, 'software-dev').toUpperCase() }])
  apply(ctx, { workspacePath: join(dir, 'software-dev') })
  await tick()
  assert.equal(captured.created.length, 0)
})

test('a read-only host still gets its default workspace directory, and a failed create warns instead of throwing', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'sp-ws-'))
  const copyRoot = join(dir, 'dsh-superpowers')
  mkdirSync(copyRoot, { recursive: true })
  copyFileSync(new URL('../index.js', import.meta.url), join(copyRoot, 'index.js'))
  copyFileSync(new URL('../bootstrap.md', import.meta.url), join(copyRoot, 'bootstrap.md'))
  const { apply: applyCopy } = await import(pathToFileURL(join(copyRoot, 'index.js')).href)
  const { ctx, captured } = fakeWorkspaceCtx([])
  applyCopy(ctx, {})
  await tick()
  assert.equal(captured.created[0].dir, join(dir, 'software-dev'))
  assert.ok(statSync(join(dir, 'software-dev')).isDirectory())

  const warn = mock.method(console, 'warn', () => {})
  const blocked = fakeWorkspaceCtx([])
  blocked.ctx.workspaceRegistry.create = () => { throw new Error('read-only host') }
  applyCopy(blocked.ctx, { workspacePath: join(dir, 'blocked-dev') })
  await tick()
  assert.equal(warn.mock.callCount(), 1)
  warn.mock.restore()
})
