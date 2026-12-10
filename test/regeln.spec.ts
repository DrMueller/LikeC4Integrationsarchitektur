import { readFileSync } from 'node:fs'
import { LikeC4 } from 'likec4'
import { expect, test } from 'vitest'
import { PLACEHOLDER_KIND, SUBDOMAIN_KIND, SYSTEM_KINDS, offenAuswertung, offeneAngaben, pruefeModell } from './konventionen'
import { ladeFixture } from './hilfen'

test('das echte Modell erfüllt die Konventionen', async () => {
  const model = await (await LikeC4.fromWorkspace('.')).computedModel()
  expect(pruefeModell(model)).toEqual([])
})

test('das veröffentlichte Modell verwendet den fiktiven Landschaftsnamen und die freigegebenen Funktionsbereiche', async () => {
  const model = await (await LikeC4.fromWorkspace('.')).computedModel()
  const elemente = [...model.elements()]
  const landschaft = elemente.find(el => el.kind === 'landscape')
  const bereiche = elemente.filter(el => el.kind === 'subdomain').map(el => el.title).sort()

  expect(landschaft).toMatchObject({ id: 'drmuellers-cloud', title: 'DrMuellers Cloud' })
  expect(elemente.filter(el => el.kind === 'unbekanntesSystem')).toHaveLength(0)
  expect(bereiche).toEqual([
    'Accounts & Relations',
    'Central Systems',
    'Data Services',
    'Integration Services',
    'Operations & Workflow',
    'Policy & Review',
    'Quality & Release',
    'Service Delivery',
  ])
  expect(elemente).toHaveLength(73)
  expect([...model.relationships()]).toHaveLength(78)
})

test('alle internen Systeme haben eindeutige fiktive Personennamen als Product Owner', async () => {
  const model = await (await LikeC4.fromWorkspace('.')).computedModel()
  const interneSysteme = [...model.elements()].filter(el =>
    ['businessSystem', 'integrationSystem', 'platformSystem', 'supportingSystem'].includes(el.kind),
  )
  const owners = interneSysteme.map(el => el.getMetadata('product_owner'))

  expect(interneSysteme).toHaveLength(26)
  expect(owners.every(owner => typeof owner === 'string' && /^[A-ZÄÖÜ][a-zäöüß]+ [A-ZÄÖÜ][a-zäöüß]+$/.test(owner))).toBe(true)
  expect(new Set(owners).size).toBe(interneSysteme.length)
})

test('das veröffentlichte Modell enthält keine offenen Angaben mehr', async () => {
  const model = await (await LikeC4.fromWorkspace('.')).computedModel()

  expect(offeneAngaben(model)).toEqual([])
})

test('öffentliche Modelltexte enthalten keine landwirtschaftlichen Fachbegriffe', async () => {
  const model = await (await LikeC4.fromWorkspace('.')).computedModel()
  const elemente = [...model.elements()]
  const beziehungen = [...model.relationships()]
  const interfaceViews = readFileSync('views/schnittstellen.c4', 'utf8')
  const sichtbareTexte = [
    ...elemente.map(el => el.title),
    ...beziehungen.flatMap(r => [r.title, r.description?.text ?? '']),
    ...readFileSync('views/subdomains.c4', 'utf8').matchAll(/title '([^']+)'/g).map(match => match[1]),
    ...interfaceViews.matchAll(/title '([^']+)'/g).map(match => match[1]),
    readFileSync('README.md', 'utf8'),
    readFileSync('docs/inventar.md', 'utf8'),
  ].join('\n')
  const fachbegriffe = /\b(Tier(?:e|daten|haltung)?|Schlacht(?:daten)?|Erzeuger(?:-App|-API)?|Getreide(?:rechnung(?:en)?)?|Weide(?:plan)?|Nährstoff(?:bilanz)?|Betriebsdaten|Betriebs-ERP|Feldzertifizierung|Pflanzendienst|Faunus|Veldora|Montelis|Verdalis|Solvena|Nexaris|Orvella|Certiva|Arbor|Ledger|Callisto|Archiva|Identia|Landwirtschaft|Milch|Bauer|Saat(?:gut)?|Ernte|Futter|Vieh|Zucht|Acker|Agrar|CoreAudit|IntakeWorks|ProcessHub|Meridian|ServiceDesk|Legacy|Altsystem|Verwaltungs-ERP|Fachsystem|Fachdienst|Mitarbeitenden-App|Producer|Farm|Slaughter|Nutrient|GIS|Abrechnungs-API|Prüfprogramm|Geodaten-API|Objektregister|Kontaktverzeichnisdienst|Kontaktdienst)\b/i

  expect([...sichtbareTexte.matchAll(new RegExp(fachbegriffe, 'gi'))].map(match => match[0])).toEqual([])
  const titelabweichungen = [...interfaceViews.matchAll(/title 'Schnittstellen \/ IF-(\d{4}) ([^']+)'/g)]
    .flatMap(([, id, title]) => [...model.relationships()]
      .filter(relationship => relationship.getMetadata('interface_id') === `IF-${id}` && relationship.title !== title)
      .map(relationship => `${id}: view=${title}; model=${relationship.title}`))
  expect(titelabweichungen).toEqual([])
})

test('das Fixture-Modell erfüllt die Konventionen (1:n, Queue-Ebene, extern)', async () => {
  const model = await ladeFixture()
  expect(pruefeModell(model)).toEqual([])
})

test('Subdomain und die Systemtypen haben verschiedene Farben', () => {
  const text = readFileSync('model/specifications/elements.c4', 'utf8')
  const farbe = (kind: string) => {
    const m = text.match(new RegExp(`element ${kind} \\{[\\s\\S]*?color\\s+([\\w-]+)`))
    if (!m) throw new Error(`keine Farbe für kind ${kind} gefunden`)
    return m[1]
  }
  const kinds = [SUBDOMAIN_KIND, ...SYSTEM_KINDS, PLACEHOLDER_KIND]
  const farben = kinds.map(farbe)
  expect(new Set(farben).size).toBe(kinds.length)
  // die Subdomain-Farbe taucht bei keinem Systemtyp auf
  const sub = farbe(SUBDOMAIN_KIND)
  for (const k of [...SYSTEM_KINDS, PLACEHOLDER_KIND]) expect(farbe(k)).not.toBe(sub)
})

test('OFFEN-Anteil: leere Fixture hat Anteile «—», Fixture ohne OFFEN hat Anteil 0', async () => {
  const leer = offenAuswertung(await ladeFixture(undefined, { ohneSysteme: true }))
  expect(leer.subdomains.map(z => z.subdomain)).toEqual([
    'qualitaetsmanagement', 'forschung-beratung', 'betriebsservices', 'nachhaltigkeit-mitglieder', 'tierproduktion-logistik', 'standards-zertifizierung', 'it-datenintegration', 'zentrale-systeme', '(extern)',
  ])
  expect(leer.subdomains.every(z => z.systeme === 0 && z.offeneAngaben === 0 && z.anteil === '—')).toBe(true)
  expect(leer.felder.every(z => z.anzahl === 0 && z.anteil === '—')).toBe(true)

  const fx = offenAuswertung(await ladeFixture())
  const qualitaetsmanagement = fx.subdomains.find(z => z.subdomain === 'qualitaetsmanagement')!
  const agro = fx.subdomains.find(z => z.subdomain === 'forschung-beratung')!
  const ext = fx.subdomains.find(z => z.subdomain === '(extern)')!
  expect(qualitaetsmanagement).toMatchObject({ systeme: 2, offeneAngaben: 0, systemeMitOffen: 0, anteil: '0/2 (0%)' })
  expect(agro).toMatchObject({ systeme: 2, offeneAngaben: 0, systemeMitOffen: 0, anteil: '0/2 (0%)' })
  expect(ext).toMatchObject({ systeme: 1, offeneAngaben: 0, systemeMitOffen: 0, anteil: '0/1 (0%)' })
  expect(fx.felder.find(z => z.feld === 'product_owner')).toMatchObject({ anzahl: 0, anteil: '0/4 (0%)' })
  expect(fx.felder.find(z => z.feld === 'technology')).toMatchObject({ anzahl: 0, anteil: '0/4 (0%)' })
})
