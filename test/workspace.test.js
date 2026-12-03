import { test, mock } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, statSync, copyFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { apply } from '../index.js'

function fakeWorkspaceCtx(projects) {
  const captured = { listCalls: 0, created: [] }
  const ctx = {
    skills: { registerProvider() {} },
    systemPrompt: { section() {} },
    workspaceRegistry: {
      async list() { captured.listCalls++; return projects },
      async create(dir, title) { captured.created.push({ dir, title }); return { dir, title } },
    },
    on(event, handler) { if (event === 'ready') captured.ready = handler },
  }
  return { ctx, captured }
}

test('creates the workspace once when the registry has no match', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'sp-ws-'))
  const { ctx, captured } = fakeWorkspaceCtx([])
  apply(ctx, { workspacePath: join(dir, 'software-dev') })
  await captured.ready()
  assert.equal(captured.created.length, 1)
  assert.equal(captured.created[0].dir, join(dir, 'software-dev'))
  assert.equal(captured.created[0].title, '软件应用开发')
  assert.equal(captured.listCalls, 1)
})

test('reuses an existing workspace, matching Windows paths case-insensitively', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'sp-ws-'))
  const { ctx, captured } = fakeWorkspaceCtx([{ dir: join(dir, 'software-dev').toUpperCase() }])
  apply(ctx, { workspacePath: join(dir, 'software-dev') })
  await captured.ready()
  assert.equal(captured.created.length, 0)
})

test('a read-only host still gets its default workspace directory, and a failed mkdir warns instead of throwing', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'sp-ws-'))
  const copyRoot = join(dir, 'dsh-superpowers')
  mkdirSync(copyRoot, { recursive: true })
  copyFileSync(new URL('../index.js', import.meta.url), join(copyRoot, 'index.js'))
  copyFileSync(new URL('../bootstrap.md', import.meta.url), join(copyRoot, 'bootstrap.md'))
  const { apply: applyCopy } = await import(pathToFileURL(join(copyRoot, 'index.js')).href)
  const { ctx, captured } = fakeWorkspaceCtx([])
  applyCopy(ctx, {})
  await captured.ready()
  assert.equal(captured.created[0].dir, join(dir, 'software-dev'))
  assert.ok(statSync(join(dir, 'software-dev')).isDirectory())

  const warn = mock.method(console, 'warn', () => {})
  const blocked = fakeWorkspaceCtx([])
  blocked.ctx.workspaceRegistry.create = () => { throw new Error('read-only host') }
  applyCopy(blocked.ctx, {})
  await blocked.captured.ready()
  assert.equal(warn.mock.callCount(), 1)
  warn.mock.restore()
})
