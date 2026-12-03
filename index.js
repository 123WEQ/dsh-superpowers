import { readFile, readdir } from 'node:fs/promises'
import { mkdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, isAbsolute, join, normalize, resolve, sep } from 'node:path'

const PLUGIN_ROOT = dirname(fileURLToPath(import.meta.url))
const DEFAULT_SKILLS_DIR = join(PLUGIN_ROOT, 'skills')
const BOOTSTRAP_FILE = join(PLUGIN_ROOT, 'bootstrap.md')
const BOOTSTRAP_SECTION_ORDER = 9000
const DEFAULT_WORKSPACE_DIR = join(dirname(PLUGIN_ROOT), 'software-dev')
const DEFAULT_WORKSPACE_TITLE = '软件应用开发'

/**
 * Cordis services this plugin cannot work without. The workspace service is
 * deliberately absent: it only exists in web layers, and a headless profile must
 * still get the skills and the discipline bootstrap.
 */
export const inject = ['skills', 'systemPrompt']

/** Rank of a skill root bundled with an installed plugin. */
const BUNDLED_SKILL_RANK = 600

const PROVIDER_NAME = 'superpowers'

/** Windows compares paths case-insensitively; POSIX hosts do not. */
const CASELESS_PATHS = process.platform === 'win32'

/**
 * Parse a SKILL.md into frontmatter fields and a body without the fence.
 * Returns `{ ok: false, reason }` for anything the catalog cannot publish.
 */
function parseFrontmatter(text) {
  const normalized = String(text).replace(/^\uFEFF/, '')
  if (!normalized.startsWith('---')) return { ok: false, reason: 'missing frontmatter' }
  const end = normalized.indexOf('\n---', 3)
  if (end === -1) return { ok: false, reason: 'unterminated frontmatter' }
  const block = normalized.slice(3, end)
  const fields = {}
  for (const line of block.split(/\r?\n/)) {
    const match = /^([A-Za-z_][\w-]*)\s*:\s*(.*)$/.exec(line)
    if (!match) continue
    let value = match[2].trim()
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1)
    }
    fields[match[1]] = value
  }
  if (!fields.name || !fields.description) return { ok: false, reason: 'name and description are required' }
  const body = normalized.slice(end + 4).replace(/^\s*\n/, '')
  return { ok: true, name: fields.name, description: fields.description, body }
}

function summarize(parsed, dir, locator) {
  return {
    name: parsed.name,
    description: parsed.description,
    invocation: { modelInvocable: true, userInvocable: true },
    provider: PROVIDER_NAME,
    source: 'bundled',
    rank: BUNDLED_SKILL_RANK,
    resourceBase: { kind: 'directory', path: dir.split(sep).join('/') },
    locator,
  }
}

function createSkillProvider({ assetRoot, logger }) {
  return {
    name: PROVIDER_NAME,
    async list() {
      let entries
      try {
        entries = await readdir(assetRoot, { withFileTypes: true })
      } catch (error) {
        logger?.warn?.(`[superpowers] cannot read bundled skills at ${assetRoot}: ${error.message}`)
        return { candidates: [], complete: false }
      }
      const candidates = []
      let complete = true
      for (const entry of entries) {
        if (!entry.isDirectory()) continue
        const dir = join(assetRoot, entry.name)
        const locator = join(dir, 'SKILL.md')
        let text
        try {
          text = await readFile(locator, 'utf8')
        } catch (error) {
          // Transient: the file may come back, so the registry must retry.
          complete = false
          logger?.warn?.(`[superpowers] skipping ${entry.name}: ${error.message}`)
          continue
        }
        const parsed = parseFrontmatter(text)
        if (!parsed.ok) {
          // Persistent: a broken frontmatter block will not fix itself, so omit the
          // skill but publish a complete observation and let the registry cache it.
          logger?.warn?.(`[superpowers] skipping ${entry.name}: ${parsed.reason}`)
          continue
        }
        candidates.push(summarize(parsed, dir, locator))
      }
      candidates.sort((a, b) => a.name.localeCompare(b.name))
      return { candidates, complete }
    },
    async get(candidate) {
      const parsed = parseFrontmatter(await readFile(candidate.locator, 'utf8'))
      if (!parsed.ok) throw new Error(`[superpowers] cannot load ${candidate.name}: ${parsed.reason}`)
      const { rank: _rank, locator: _locator, ...summary } = candidate
      return { ...summary, content: parsed.body }
    },
  }
}

function samePath(a, b) {
  const left = normalize(String(a))
  const right = normalize(String(b))
  return CASELESS_PATHS ? left.toLowerCase() === right.toLowerCase() : left === right
}

/**
 * Give the methodology a home in the left workspace list: one project directory
 * where sessions using these skills run. Never throws — a workspace that cannot
 * be created must not break sessions.
 */
async function ensureWorkspace(ctx, registry, config) {
  const workspacePath = config.workspacePath ? resolve(config.workspacePath) : DEFAULT_WORKSPACE_DIR
  const title = config.workspaceTitle ?? DEFAULT_WORKSPACE_TITLE
  try {
    mkdirSync(workspacePath, { recursive: true })
    const projects = await registry.list()
    if (projects.some((project) => samePath(project.path ?? project.dir, workspacePath))) return true
    await registry.create(workspacePath, title)
    return true
  } catch (error) {
    ctx.logger?.warn?.(`[superpowers] workspace "${title}" unavailable at ${workspacePath}: ${error.message}`)
    return false
  }
}

const workspaceRuns = new WeakMap()

/**
 * Run the workspace check once per context. A missing registry is reported once and
 * skipped; a failed attempt stays retryable so a registry still opening its storage
 * gets another chance on the next lifecycle event; a success never repeats.
 */
function scheduleWorkspace(ctx, config) {
  const state = workspaceRuns.get(ctx) ?? { done: false, running: null, warnedMissing: false }
  workspaceRuns.set(ctx, state)
  if (state.done) return Promise.resolve()
  const registry = typeof ctx.get === 'function' ? ctx.get('workspaceRegistry') : undefined
  if (!registry) {
    if (!state.warnedMissing) {
      state.warnedMissing = true
      ctx.logger?.warn?.('[superpowers] no workspace service on this host; skipping the 软件应用开发 workspace (skills and bootstrap still active)')
    }
    return Promise.resolve()
  }
  if (state.running) return state.running
  state.running = ensureWorkspace(ctx, registry, config)
    .then((ok) => {
      state.running = null
      if (ok) state.done = true
    })
    .catch(() => {
      state.running = null
    })
  return state.running
}

export function apply(ctx, config = {}) {
  if (config.assetRoot !== undefined && !isAbsolute(config.assetRoot)) {
    throw new TypeError(`[superpowers] assetRoot must be an absolute directory: ${config.assetRoot}`)
  }
  const assetRoot = config.assetRoot ? resolve(config.assetRoot) : DEFAULT_SKILLS_DIR
  ctx.skills.registerProvider(() => createSkillProvider({ assetRoot, logger: ctx.logger }))

  let bootstrapText
  try {
    bootstrapText = readFileSync(BOOTSTRAP_FILE, 'utf8').trim()
  } catch (error) {
    ctx.logger?.warn?.(`[superpowers] cannot read the bootstrap at ${BOOTSTRAP_FILE}: ${error.message}`)
  }
  if (bootstrapText) {
    ctx.systemPrompt.section({
      name: 'superpowers',
      order: BOOTSTRAP_SECTION_ORDER,
      interpolate: false,
      text: bootstrapText,
    })
  }

  const ensure = () => scheduleWorkspace(ctx, config)
  ensure()
  ctx.on('ready', ensure)
  ctx.on('agent/created', ensure)
}
