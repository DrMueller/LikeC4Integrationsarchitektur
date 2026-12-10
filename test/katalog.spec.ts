import { expect, test } from 'vitest'
import { katalogAlsMarkdown } from '../scripts/katalog'
import { ladeFixture } from './hilfen'

test('der Katalog listet jede Vertrags-ID samt 1:n-Konsumenten und markiert externe Systeme', async () => {
  const model = await ladeFixture()
  const { markdown, rows } = katalogAlsMarkdown(model)
  const ids = rows.map(r => r.id)
  expect(ids.filter(id => id === 'IF-0001')).toHaveLength(2)
  expect(ids).toContain('IF-0002')
  expect(ids).toContain('IF-0003')
  expect(markdown).toMatch(/\| ID \| Art \|/)
  expect(markdown).toContain('Profildaten abfragen')
  expect(markdown).toContain('(extern)')
})
