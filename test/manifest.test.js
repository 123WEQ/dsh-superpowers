import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
const readme = readFileSync(join(root, 'README.md'), 'utf8')

test('declares the DSH version range DSH enforces before install or enable', () => {
  // DSH evaluates `engines.dsh` alone, with prereleases included, and rejects the
  // pair as `incompatible-version` when it does not match (dsh-app-boot
  // `evaluatePluginCompatibility`).
  assert.deepEqual(manifest.engines, { dsh: '>=0.2.2-rc.5 <0.3.0' })
})

test('carries the identity DSH needs to report an unmet requirement', () => {
  // evaluatePluginCompatibility throws a bare Error when a mismatching manifest
  // has an empty name or version, which hides the requirement it is reporting.
  assert.equal(typeof manifest.name, 'string')
  assert.ok(manifest.name.trim().length > 0)
  assert.match(manifest.version, /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/)
})

test('the documented compatibility range matches the manifest', () => {
  // A README that promises a wider range than the manifest is a broken promise.
  assert.ok(
    readme.includes('>=0.2.2-rc.5 <0.3.0'),
    'README must state the range from package.json engines.dsh',
  )
})
