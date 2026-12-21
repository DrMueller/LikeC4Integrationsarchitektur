/**
 * Prototyp: Schnittstellenkatalog aus dem Modell (LikeC4 Model-API).
 * Kein Teil der LikeC4-Doku, nur ein lokales Skript.
 * Aufruf: npm run katalog  (schreibt docs/schnittstellenkatalog.md)
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { LikeC4 } from 'likec4'
import { owningSystem } from '../test/conventions.ts'

export function katalogAlsMarkdown(model) {
  const rows = []
  const name = system => (system ? `${system.title}${system.external ? ' (extern)' : ''} (\`${system.id}\`)` : '–')
  for (const r of model.relationships()) {
    const id = r.getMetadata('interface_id')
    if (typeof id !== 'string') continue
    const source = owningSystem(r.source)
    const target = owningSystem(r.target)
    rows.push({
      id,
      kind: r.kind || '–',
      title: r.title || '–',
      source: name(source) === '–' ? r.source.id : name(source),
      target: name(target) === '–' ? r.target.id : name(target),
      technology: r.technology || '–',
    })
  }
  rows.sort((a, b) => a.id.localeCompare(b.id) || a.source.localeCompare(b.source))

  const lines = [
    '# Schnittstellenkatalog',
    '',
    'Generiert aus dem LikeC4-Modell (Prototyp, kein LikeC4-Bordmittel). Nicht von Hand ändern.',
    '',
    '| ID | Art | Titel | Konsument (System) | Anbieter (System oder Datenbank) | Technologie |',
    '|---|---|---|---|---|---|',
  ]
  for (const row of rows) {
    lines.push(
      `| ${row.id} | ${row.kind} | ${row.title} | ${row.source} | ${row.target} | ${row.technology} |`,
    )
  }
  lines.push('')
  return { markdown: lines.join('\n'), rows }
}

const thisFile = fileURLToPath(import.meta.url)
if (process.argv[1] && thisFile === process.argv[1]) {
  const root = join(dirname(thisFile), '..')
  const model = await (await LikeC4.fromWorkspace(root)).computedModel()
  const { markdown, rows } = katalogAlsMarkdown(model)
  const out = join(root, 'docs/schnittstellenkatalog.md')
  mkdirSync(dirname(out), { recursive: true })
  writeFileSync(out, markdown)
  console.log(`geschrieben: ${out} (${rows.length} Zeilen)`)
}
