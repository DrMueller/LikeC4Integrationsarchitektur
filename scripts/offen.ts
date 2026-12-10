/**
 * Listet alle als «offen» markierten Angaben (kind unbekanntesSystem, Metadata-Werte (ausser interface_id) sowie Titel und Technologie von Beziehungen mit Präfix OFFEN).
 * Aufruf: npm run offen            -> Liste ausgeben, Exit-Code 0
 *         npm run offen -- --strikt -> Exit-Code 1, wenn etwas offen ist (vor dem Merge)
 */
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { LikeC4 } from 'likec4'
import { formatOpenShare, getOpenItems, getOpenShare } from '../test/conventions.ts'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const model = await (await LikeC4.fromWorkspace(root)).computedModel()
const openItems = getOpenItems(model)

if (openItems.length === 0) {
  console.log('Keine offenen Angaben.')
}
else {
  console.log(`Offene Angaben (${openItems.length}):`)
  console.log('')
  console.log('| Stelle | Feld | Wert |')
  console.log('|---|---|---|')
  for (const item of openItems) {
    console.log(`| ${item.location} | ${item.field} | ${item.value} |`)
  }
}
console.log('')
console.log(formatOpenShare(getOpenShare(model)))

if (openItems.length > 0 && process.argv.includes('--strikt')) {
  process.exit(1)
}
