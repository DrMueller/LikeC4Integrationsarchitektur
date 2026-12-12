import { readFileSync } from 'node:fs'
import { LikeC4 } from 'likec4'
import { expect, test } from 'vitest'
import { getOpenItems, getOpenShare, PLACEHOLDER_KIND, SUBDOMAIN_KIND, SYSTEM_KINDS, validateModel } from './conventions'
import { loadFixture } from './helpers'

test('Real model follows the conventions', async () => {
  const model = await (await LikeC4.fromWorkspace('.')).computedModel()
  expect(validateModel(model)).toEqual([])
})

test('Landscape uses the supplied brand icon', async () => {
  const model = await (await LikeC4.fromWorkspace('.')).computedModel()
  const landscape = [...model.elements()].find(element => element.id === 'drmuellers-cloud')

  expect(landscape?.icon).not.toBeNull()
  expect(landscape?.icon).toContain('M.png')
})

test('Published model uses the fictional landscape name and approved functional areas', async () => {
  const model = await (await LikeC4.fromWorkspace('.')).computedModel()
  const elements = [...model.elements()]
  const landscape = elements.find(element => element.kind === 'landscape')
  const areas = elements.filter(element => element.kind === 'subdomain').map(element => element.title).sort()

  expect(landscape).toMatchObject({ id: 'drmuellers-cloud', title: 'DrMuellers Cloud' })
  expect(elements.filter(element => element.kind === 'unbekanntesSystem')).toHaveLength(0)
  expect(areas).toEqual([
    'Accounts & Relations',
    'Central Systems',
    'Data Services',
    'Integration Services',
    'Operations & Workflow',
    'Policy & Review',
    'Quality & Release',
    'Service Delivery',
  ])
  expect(elements).toHaveLength(73)
  expect([...model.relationships()]).toHaveLength(78)
})

test('Every internal system has a unique fictional person as product owner', async () => {
  const model = await (await LikeC4.fromWorkspace('.')).computedModel()
  const internalSystems = [...model.elements()].filter(element =>
    ['businessSystem', 'integrationSystem', 'platformSystem', 'supportingSystem'].includes(element.kind),
  )
  const owners = internalSystems.map(element => element.getMetadata('product_owner'))

  expect(internalSystems).toHaveLength(26)
  expect(owners.every(owner => typeof owner === 'string' && /^[A-ZÄÖÜ][a-zäöüß]+ [A-ZÄÖÜ][a-zäöüß]+$/.test(owner))).toBe(true)
  expect(new Set(owners).size).toBe(internalSystems.length)
})

test('Published model contains no open items', async () => {
  const model = await (await LikeC4.fromWorkspace('.')).computedModel()

  expect(getOpenItems(model)).toEqual([])
})

test('Public model text contains no agricultural terminology', async () => {
  const model = await (await LikeC4.fromWorkspace('.')).computedModel()
  const elements = [...model.elements()]
  const relationships = [...model.relationships()]
  const interfaceViews = readFileSync('views/schnittstellen.c4', 'utf8')
  const visibleText = [
    ...elements.map(element => element.title),
    ...relationships.flatMap(relationship => [relationship.title, relationship.description?.text ?? '']),
    ...readFileSync('views/subdomains.c4', 'utf8').matchAll(/title '([^']+)'/g).map(match => match[1]),
    ...interfaceViews.matchAll(/title '([^']+)'/g).map(match => match[1]),
    readFileSync('README.md', 'utf8'),
    readFileSync('docs/inventar.md', 'utf8'),
  ].join('\n')
  const domainTerms = /\b(Tier(?:e|daten|haltung)?|Schlacht(?:daten)?|Erzeuger(?:-App|-API)?|Getreide(?:rechnung(?:en)?)?|Weide(?:plan)?|Nährstoff(?:bilanz)?|Betriebsdaten|Betriebs-ERP|Feldzertifizierung|Pflanzendienst|Faunus|Veldora|Montelis|Verdalis|Solvena|Nexaris|Orvella|Certiva|Arbor|Ledger|Callisto|Archiva|Identia|Landwirtschaft|Milch|Bauer|Saat(?:gut)?|Ernte|Futter|Vieh|Zucht|Acker|Agrar|CoreAudit|IntakeWorks|ProcessHub|Meridian|ServiceDesk|Legacy|Altsystem|Verwaltungs-ERP|Fachsystem|Fachdienst|Mitarbeitenden-App|Producer|Farm|Slaughter|Nutrient|GIS|Abrechnungs-API|Prüfprogramm|Geodaten-API|Objektregister|Kontaktverzeichnisdienst|Kontaktdienst)\b/i

  expect([...visibleText.matchAll(new RegExp(domainTerms, 'gi'))].map(match => match[0])).toEqual([])
  const titleMismatches = [...interfaceViews.matchAll(/title 'Schnittstellen \/ IF-(\d{4}) ([^']+)'/g)]
    .flatMap(([, id, title]) => [...model.relationships()]
      .filter(relationship => relationship.getMetadata('interface_id') === `IF-${id}` && relationship.title !== title)
      .map(relationship => `${id}: view=${title}; model=${relationship.title}`))
  expect(titleMismatches).toEqual([])
})

test('Fixture model follows the conventions (1:n, queue endpoints, external systems)', async () => {
  const model = await loadFixture()
  expect(validateModel(model)).toEqual([])
})

test('Subdomain and system kinds use distinct colors', () => {
  const text = readFileSync('model/specifications/elements.c4', 'utf8')
  const colorForKind = (kind: string) => {
    const match = text.match(new RegExp(`element ${kind} \\{[\\s\\S]*?color\\s+([\\w-]+)`))
    if (!match) throw new Error(`No color found for kind ${kind}`)
    return match[1]
  }
  const kinds = [SUBDOMAIN_KIND, ...SYSTEM_KINDS, PLACEHOLDER_KIND]
  const colors = kinds.map(colorForKind)
  expect(new Set(colors).size).toBe(kinds.length)
  // The subdomain color is not used by any system kind.
  const subdomainColor = colorForKind(SUBDOMAIN_KIND)
  for (const kind of [...SYSTEM_KINDS, PLACEHOLDER_KIND]) expect(colorForKind(kind)).not.toBe(subdomainColor)
})

test('Open share: empty fixture uses «—» and fixture without open items uses zero', async () => {
  const emptyReport = getOpenShare(await loadFixture(undefined, { withoutSystems: true }))
  expect(emptyReport.subdomains.map(row => row.subdomain)).toEqual([
    'qualitaetsmanagement', 'forschung-beratung', 'betriebsservices', 'nachhaltigkeit-mitglieder', 'tierproduktion-logistik', 'standards-zertifizierung', 'it-datenintegration', 'zentrale-systeme', '(extern)',
  ])
  expect(emptyReport.subdomains.every(row => row.systems === 0 && row.openItems === 0 && row.share === '—')).toBe(true)
  expect(emptyReport.fields.every(row => row.count === 0 && row.share === '—')).toBe(true)

  const report = getOpenShare(await loadFixture())
  const quality = report.subdomains.find(row => row.subdomain === 'qualitaetsmanagement')!
  const dataServices = report.subdomains.find(row => row.subdomain === 'forschung-beratung')!
  const external = report.subdomains.find(row => row.subdomain === '(extern)')!
  expect(quality).toMatchObject({ systems: 2, openItems: 0, systemsWithOpenItems: 0, share: '0/2 (0%)' })
  expect(dataServices).toMatchObject({ systems: 2, openItems: 0, systemsWithOpenItems: 0, share: '0/2 (0%)' })
  expect(external).toMatchObject({ systems: 1, openItems: 0, systemsWithOpenItems: 0, share: '0/1 (0%)' })
  expect(report.fields.find(row => row.field === 'product_owner')).toMatchObject({ count: 0, share: '0/4 (0%)' })
  expect(report.fields.find(row => row.field === 'technology')).toMatchObject({ count: 0, share: '0/4 (0%)' })
})
