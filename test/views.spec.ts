import { expect, test } from 'vitest'
import { readFileSync } from 'node:fs'
import { ladeFixture } from './hilfen'

// Die Views kommen aus test/fixtures/views, nicht aus views/views.c4 des Repos.
test('Schnittstellen-View zeigt alle Konsumenten', async () => {
  const model = await ladeFixture(() => {}, { mitViews: true })
  const schnittstelle = [...model.view('if-0001').nodes()].map(n => n.id).sort()
  expect(schnittstelle).toEqual([
    'drmuellers-cloud.forschung-beratung.adressvalidierung',
    'drmuellers-cloud.forschung-beratung.kundenverwaltung',
    'drmuellers-cloud.qualitaetsmanagement.auftragsverwaltung',
  ])
})

test('Klick auf einen Funktionsbereich navigiert zur Detailansicht mit dessen Systemen', () => {
  const views = readFileSync('views/views.c4', 'utf8')
  const navigation = [
    ['qualitaetsmanagement', 'subdomain-qualitaetsmanagement'],
    ['forschung-beratung', 'subdomain-forschung-beratung'],
    ['betriebsservices', 'subdomain-betriebsservices'],
    ['nachhaltigkeit-mitglieder', 'subdomain-nachhaltigkeit-mitglieder'],
    ['tierproduktion-logistik', 'subdomain-tierproduktion-logistik'],
    ['standards-zertifizierung', 'subdomain-standards-zertifizierung'],
    ['it-datenintegration', 'subdomain-it-datenintegration'],
    ['zentrale-systeme', 'subdomain-zentrale-systeme'],
  ]

  for (const [area, view] of navigation) {
    expect(views).toContain(`include drmuellers-cloud.${area} with { navigateTo ${view} }`)
  }
})
