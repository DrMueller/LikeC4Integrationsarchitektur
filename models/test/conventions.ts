/** Shared model constants and validation rules. */
export const EXTERNAL_SYSTEM_KIND = 'externalSystem'

export const SYSTEM_KINDS = [
  'businessSystem',
  'integrationSystem',
  'platformSystem',
  'supportingSystem',
  EXTERNAL_SYSTEM_KIND,
] as const

/** Placeholder kind for internal systems; requires system type metadata with the OPEN prefix. */
export const PLACEHOLDER_KIND = 'unbekanntesSystem'

export const SYSTEM_TYPE_KEY = 'systemtyp'

/** Metadata key used when a system's source does not identify its subdomain. */
export const SUBDOMAIN_ASSIGNMENT_KEY = 'subdomain_zuordnung'
export const CENTRAL_SYSTEMS_ID = 'zentrale-systeme'

export const LANDSCAPE_ID = 'drmuellers-cloud'
export const LANDSCAPE_KIND = 'landscape'
export const SUBDOMAIN_KIND = 'subdomain'

/** Fixed set of subdomains, each directly under the landscape and matched by ID and title. */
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

/** Interface technology must be a single token; hyphens are allowed. */
export const TECHNOLOGY_PATTERN = /^[^\s,;/]+$/

/** Disallowed documentation links; API specification links remain allowed. */
export const FORBIDDEN_LINK_PATTERN = /confluence|atlassian|\/wiki\/|draw\.?io/i

type LinkLike = { url: string, title?: string | null }

/** Tag used to display and filter external systems. */
export const EXTERNAL_TAG = 'extern'

/** Metadata values beginning with this prefix are considered open, except interface_id. */
export const OPEN_PREFIX = 'OFFEN'

/** Contract identifier format: IF- followed by exactly four digits. */
export const INTERFACE_ID_PATTERN = /^IF-\d{4}$/

export const DATABASE_ACCESS_KIND = 'DBZugriff'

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

/** Finds the nearest system in the ancestor chain, including the element itself. */
export function owningSystem(element: ElementLike | AncestorLike & { ancestors: ElementLike['ancestors'] }) {
  if (isSystemKind(element.kind)) {
    return { id: element.id, kind: element.kind, title: element.title, external: element.kind === EXTERNAL_SYSTEM_KIND }
  }
  for (const ancestor of element.ancestors()) {
    if (isSystemKind(ancestor.kind)) {
      return { id: ancestor.id, kind: ancestor.kind, title: ancestor.title, external: ancestor.kind === EXTERNAL_SYSTEM_KIND }
    }
  }
  return null
}

export function metadataString(
  element: { getMetadata: (key: string) => unknown },
  key: string,
): string | undefined {
  const value = element.getMetadata(key)
  return typeof value === 'string' && value.length > 0 ? value : undefined
}

function localId(id: string): string {
  return id.slice(id.lastIndexOf('.') + 1)
}

/** Checks model conventions for systems, subdomains, interface contracts, and links. */
export function validateModel(model: ModelLike): string[] {
  const violations: string[] = []

  const elements = [...model.elements()]
  const landscapes = elements.filter(element => element.kind === LANDSCAPE_KIND)
  if (landscapes.length !== 1 || landscapes[0]?.id !== LANDSCAPE_ID || landscapes[0]?.title !== 'DrMuellers Cloud') {
    violations.push('DrMuellers Cloud muss das einzige Landschaftselement auf oberster Ebene sein')
  }

  const foundSubdomains = new Set<string>()
  for (const element of elements) {
    for (const link of element.links ?? []) {
      if (FORBIDDEN_LINK_PATTERN.test(`${link.url} ${link.title ?? ''}`)) {
        violations.push(`${element.id}: Link auf Confluence/DrawIO nicht erlaubt (${link.url})`)
      }
    }
    if (element.kind === SUBDOMAIN_KIND) {
      const id = localId(element.id)
      const directlyUnderLandscape = element.id === `${LANDSCAPE_ID}.${id}`
      if (directlyUnderLandscape) foundSubdomains.add(id)
      if (!Object.hasOwn(SUBDOMAINS, id)) {
        violations.push(`${element.id}: Subdomain nicht in der festen Liste (${Object.keys(SUBDOMAINS).join(', ')})`)
      }
      else if (element.title !== SUBDOMAINS[id]) {
        violations.push(`${element.id}: Titel der Subdomain «${element.title}» weicht von der festen Liste ab («${SUBDOMAINS[id]}»)`)
      }
      if (!directlyUnderLandscape) {
        violations.push(`${element.id}: Subdomain muss direkt unter DrMuellers Cloud liegen`)
      }
    }
  }
  for (const id of Object.keys(SUBDOMAINS)) {
    if (!foundSubdomains.has(id)) {
      violations.push(`${id}: Subdomain aus der festen Liste fehlt im Modell`)
    }
  }

  for (const element of elements) {
    const external = element.kind === EXTERNAL_SYSTEM_KIND
    const externalTag = element.tags.includes(EXTERNAL_TAG)

    if (external !== externalTag) {
      violations.push(`${element.id}: Tag #${EXTERNAL_TAG} nur an Systemen vom Typ ${EXTERNAL_SYSTEM_KIND} und dort erforderlich`)
    }

    if (isSystemKind(element.kind)) {
      if (element.kind === PLACEHOLDER_KIND) {
      const systemType = metadataString(element, SYSTEM_TYPE_KEY)
      if (!systemType || !systemType.startsWith(OPEN_PREFIX)) {
          violations.push(`${element.id}: kind ${PLACEHOLDER_KIND} erfordert metadata ${SYSTEM_TYPE_KEY} mit Präfix ${OPEN_PREFIX}`)
        }
      }
      const [parent] = element.ancestors()
      const assignment = element.getMetadata(SUBDOMAIN_ASSIGNMENT_KEY)
      if (assignment !== undefined) {
        if (typeof assignment !== 'string' || !assignment.startsWith(OPEN_PREFIX)) {
          violations.push(`${element.id}: metadata ${SUBDOMAIN_ASSIGNMENT_KEY} darf nur den Wert mit Präfix ${OPEN_PREFIX} haben`)
        }
        if (parent?.id !== `${LANDSCAPE_ID}.${CENTRAL_SYSTEMS_ID}`) {
          violations.push(`${element.id}: metadata ${SUBDOMAIN_ASSIGNMENT_KEY} nur für Systeme unter ${CENTRAL_SYSTEMS_ID} (unklare Zuordnung)`)
        }
      }
      if (external) {
        if (parent) {
          violations.push(`${element.id}: externes System muss ausserhalb von DrMuellers Cloud auf oberster Ebene liegen`)
        }
      }
      else {
        if (!metadataString(element, 'product_owner')) {
          violations.push(`${element.id}: product_owner fehlt`)
        }
        if (parent?.kind !== SUBDOMAIN_KIND || parent.id !== `${LANDSCAPE_ID}.${localId(parent.id)}`) {
          violations.push(`${element.id}: nicht-externes System liegt in keiner Subdomain (extern? dann Typ ${EXTERNAL_SYSTEM_KIND})`)
        }
      }
    }
  }

  type Contract = { providerId: string, title: string, technology: string }
  const contracts = new Map<string, Contract>()
  const consumerKeys = new Map<string, string>()

  for (const relationship of model.relationships()) {
    const sourceSystem = owningSystem(relationship.source)
    const targetSystem = owningSystem(relationship.target)
    const databaseAccess = relationship.kind === DATABASE_ACCESS_KIND
    const crossesSystemBoundary = Boolean(sourceSystem && targetSystem && sourceSystem.id !== targetSystem.id)
    const label = `${relationship.source.id} -> ${relationship.target.id} (${relationship.title || 'ohne Titel'})`
    for (const link of relationship.links ?? []) {
      if (FORBIDDEN_LINK_PATTERN.test(`${link.url} ${link.title ?? ''}`)) {
        violations.push(`${label}: Link auf Confluence/DrawIO nicht erlaubt (${link.url})`)
      }
    }
    if (!databaseAccess && sourceSystem && relationship.target.kind === 'datastore' && (!targetSystem || crossesSystemBoundary)) {
      violations.push(`${label}: Datenbankzugriff muss den Beziehungstyp DBZugriff verwenden`)
      continue
    }
    if (databaseAccess && (!sourceSystem || relationship.target.kind !== 'datastore')) {
      violations.push(`${label}: DBZugriff erwartet ein aufrufendes System und einen Datenspeicher als Ziel`)
      continue
    }
    if (!databaseAccess && !crossesSystemBoundary) continue

    const id = relationship.getMetadata('interface_id')
    if (typeof id !== 'string' || id.length === 0) {
      violations.push(`${label}: Schnittstellenvertrag, aber interface_id fehlt oder ist kein einzelner String`)
      continue
    }
    if (!INTERFACE_ID_PATTERN.test(id)) {
      violations.push(`${label}: interface_id «${id}» entspricht nicht dem Format IF-0001 (IF- plus genau vier Ziffern)`)
    }

    if (typeof relationship.technology !== 'string' || relationship.technology.length === 0) {
      violations.push(`${label}: technology fehlt (genau ein Wort, z.B. REST; unbekannt: OFFEN)`)
    }
    else if (!TECHNOLOGY_PATTERN.test(relationship.technology)) {
      violations.push(`${label}: technology «${relationship.technology}» ist nicht genau ein Wort (keine Leerzeichen, Aufzählungen oder Schrägstriche)`)
    }

    const consumerKey = `${id}::${sourceSystem!.id}`
    if (consumerKeys.has(consumerKey)) {
      violations.push(`interface_id ${id}: Konsument ${sourceSystem!.id} ist mehrfach erfasst (${consumerKeys.get(consumerKey)} und ${label})`)
    }
    else {
      consumerKeys.set(consumerKey, label)
    }

    const current: Contract = {
      providerId: databaseAccess ? relationship.target.id : targetSystem!.id,
      title: relationship.title ?? '',
      technology: relationship.technology ?? '',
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

export type OpenItem = { location: string, field: string, value: string }

/** Returns placeholders and metadata, titles, or technologies marked with the OFFEN prefix. */
export function getOpenItems(model: ModelLike): OpenItem[] {
  const items: OpenItem[] = []
  const checkMetadata = (location: string, metadata: Record<string, unknown> | undefined) => {
    for (const [field, value] of Object.entries(metadata ?? {})) {
      if (field === 'interface_id') continue
      const values = Array.isArray(value) ? value : [value]
      for (const item of values) {
        if (typeof item === 'string' && item.startsWith(OPEN_PREFIX)) {
          items.push({ location, field, value: item })
        }
      }
    }
  }
  for (const el of model.elements()) {
    if (el.kind === PLACEHOLDER_KIND) {
      items.push({ location: el.id, field: 'kind', value: PLACEHOLDER_KIND })
    }
    checkMetadata(el.id, el.metadata)
  }
  for (const r of model.relationships()) {
    const location = `${r.source.id} -> ${r.target.id} (${r.title || 'ohne Titel'})`
    checkMetadata(location, r.metadata)
    if (r.title.startsWith(OPEN_PREFIX)) {
      items.push({ location, field: 'title', value: r.title })
    }
    if (typeof r.technology === 'string' && r.technology.startsWith(OPEN_PREFIX)) {
      items.push({ location, field: 'technology', value: r.technology })
    }
  }
  return items
}


export type OpenShareSubdomainRow = {
  subdomain: string
  openItems: number
  systems: number
  systemsWithOpenItems: number
  share: string
}

export type OpenShareFieldRow = {
  field: string
  count: number
  denominator: string
  share: string
}

export type OpenShare = {
  subdomains: OpenShareSubdomainRow[]
  fields: OpenShareFieldRow[]
}

function formatShare(numerator: number, denominator: number): string {
  if (denominator === 0) return '—'
  return `${numerator}/${denominator} (${Math.round((100 * numerator) / denominator)}%)`
}

function subdomainGroup(element: ElementLike): string {
  if (element.kind === SUBDOMAIN_KIND) return localId(element.id)
  for (const ancestor of element.ancestors()) {
    if (ancestor.kind === SUBDOMAIN_KIND) return localId(ancestor.id)
  }
  return '(extern)'
}

/** Groups an open-item location by the subdomain of its element or source system. */
export function groupByLocation(location: string): string {
  const [landscape, subdomain] = (location.split(' -> ')[0] ?? '').split('.')
  if (landscape === LANDSCAPE_ID && subdomain && Object.hasOwn(SUBDOMAINS, subdomain)) return subdomain
  return '(extern)'
}

/** Calculates the share of open items by subdomain and field. */
export function getOpenShare(model: ModelLike): OpenShare {
  const openItems = getOpenItems(model)
  const systems = [...model.elements()].filter(element => isSystemKind(element.kind))
  const internalSystems = systems.filter(system => system.kind !== EXTERNAL_SYSTEM_KIND)
  const interfaces = [...model.relationships()].filter((relationship) => {
    if (relationship.kind === DATABASE_ACCESS_KIND) return true
    const sourceSystem = owningSystem(relationship.source)
    const targetSystem = owningSystem(relationship.target)
    return Boolean(sourceSystem && targetSystem && sourceSystem.id !== targetSystem.id)
  })

  const groups = [...Object.keys(SUBDOMAINS), '(extern)']
  const systemsByGroup = new Map<string, string[]>()
  for (const group of groups) systemsByGroup.set(group, [])
  for (const system of systems) {
    const group = subdomainGroup(system)
    if (!systemsByGroup.has(group)) systemsByGroup.set(group, [])
    systemsByGroup.get(group)!.push(system.id)
  }

  const openItemsByGroup = new Map<string, number>()
  const systemsWithOpenItems = new Map<string, Set<string>>()
  for (const group of systemsByGroup.keys()) {
    openItemsByGroup.set(group, 0)
    systemsWithOpenItems.set(group, new Set())
  }
  const systemIds = new Set(systems.map(system => system.id))
  for (const item of openItems) {
    const group = groupByLocation(item.location)
    openItemsByGroup.set(group, (openItemsByGroup.get(group) ?? 0) + 1)
    if (!systemsWithOpenItems.has(group)) systemsWithOpenItems.set(group, new Set())
    if (systemIds.has(item.location)) systemsWithOpenItems.get(group)!.add(item.location)
  }

  const subdomains: OpenShareSubdomainRow[] = [...systemsByGroup.keys()].map((subdomain) => {
    const systemCount = systemsByGroup.get(subdomain)?.length ?? 0
    const openItemCount = openItemsByGroup.get(subdomain) ?? 0
    const systemsWithOpenCount = systemsWithOpenItems.get(subdomain)?.size ?? 0
    return {
      subdomain,
      openItems: openItemCount,
      systems: systemCount,
      systemsWithOpenItems: systemsWithOpenCount,
      share: formatShare(systemsWithOpenCount, systemCount),
    }
  })

  const countOpenItems = (field: string) => openItems.filter(item => item.field === field).length
  const fields: OpenShareFieldRow[] = [
    { field: 'product_owner', count: countOpenItems('product_owner'), denominator: `${internalSystems.length} nicht-externe Systeme`, share: formatShare(countOpenItems('product_owner'), internalSystems.length) },
    { field: 'systemtyp', count: countOpenItems('systemtyp'), denominator: `${systems.length} Systeme`, share: formatShare(countOpenItems('systemtyp'), systems.length) },
    { field: 'kind (unbekanntesSystem)', count: countOpenItems('kind'), denominator: `${systems.length} Systeme`, share: formatShare(countOpenItems('kind'), systems.length) },
    { field: 'subdomain_zuordnung', count: countOpenItems('subdomain_zuordnung'), denominator: `${internalSystems.length} nicht-externe Systeme`, share: formatShare(countOpenItems('subdomain_zuordnung'), internalSystems.length) },
    { field: 'technology', count: countOpenItems('technology'), denominator: `${interfaces.length} Schnittstellenbeziehungen`, share: formatShare(countOpenItems('technology'), interfaces.length) },
    { field: 'title', count: countOpenItems('title'), denominator: `${interfaces.length} Schnittstellenbeziehungen`, share: formatShare(countOpenItems('title'), interfaces.length) },
  ]

  return { subdomains, fields }
}

export function formatOpenShare(report: OpenShare): string {
  const lines: string[] = [
    'Auswertung (OFFEN-Anteil):',
    '',
    '| Subdomain | Offene Angaben | Systeme | Systeme mit OFFEN | Anteil |',
    '|---|---:|---:|---:|---|',
  ]
  for (const row of report.subdomains) {
    lines.push(`| ${row.subdomain} | ${row.openItems} | ${row.systems} | ${row.systemsWithOpenItems} | ${row.share} |`)
  }
  lines.push('')
  lines.push('| Feld | Anzahl OFFEN | Bezug | Anteil |')
  lines.push('|---|---:|---|---|')
  for (const row of report.fields) {
    lines.push(`| ${row.field} | ${row.count} | ${row.denominator} | ${row.share} |`)
  }
  return lines.join('\n')
}
