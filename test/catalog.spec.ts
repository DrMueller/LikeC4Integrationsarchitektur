import { expect, test } from 'vitest'
import { katalogAlsMarkdown } from '../scripts/katalog'
import { loadFixture } from './helpers'

test('Catalog lists each contract ID with its consumers and marks external systems', async () => {
  const model = await loadFixture()
  const { markdown, rows } = katalogAlsMarkdown(model)
  const ids = rows.map(row => row.id)
  expect(ids.filter(id => id === 'IF-0001')).toHaveLength(2)
  expect(ids).toContain('IF-0002')
  expect(ids).toContain('IF-0003')
  expect(markdown).toMatch(/\| ID \| Art \|/)
  expect(markdown).toContain('Profildaten abfragen')
  expect(markdown).toContain('(extern)')
})
