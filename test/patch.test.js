import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const patch = readFileSync(join(root, 'cordis.patch.yml'), 'utf8')

/** Match a whole YAML line at an exact indentation, tolerating CRLF. */
function line(pattern) {
  return new RegExp(`^${pattern}\\r?$`, 'm')
}

test('the bundle declares exactly one inserted row', () => {
  const rows = patch.match(/^- insert:/gm) ?? []
  assert.equal(rows.length, 1, 'expected a single top-level insert section')
})

test('the inserted row is a preset declaration', () => {
  assert.match(patch, line(' {4}- id: preset-dev'))
  assert.match(patch, line(" {6}name: '@deepseek-ai/dsh-agent-preset'"))
  assert.match(patch, line(' {8}id: dev'))
  assert.match(patch, line(' {8}name: 开发模式'))
  assert.match(patch, line(' {8}order: 10'))
})

test('the preset mounts superpowers as a scoped plugin', () => {
  assert.match(patch, line(' {8}plugins:'))
  assert.match(patch, line(' {10}- id: superpowers'))
  assert.match(patch, line(" {12}name: '@local/dsh-superpowers'"))
  assert.match(patch, line(" {14}workspacePath: 'E:\\\\dsh work\\\\software-dev'"))
})

test('superpowers is not also mounted at Host level', () => {
  assert.doesNotMatch(
    patch,
    line(' {4}- id: superpowers'),
    'a Host-level row would register the skills globally and defeat preset scoping',
  )
})
