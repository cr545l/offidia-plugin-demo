#!/usr/bin/env node
// Checks every plugin in plugins/<id>/ and writes
//   - catalog.json        the list offidia shows in Settings › Plugins › Browse (one entry per plugin, read from its manifest)
//   - dist/<id>.json      a one-file bundle { manifest, main, styles } for "Install › From file…" and for release assets
//
//   node tools/bundle.mjs           write catalog.json and dist/
//   node tools/bundle.mjs --check   only check: fail if a plugin is invalid or catalog.json / dist/ are out of date (for CI)
//
// No dependencies. The checks mirror what offidia enforces when it installs a plugin (docs/plugins.md in the offidia repo).
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync, statSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const CHECK = process.argv.includes('--check')
const CATALOG = {
  name: 'offidia plugin demo',
  description: 'Example plugins for offidia: blocks, a page type, a database view, a side panel, formula functions, AI, network access and a theme. Each one is short enough to read in one sitting and copy.',
}
const ORDER = ['mini-chart', 'chart-view', 'sketch-page', 'focus-timer', 'ai-summary', 'weather', 'formula-kit', 'word-count', 'paper-theme', 'hello-world']

const ID_RE = /^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/
const VER_RE = /^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/
const NET_RE = /^https:\/\/(\*\.)?[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*(:\d{1,5})?$/
const PERMS = new Set(['doc:read', 'doc:write', 'ai'])

const errors = []
const fail = (id, msg) => errors.push(`${id}: ${msg}`)
const read = (p) => (existsSync(p) ? readFileSync(p, 'utf8') : null)

const ids = readdirSync(join(ROOT, 'plugins')).filter((d) => statSync(join(ROOT, 'plugins', d)).isDirectory())
const plugins = []
for (const id of ids) {
  const dir = join(ROOT, 'plugins', id)
  let m
  try { m = JSON.parse(read(join(dir, 'manifest.json'))) } catch (e) { fail(id, 'manifest.json is missing or not JSON: ' + e.message); continue }
  if (m.id !== id) fail(id, `manifest id "${m.id}" must match the folder name`)
  if (!ID_RE.test(m.id || '')) fail(id, 'id: lower-case letters, digits and "-", 64 characters at most')
  if (!String(m.name || '').trim()) fail(id, 'name is missing')
  if (!VER_RE.test(m.version || '')) fail(id, 'version must look like 1.0.0')
  for (const p of m.permissions || []) if (!PERMS.has(p) && !(p.startsWith('net:') && NET_RE.test(p.slice(4)))) fail(id, 'unknown permission ' + JSON.stringify(p))
  const main = read(join(dir, 'main.js')), styles = read(join(dir, 'styles.css')) || ''
  if (!main || !main.trim()) fail(id, 'main.js is missing or empty')
  else if (main.length > 2e6) fail(id, 'main.js is larger than 2 MB')
  if (styles.length > 5e5) fail(id, 'styles.css is larger than 500 KB')
  if (/@import|url\s*\(\s*['"]?\s*(?!data:)/i.test(styles.replace(/\/\*[\s\S]*?\*\//g, ''))) fail(id, 'styles.css may not load anything from outside (@import, url() other than data:)')
  if (main) try { new Function(main) } catch (e) { fail(id, 'main.js does not parse: ' + e.message) }
  plugins.push({ id, m, main: main || '', styles })
}
plugins.sort((a, b) => (ORDER.indexOf(a.id) + 1 || 999) - (ORDER.indexOf(b.id) + 1 || 999) || a.id.localeCompare(b.id))

const catalog = JSON.stringify({
  ...CATALOG,
  plugins: plugins.map(({ id, m }) => ({
    id, name: m.name, version: m.version, author: m.author || '', description: m.description || '', icon: m.icon || '',
    permissions: m.permissions || [], path: `dist/${id}.json`, source: `plugins/${id}/`,
  })),
}, null, 2) + '\n'
const bundles = plugins.map(({ id, m, main, styles }) => [`dist/${id}.json`, JSON.stringify({ manifest: m, main, styles }) + '\n'])

if (errors.length) { console.error(errors.map((e) => '✗ ' + e).join('\n')); process.exit(1) }
if (CHECK) {
  const stale = [['catalog.json', catalog], ...bundles].filter(([p, text]) => read(join(ROOT, p)) !== text).map(([p]) => p)
  if (stale.length) { console.error('Out of date (run node tools/bundle.mjs): ' + stale.join(', ')); process.exit(1) }
  console.log(`✓ ${plugins.length} plugins, catalog.json and dist/ up to date`)
} else {
  writeFileSync(join(ROOT, 'catalog.json'), catalog)
  mkdirSync(join(ROOT, 'dist'), { recursive: true })
  for (const [p, text] of bundles) writeFileSync(join(ROOT, p), text)
  console.log(`✓ ${plugins.length} plugins → catalog.json, dist/*.json`)
}
