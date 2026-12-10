/**
 * Gemeinsame Konstanten und Prüfregeln für das Modell.
 * Quelle der Wahrheit für «welche kinds sind ein System» und «welche Tags gibt es».
 */
export const EXTERNAL_SYSTEM_KIND = 'externalSystem'

export const SYSTEM_KINDS = [
  'businessSystem',
  'integrationSystem',
  'platformSystem',
  'supportingSystem',
  EXTERNAL_SYSTEM_KIND,
] as const

/** Platzhalter-kind für interne Systeme. Pflicht: metadata systemtyp mit Präfix OFFEN. */
export const PLACEHOLDER_KIND = 'unbekanntesSystem'

export const SYSTEMTYP_KEY = 'systemtyp'

/**
 * Ist die Subdomain eines Systems in den Quellen unklar, steht das System unter zentrale-systeme
 * und trägt metadata subdomain_zuordnung 'OFFEN…'. `npm run offen` meldet es dann.
 * Echte «keine Zuordnung» (Quelle klar) bekommt keinen solchen Eintrag.
 */
export const SUBDOMAIN_ZUORDNUNG_KEY = 'subdomain_zuordnung'
export const SAMMELTOPF_ID = 'zentrale-systeme'

export const LANDSCAPE_ID = 'drmuellers-cloud'
export const LANDSCAPE_KIND = 'landscape'
export const SUBDOMAIN_KIND = 'subdomain'

/**
 * Feste Funktionsbereichs-Liste. Alle Bereiche liegen direkt unter DrMuellers Cloud.
 * Keine weiteren Bereiche. «Zentrale Systeme» ist der Sammeltopf für Systeme ohne klare Zuordnung.
 * Dieselbe Liste steht in model/subdomains/; die Regel prüft ID und Titel.
 */
export const SUBDOMAINS: Readonly<Record<string, string>> = {
  qualitaetsmanagement: 'Quality & Release',
  'forschung-beratung': 'Data Services',
  betriebsservices: 'Operations & Workflow',
  'nachhaltigkeit-mitglieder': 'Accounts & Relations',
  'tierproduktion-logistik': 'Service Delivery',
  'standards-zertifizierung': 'Policy & Review',
  'it-datenintegration': 'Integration Services',
  'zentrale-systeme': 'Central Systems',
}

/** technology einer Schnittstelle: genau ein Wort (z.B. SOAP, REST, Datenbank-Zugriff). Bindestrich ok, keine Leerzeichen, Kommas, Semikolons oder Schrägstriche. */
export const TECHNOLOGIE_MUSTER = /^[^\s,;/]+$/

/** Links auf Confluence oder DrawIO gehören nicht ins Modell (Entscheid 2026-12-07). Links auf API-Spezifikationen sind erlaubt. */
export const VERBOTENER_LINK_MUSTER = /confluence|atlassian|\/wiki\/|draw\.?io/i

type LinkLike = { url: string, title?: string | null }

/** Tag für die Darstellung und Filterung externer Systeme. */
export const EXTERN_TAG = 'extern'

/** Metadata-Werte (nicht interface_id), die mit diesem Präfix beginnen, gelten als «offen». */
export const OFFEN_PRAEFIX = 'OFFEN'

/** Von ChatGPT bzw. Pflegenden selbst vergebene Vertrags-ID: IF- plus genau vier Ziffern. */
export const INTERFACE_ID_MUSTER = /^IF-\d{4}$/

export const DB_ZUGRIFF_KIND = 'DBZugriff'

export function isSystemKind(kind: string): boolean {
  return (SYSTEM_KINDS as readonly string[]).includes(kind) || kind === PLACEHOLDER_KIND
}

type AncestorLike = { kind: string, id: string, title: string, tags: readonly string[] }

export type ElementLike = {
  id: string
  kind: string
  title: string
  tags: readonly string[]
  ancestors: () => Iterable<AncestorLike>
  getMetadata: (key: string) => unknown
  metadata?: Record<string, unknown>
  links?: readonly LinkLike[]
}

export type RelationshipLike = {
  id: string
  kind: string | null
  title: string
  technology?: string | null
  source: ElementLike
  target: ElementLike
  getMetadata: (key: string) => unknown
  metadata?: Record<string, unknown>
  links?: readonly LinkLike[]
}

export type ModelLike = {
  elements: () => Iterable<ElementLike>
  relationships: () => Iterable<RelationshipLike>
}

/** Nächstes System in der Elternkette, inklusive des Elements selbst. */
export function owningSystem(el: ElementLike | AncestorLike & { ancestors: ElementLike['ancestors'] }) {
  if (isSystemKind(el.kind)) {
    return { id: el.id, kind: el.kind, title: el.title, extern: el.kind === EXTERNAL_SYSTEM_KIND }
  }
  for (const a of el.ancestors()) {
    if (isSystemKind(a.kind)) {
      return { id: a.id, kind: a.kind, title: a.title, extern: a.kind === EXTERNAL_SYSTEM_KIND }
    }
  }
  return null
}

export function metadataString(
  el: { getMetadata: (key: string) => unknown },
  key: string,
): string | undefined {
  const v = el.getMetadata(key)
  return typeof v === 'string' && v.length > 0 ? v : undefined
}

function lokaleId(id: string): string {
  return id.slice(id.lastIndexOf('.') + 1)
}

/**
 * Regeln:
 * - Systeme haben einen der vier internen Typen, externalSystem oder den Platzhalter unbekanntesSystem.
 * - externalSystem steht auf oberster Ebene und trägt den Tag #extern.
 * - Nicht-externe Systeme: product_owner, liegen in einer Subdomain.
 * - Externe Systeme: product_owner ist optional.
 * - unbekanntesSystem erfordert metadata systemtyp mit Präfix OFFEN (kein Raten eines der vier Typen).
 * - Systemgrenzüberschreitende Beziehung: genau eine interface_id im Format IF-0001
 *   (^IF-\d{4}$), unabhängig von der Endpunkt-Ebene (System, Datenspeicher oder Queue).
 * - DBZugriff: Zugriff eines Systems auf einen Datenspeicher mit eigener interface_id.
 * - Vertrags-ID: jede ID gehört genau zu einer Schnittstelle (gleicher Anbieter, Titel,
 *   Technologie). Paar (interface_id, Konsument) eindeutig.
 * - technology jeder systemgrenzüberschreitenden Schnittstelle: Pflicht, genau ein Wort (TECHNOLOGIE_MUSTER).
 * - Nur die festen Subdomains (SUBDOMAINS) mit ihrem Titel, alle vorhanden, direkt unter DrMuellers Cloud.
 * - Keine Links auf Confluence oder DrawIO an Elementen oder Beziehungen.
 * - «OFFEN»-Werte sind erlaubt (nicht für interface_id), werden von offeneAngaben() gemeldet.
 */
export function pruefeModell(model: ModelLike): string[] {
  const violations: string[] = []

  const elemente = [...model.elements()]
  const landschaften = elemente.filter(el => el.kind === LANDSCAPE_KIND)
  if (landschaften.length !== 1 || landschaften[0]?.id !== LANDSCAPE_ID || landschaften[0]?.title !== 'DrMuellers Cloud') {
    violations.push('DrMuellers Cloud muss das einzige Landschaftselement auf oberster Ebene sein')
  }

  const gefundeneSubdomains = new Set<string>()
  for (const el of elemente) {
    for (const l of el.links ?? []) {
      if (VERBOTENER_LINK_MUSTER.test(`${l.url} ${l.title ?? ''}`)) {
        violations.push(`${el.id}: Link auf Confluence/DrawIO nicht erlaubt (${l.url})`)
      }
    }
    if (el.kind === SUBDOMAIN_KIND) {
      const id = lokaleId(el.id)
      const direktUnterHauptsystem = el.id === `${LANDSCAPE_ID}.${id}`
      if (direktUnterHauptsystem) gefundeneSubdomains.add(id)
      if (!Object.hasOwn(SUBDOMAINS, id)) {
        violations.push(`${el.id}: Subdomain nicht in der festen Liste (${Object.keys(SUBDOMAINS).join(', ')})`)
      }
      else if (el.title !== SUBDOMAINS[id]) {
        violations.push(`${el.id}: Titel der Subdomain «${el.title}» weicht von der festen Liste ab («${SUBDOMAINS[id]}»)`)
      }
      if (!direktUnterHauptsystem) {
        violations.push(`${el.id}: Subdomain muss direkt unter DrMuellers Cloud liegen`)
      }
    }
  }
  for (const id of Object.keys(SUBDOMAINS)) {
    if (!gefundeneSubdomains.has(id)) {
      violations.push(`${id}: Subdomain aus der festen Liste fehlt im Modell`)
    }
  }

  for (const el of elemente) {
    const extern = el.kind === EXTERNAL_SYSTEM_KIND
    const externTag = el.tags.includes(EXTERN_TAG)

    if (extern !== externTag) {
      violations.push(`${el.id}: Tag #${EXTERN_TAG} nur an Systemen vom Typ ${EXTERNAL_SYSTEM_KIND} und dort erforderlich`)
    }

    if (isSystemKind(el.kind)) {
      if (el.kind === PLACEHOLDER_KIND) {
        const typ = metadataString(el, SYSTEMTYP_KEY)
        if (!typ || !typ.startsWith(OFFEN_PRAEFIX)) {
          violations.push(`${el.id}: kind ${PLACEHOLDER_KIND} erfordert metadata ${SYSTEMTYP_KEY} mit Präfix ${OFFEN_PRAEFIX}`)
        }
      }
      const [parent] = el.ancestors()
      const zuordnung = el.getMetadata(SUBDOMAIN_ZUORDNUNG_KEY)
      if (zuordnung !== undefined) {
        if (typeof zuordnung !== 'string' || !zuordnung.startsWith(OFFEN_PRAEFIX)) {
          violations.push(`${el.id}: metadata ${SUBDOMAIN_ZUORDNUNG_KEY} darf nur den Wert mit Präfix ${OFFEN_PRAEFIX} haben`)
        }
        if (parent?.id !== `${LANDSCAPE_ID}.${SAMMELTOPF_ID}`) {
          violations.push(`${el.id}: metadata ${SUBDOMAIN_ZUORDNUNG_KEY} nur für Systeme unter ${SAMMELTOPF_ID} (unklare Zuordnung)`)
        }
      }
      if (extern) {
        if (parent) {
          violations.push(`${el.id}: externes System muss ausserhalb von DrMuellers Cloud auf oberster Ebene liegen`)
        }
      }
      else {
        if (!metadataString(el, 'product_owner')) {
          violations.push(`${el.id}: product_owner fehlt`)
        }
        if (parent?.kind !== SUBDOMAIN_KIND || parent.id !== `${LANDSCAPE_ID}.${lokaleId(parent.id)}`) {
          violations.push(`${el.id}: nicht-externes System liegt in keiner Subdomain (extern? dann Typ ${EXTERNAL_SYSTEM_KIND})`)
        }
      }
    }
  }

  type Contract = { providerId: string, title: string, technology: string }
  const contracts = new Map<string, Contract>()
  const consumerKeys = new Map<string, string>()

  for (const r of model.relationships()) {
    const srcSys = owningSystem(r.source)
    const tgtSys = owningSystem(r.target)
    const dbZugriff = r.kind === DB_ZUGRIFF_KIND
    const crosses = Boolean(srcSys && tgtSys && srcSys.id !== tgtSys.id)
    const label = `${r.source.id} -> ${r.target.id} (${r.title || 'ohne Titel'})`
    for (const l of r.links ?? []) {
      if (VERBOTENER_LINK_MUSTER.test(`${l.url} ${l.title ?? ''}`)) {
        violations.push(`${label}: Link auf Confluence/DrawIO nicht erlaubt (${l.url})`)
      }
    }
    if (!dbZugriff && srcSys && r.target.kind === 'datastore' && (!tgtSys || crosses)) {
      violations.push(`${label}: Datenbankzugriff muss den Beziehungstyp DBZugriff verwenden`)
      continue
    }
    if (dbZugriff && (!srcSys || r.target.kind !== 'datastore')) {
      violations.push(`${label}: DBZugriff erwartet ein aufrufendes System und einen Datenspeicher als Ziel`)
      continue
    }
    if (!dbZugriff && !crosses) continue

    const id = r.getMetadata('interface_id')
    if (typeof id !== 'string' || id.length === 0) {
      violations.push(`${label}: Schnittstellenvertrag, aber interface_id fehlt oder ist kein einzelner String`)
      continue
    }
    if (!INTERFACE_ID_MUSTER.test(id)) {
      violations.push(`${label}: interface_id «${id}» entspricht nicht dem Format IF-0001 (IF- plus genau vier Ziffern)`)
    }

    if (typeof r.technology !== 'string' || r.technology.length === 0) {
      violations.push(`${label}: technology fehlt (genau ein Wort, z.B. REST; unbekannt: OFFEN)`)
    }
    else if (!TECHNOLOGIE_MUSTER.test(r.technology)) {
      violations.push(`${label}: technology «${r.technology}» ist nicht genau ein Wort (keine Leerzeichen, Aufzählungen oder Schrägstriche)`)
    }

    const consumerKey = `${id}::${srcSys!.id}`
    if (consumerKeys.has(consumerKey)) {
      violations.push(`interface_id ${id}: Konsument ${srcSys!.id} ist mehrfach erfasst (${consumerKeys.get(consumerKey)} und ${label})`)
    }
    else {
      consumerKeys.set(consumerKey, label)
    }

    const current: Contract = {
      providerId: dbZugriff ? r.target.id : tgtSys!.id,
      title: r.title ?? '',
      technology: r.technology ?? '',
    }
    const seen = contracts.get(id)
    if (!seen) {
      contracts.set(id, current)
    }
    else {
      if (seen.providerId !== current.providerId) {
        violations.push(`interface_id ${id}: unterschiedlicher Anbieter (${seen.providerId} vs. ${current.providerId})`)
      }
      if (seen.title !== current.title) {
        violations.push(`interface_id ${id}: unterschiedlicher Titel («${seen.title}» vs. «${current.title}»)`)
      }
      if (seen.technology !== current.technology) {
        violations.push(`interface_id ${id}: unterschiedliche Technologie («${seen.technology}» vs. «${current.technology}»)`)
      }
    }
  }

  return violations
}

export type OffeneAngabe = { stelle: string, feld: string, wert: string }

/** Alle als «offen» markierten Angaben: kind unbekanntesSystem, Metadata-Werte sowie Titel und Technologie von Beziehungen mit Präfix OFFEN. */
export function offeneAngaben(model: ModelLike): OffeneAngabe[] {
  const out: OffeneAngabe[] = []
  const pruefeMeta = (stelle: string, meta: Record<string, unknown> | undefined) => {
    for (const [feld, wert] of Object.entries(meta ?? {})) {
      if (feld === 'interface_id') continue
      const werte = Array.isArray(wert) ? wert : [wert]
      for (const w of werte) {
        if (typeof w === 'string' && w.startsWith(OFFEN_PRAEFIX)) {
          out.push({ stelle, feld, wert: w })
        }
      }
    }
  }
  for (const el of model.elements()) {
    if (el.kind === PLACEHOLDER_KIND) {
      out.push({ stelle: el.id, feld: 'kind', wert: PLACEHOLDER_KIND })
    }
    pruefeMeta(el.id, el.metadata)
  }
  for (const r of model.relationships()) {
    const stelle = `${r.source.id} -> ${r.target.id} (${r.title || 'ohne Titel'})`
    pruefeMeta(stelle, r.metadata)
    if (r.title.startsWith(OFFEN_PRAEFIX)) {
      out.push({ stelle, feld: 'title', wert: r.title })
    }
    if (typeof r.technology === 'string' && r.technology.startsWith(OFFEN_PRAEFIX)) {
      out.push({ stelle, feld: 'technology', wert: r.technology })
    }
  }
  return out
}


export type OffenZeileSubdomain = {
  subdomain: string
  offeneAngaben: number
  systeme: number
  systemeMitOffen: number
  anteil: string
}

export type OffenZeileFeld = {
  feld: string
  anzahl: number
  bezug: string
  anteil: string
}

export type OffenAuswertung = {
  subdomains: OffenZeileSubdomain[]
  felder: OffenZeileFeld[]
}

function anteilText(n: number, d: number): string {
  if (d === 0) return '—'
  return `${n}/${d} (${Math.round((100 * n) / d)}%)`
}

function subdomainGruppe(el: ElementLike): string {
  if (el.kind === SUBDOMAIN_KIND) return lokaleId(el.id)
  for (const a of el.ancestors()) {
    if (a.kind === SUBDOMAIN_KIND) return lokaleId(a.id)
  }
  return '(extern)'
}

/** Gruppiert Meldungen nach der Subdomain des Elements oder der Aufrufquelle. */
export function gruppeDerStelle(stelle: string): string {
  const [landschaft, subdomain] = (stelle.split(' -> ')[0] ?? '').split('.')
  if (landschaft === LANDSCAPE_ID && subdomain && Object.hasOwn(SUBDOMAINS, subdomain)) return subdomain
  return '(extern)'
}

/**
 * OFFEN-Anteil je Subdomain und Feld, für `npm run offen` und den Rapport.
 * Bezugsgrössen: Systeme je Subdomain (bzw. externe Systeme); je Feld die
 * nicht-externen Systeme, alle Systeme oder die systemgrenzüberschreitenden Beziehungen.
 * Der Anteil je Subdomain ist «Systeme mit mindestens einer OFFEN-Angabe / Systeme».
 */
export function offenAuswertung(model: ModelLike): OffenAuswertung {
  const offen = offeneAngaben(model)
  const systeme = [...model.elements()].filter(el => isSystemKind(el.kind))
  const nichtExtern = systeme.filter(el => el.kind !== EXTERNAL_SYSTEM_KIND)
  const schnittstellen = [...model.relationships()].filter((r) => {
    if (r.kind === DB_ZUGRIFF_KIND) return true
    const src = owningSystem(r.source)
    const tgt = owningSystem(r.target)
    return Boolean(src && tgt && src.id !== tgt.id)
  })

  const gruppen = [...Object.keys(SUBDOMAINS), '(extern)']
  const systemeProGruppe = new Map<string, string[]>()
  for (const g of gruppen) systemeProGruppe.set(g, [])
  for (const el of systeme) {
    const g = subdomainGruppe(el)
    if (!systemeProGruppe.has(g)) systemeProGruppe.set(g, [])
    systemeProGruppe.get(g)!.push(el.id)
  }

  const offenProGruppe = new Map<string, number>()
  const systemeMitOffen = new Map<string, Set<string>>()
  for (const g of systemeProGruppe.keys()) {
    offenProGruppe.set(g, 0)
    systemeMitOffen.set(g, new Set())
  }
  const systemIds = new Set(systeme.map(el => el.id))
  for (const o of offen) {
    const g = gruppeDerStelle(o.stelle)
    offenProGruppe.set(g, (offenProGruppe.get(g) ?? 0) + 1)
    if (!systemeMitOffen.has(g)) systemeMitOffen.set(g, new Set())
    if (systemIds.has(o.stelle)) systemeMitOffen.get(g)!.add(o.stelle)
  }

  const subdomains: OffenZeileSubdomain[] = [...systemeProGruppe.keys()].map((subdomain) => {
    const anzSys = systemeProGruppe.get(subdomain)?.length ?? 0
    const anzOffen = offenProGruppe.get(subdomain) ?? 0
    const mit = systemeMitOffen.get(subdomain)?.size ?? 0
    return {
      subdomain,
      offeneAngaben: anzOffen,
      systeme: anzSys,
      systemeMitOffen: mit,
      anteil: anteilText(mit, anzSys),
    }
  })

  const zaehlung = (feld: string) => offen.filter(o => o.feld === feld).length
  const felder: OffenZeileFeld[] = [
    { feld: 'product_owner', anzahl: zaehlung('product_owner'), bezug: `${nichtExtern.length} nicht-externe Systeme`, anteil: anteilText(zaehlung('product_owner'), nichtExtern.length) },
    { feld: 'systemtyp', anzahl: zaehlung('systemtyp'), bezug: `${systeme.length} Systeme`, anteil: anteilText(zaehlung('systemtyp'), systeme.length) },
    { feld: 'kind (unbekanntesSystem)', anzahl: zaehlung('kind'), bezug: `${systeme.length} Systeme`, anteil: anteilText(zaehlung('kind'), systeme.length) },
    { feld: 'subdomain_zuordnung', anzahl: zaehlung('subdomain_zuordnung'), bezug: `${nichtExtern.length} nicht-externe Systeme`, anteil: anteilText(zaehlung('subdomain_zuordnung'), nichtExtern.length) },
    { feld: 'technology', anzahl: zaehlung('technology'), bezug: `${schnittstellen.length} Schnittstellenbeziehungen`, anteil: anteilText(zaehlung('technology'), schnittstellen.length) },
    { feld: 'title', anzahl: zaehlung('title'), bezug: `${schnittstellen.length} Schnittstellenbeziehungen`, anteil: anteilText(zaehlung('title'), schnittstellen.length) },
  ]

  return { subdomains, felder }
}

export function formatOffenAuswertung(aw: OffenAuswertung): string {
  const lines: string[] = [
    'Auswertung (OFFEN-Anteil):',
    '',
    '| Subdomain | Offene Angaben | Systeme | Systeme mit OFFEN | Anteil |',
    '|---|---:|---:|---:|---|',
  ]
  for (const z of aw.subdomains) {
    lines.push(`| ${z.subdomain} | ${z.offeneAngaben} | ${z.systeme} | ${z.systemeMitOffen} | ${z.anteil} |`)
  }
  lines.push('')
  lines.push('| Feld | Anzahl OFFEN | Bezug | Anteil |')
  lines.push('|---|---:|---|---|')
  for (const z of aw.felder) {
    lines.push(`| ${z.feld} | ${z.anzahl} | ${z.bezug} | ${z.anteil} |`)
  }
  return lines.join('\n')
}
