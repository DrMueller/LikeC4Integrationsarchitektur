import { expect, test } from 'vitest'
import { readFileSync } from 'node:fs'
import { loadFixture } from './helpers'

// Views are loaded from test/fixtures/views rather than views/views.c4.
test('Interface view includes every consumer', async () => {
  const model = await loadFixture(() => {}, { withViews: true })
  const interfaceNodes = [...model.view('if-0001').nodes()].map(node => node.id).sort()
  expect(interfaceNodes).toEqual([
    'drmuellers-cloud.forschung-beratung.adressvalidierung',
    'drmuellers-cloud.forschung-beratung.kundenverwaltung',
    'drmuellers-cloud.qualitaetsmanagement.auftragsverwaltung',
  ])
})

test('Selecting a functional area navigates to its detail view with its systems', () => {
  const views = readFileSync('views/views.c4', 'utf8')
  const navigationCases = [
    ['qualitaetsmanagement', 'subdomain-qualitaetsmanagement'],
    ['forschung-beratung', 'subdomain-forschung-beratung'],
    ['betriebsservices', 'subdomain-betriebsservices'],
    ['nachhaltigkeit-mitglieder', 'subdomain-nachhaltigkeit-mitglieder'],
    ['tierproduktion-logistik', 'subdomain-tierproduktion-logistik'],
    ['standards-zertifizierung', 'subdomain-standards-zertifizierung'],
    ['it-datenintegration', 'subdomain-it-datenintegration'],
    ['zentrale-systeme', 'subdomain-zentrale-systeme'],
  ]

  for (const [area, view] of navigationCases) {
    expect(views).toContain(`include drmuellers-cloud.${area} with { navigateTo ${view} }`)
  }
})
