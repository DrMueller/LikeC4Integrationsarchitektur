import { expect, test } from 'vitest'
import { offenAuswertung, offeneAngaben, pruefeModell } from './konventionen'
import { ladeFixture, patch, schreibe, verletzungenNach } from './hilfen'

test('#extern an einem Datenspeicher wird abgelehnt', async () => {
  const v = await verletzungenNach((root) => {
    patch(root, 'model/systems/qualitaetsmanagement.c4', "datastore auftrags-db 'Vorgangs-Datenspeicher' {", "datastore auftrags-db 'Vorgangs-Datenspeicher' {\n        #extern")
  })
  expect(v.some(m => m.includes('auftrags-db') && m.includes('#extern nur an Systemen'))).toBe(true)
})

test('#extern an einer Subdomain wird abgelehnt', async () => {
  const v = await verletzungenNach((root) => {
    patch(root, 'model/subdomains/forschung-beratung/forschung-beratung.c4', "subdomain forschung-beratung 'Data Services'", "subdomain forschung-beratung 'Data Services' {\n    #extern\n  }")
  })
  expect(v.some(m => m.includes('forschung-beratung') && m.includes('#extern nur an Systemen'))).toBe(true)
})

test('nicht-externes System ausserhalb einer Subdomain wird abgelehnt', async () => {
  const v = await verletzungenNach((root) => {
    schreibe(root, 'model/lose.c4', "model {\n  businessSystem lose 'Loses System' {\n    metadata {\n      product_owner 'x'\n    }\n  }\n}\n")
  })
  expect(v.some(m => m.includes('lose') && m.includes('keiner Subdomain'))).toBe(true)
})

test('externalSystem braucht keinen Product Owner', async () => {
  const model = await ladeFixture()
  const extern = [...model.elements()].find(e => e.id === 'postdienst')!
  expect(extern.kind).toBe('externalSystem')
  expect(extern.tags).toContain('extern')
  expect(extern.getMetadata('product_owner')).toBeUndefined()
  expect(pruefeModell(model)).toEqual([])
})

test('systemgrenzüberschreitende Beziehung ohne interface_id wird abgelehnt (zu einer Queue)', async () => {
  const v = await verletzungenNach((root) => {
    patch(root, 'model/interfaces/externals.c4', 'model {', "model {\n  drmuellers-cloud.qualitaetsmanagement.auftragsverwaltung -[async]-> drmuellers-cloud.qualitaetsmanagement.esb.kunden-events 'unerfasst' {\n    technology 'REST'\n  }")
  })
  expect(v.some(m => m.includes('kunden-events') && m.includes('interface_id fehlt'))).toBe(true)
})

test('Datenbankzugriff auf Subdomain-Ebene braucht DBZugriff und eine interface_id', async () => {
  const v = await verletzungenNach((root) => {
    schreibe(root, 'model/db-zugriff.c4', `model {
  extend drmuellers-cloud.qualitaetsmanagement {
    datastore archiv 'Archiv'
  }
  drmuellers-cloud.qualitaetsmanagement.auftragsverwaltung -[sync]-> drmuellers-cloud.qualitaetsmanagement.archiv 'Falscher Beziehungstyp'
  drmuellers-cloud.qualitaetsmanagement.auftragsverwaltung -[DBZugriff]-> drmuellers-cloud.qualitaetsmanagement.archiv 'Vertrag fehlt'
}`)
  })
  expect(v.some(m => m.includes('Falscher Beziehungstyp') && m.includes('Beziehungstyp DBZugriff'))).toBe(true)
  expect(v.some(m => m.includes('Vertrag fehlt') && m.includes('interface_id fehlt'))).toBe(true)
})

test('gleiche interface_id mit gleichem Konsumenten wird abgelehnt', async () => {
  const v = await verletzungenNach((root) => {
    patch(root, 'model/interfaces/externals.c4', 'model {', "model {\n  drmuellers-cloud.forschung-beratung.adressvalidierung -[sync]-> postdienst 'Kontaktweg prüfen (Kopie)' {\n    technology 'REST'\n    metadata {\n      interface_id 'IF-0003'\n    }\n  }")
  })
  expect(v.some(m => m.includes('IF-0003') && m.includes('Konsument') && m.includes('mehrfach'))).toBe(true)
})

test('gleiche interface_id mit abweichendem Titel wird abgelehnt', async () => {
  const v = await verletzungenNach((root) => {
    patch(root, 'model/interfaces/externals.c4', 'model {', "model {\n  drmuellers-cloud.qualitaetsmanagement.auftragsverwaltung -[sync]-> postdienst 'Anderer Titel' {\n    technology 'REST'\n    metadata {\n      interface_id 'IF-0003'\n    }\n  }")
  })
  expect(v.some(m => m.includes('IF-0003') && m.includes('unterschiedlicher Titel'))).toBe(true)
})

test('OFFEN-Werte sind erlaubt, werden aber gemeldet (nicht für interface_id)', async () => {
  const model = await ladeFixture((root) => {
    patch(root, 'model/systems/forschung-beratung.c4', "product_owner 'Role Profile Owner'\n        product_owner_deputy 'Role Profile Deputy'\n      }\n    }\n\n    supportingSystem", "product_owner 'OFFEN'\n        product_owner_deputy 'Role Profile Deputy'\n      }\n    }\n\n    supportingSystem")
    patch(root, 'model/interfaces/externals.c4', "technology 'REST'", "technology 'OFFEN'")
    patch(root, 'model/interfaces/externals.c4', "'Kontaktweg prüfen'", "'OFFEN: Business Goal unklar'")
  })
  expect(pruefeModell(model)).toEqual([])
  const offen = offeneAngaben(model)
  expect(offen.some(o => o.stelle.includes('kundenverwaltung') && o.feld === 'product_owner' && o.wert === 'OFFEN')).toBe(true)
  expect(offen.some(o => o.feld === 'interface_id')).toBe(false)
  expect(offen.some(o => o.feld === 'technology' && o.wert === 'OFFEN')).toBe(true)
  expect(offen.some(o => o.feld === 'title' && o.wert.startsWith('OFFEN'))).toBe(true)
})

test('interface_id ausserhalb des Formats IF-0001 wird abgelehnt', async () => {
  const v1 = await verletzungenNach((root) => {
    patch(root, 'model/interfaces/externals.c4', "interface_id 'IF-0003'", "interface_id 'OFFEN-001'")
  })
  expect(v1.some(m => m.includes('OFFEN-001') && m.includes('Format'))).toBe(true)

  const v2 = await verletzungenNach((root) => {
    patch(root, 'model/interfaces/externals.c4', "interface_id 'IF-0003'", "interface_id 'IF-12'")
  })
  expect(v2.some(m => m.includes('IF-12') && m.includes('Format'))).toBe(true)

  const v3 = await verletzungenNach((root) => {
    patch(root, 'model/interfaces/externals.c4', "interface_id 'IF-0003'", "interface_id 'if-0003'")
  })
  expect(v3.some(m => m.includes('if-0003') && m.includes('Format'))).toBe(true)
})

test('zwei verschiedene Schnittstellen mit derselben interface_id werden abgelehnt', async () => {
  const v = await verletzungenNach((root) => {
    patch(root, 'model/interfaces/externals.c4', "interface_id 'IF-0003'", "interface_id 'IF-0001'")
  })
  expect(v.some(m => m.includes('IF-0001') && (m.includes('unterschiedlicher') || m.includes('unterschiedliche')))).toBe(true)
})

test('unbekanntesSystem ohne metadata systemtyp OFFEN wird abgelehnt', async () => {
  const v = await verletzungenNach((root) => {
    patch(
      root,
      'model/systems/forschung-beratung.c4',
      "    supportingSystem adressvalidierung 'Profilprüfung' {",
      `    unbekanntesSystem typunklar 'Typ unklar' {
      metadata {
        product_owner 'OFFEN'
      }
    }

    supportingSystem adressvalidierung 'Profilprüfung' {`,
    )
  })
  expect(v.some(m => m.includes('typunklar') && m.includes('systemtyp') && m.includes('OFFEN'))).toBe(true)
})

test('unbekanntesSystem wird gemeldet und externalSystem hat einen definierten Typ', async () => {
  const model = await ladeFixture((root) => {
    patch(
      root,
      'model/systems/forschung-beratung.c4',
      "    supportingSystem adressvalidierung 'Profilprüfung' {",
      `    unbekanntesSystem typunklar 'Typ unklar' {
      metadata {
        product_owner 'OFFEN'
        systemtyp 'OFFEN'
      }
    }

    supportingSystem adressvalidierung 'Profilprüfung' {`,
    )
    schreibe(
      root,
      'model/partner.c4',
      `model {
  externalSystem partner 'Externer Partner' {
    #extern
  }
}
`,
    )
  })
  expect(pruefeModell(model)).toEqual([])
  const offen = offeneAngaben(model)
  expect(offen.some(o => o.stelle.includes('typunklar') && o.feld === 'kind' && o.wert === 'unbekanntesSystem')).toBe(true)
  expect(offen.some(o => o.stelle.includes('typunklar') && o.feld === 'systemtyp' && o.wert === 'OFFEN')).toBe(true)
  expect(offen.some(o => o.stelle === 'partner')).toBe(false)
  const intern = [...model.elements()].find(e => e.id.endsWith('typunklar'))!
  const ext = [...model.elements()].find(e => e.id === 'partner')!
  expect(intern.kind).toBe('unbekanntesSystem')
  expect(ext.kind).toBe('externalSystem')
  expect(ext.tags).toContain('extern')
  expect(ext.getMetadata('product_owner')).toBeUndefined()
})

test('neue Subdomain ausserhalb der festen Liste wird abgelehnt', async () => {
  const v = await verletzungenNach((root) => {
    patch(root, 'model/subdomains/tierproduktion-logistik/tierproduktion-logistik.c4', "subdomain tierproduktion-logistik 'Service Delivery'", "subdomain tierproduktion-logistik 'Service Delivery'\n  subdomain neueDomain 'Neue Domain'")
  })
  expect(v.some(m => m.includes('neueDomain') && m.includes('nicht in der festen Liste'))).toBe(true)
})

test('Subdomain mit abweichendem Titel wird abgelehnt', async () => {
  const v = await verletzungenNach((root) => {
    patch(root, 'model/subdomains/nachhaltigkeit-mitglieder/nachhaltigkeit-mitglieder.c4', "subdomain nachhaltigkeit-mitglieder 'Accounts & Relations'", "subdomain nachhaltigkeit-mitglieder 'Members & Environment'")
  })
  expect(v.some(m => m.includes('nachhaltigkeit-mitglieder') && m.includes('Titel'))).toBe(true)
})

test('fehlende Subdomain aus der festen Liste wird abgelehnt', async () => {
  const v = await verletzungenNach((root) => {
    patch(root, 'model/subdomains/it-datenintegration/it-datenintegration.c4', "    subdomain it-datenintegration 'Integration Services'\n", '')
  })
  expect(v.some(m => m.includes('it-datenintegration') && m.includes('fehlt'))).toBe(true)
})

test('verschachtelte Subdomain wird abgelehnt', async () => {
  const v = await verletzungenNach((root) => {
    patch(root, 'model/subdomains/qualitaetsmanagement/qualitaetsmanagement.c4', "subdomain qualitaetsmanagement 'Quality & Release'", "subdomain qualitaetsmanagement 'Quality & Release' {\n    subdomain tierproduktion-logistik 'Service Delivery'\n  }")
    patch(root, 'model/subdomains/tierproduktion-logistik/tierproduktion-logistik.c4', "    subdomain tierproduktion-logistik 'Service Delivery'\n", '')
  })
    expect(v.some(m => m.includes('tierproduktion-logistik') && m.includes('direkt unter DrMuellers Cloud'))).toBe(true)
})

test('System unter «Keine Subdomain» ist erlaubt', async () => {
  const model = await ladeFixture((root) => {
    schreibe(root, 'model/systems/zentrale-systeme.c4', `model {
  extend drmuellers-cloud.zentrale-systeme {
    supportingSystem sammelsystem 'Sammelsystem' {
      metadata {
        product_owner 'OFFEN'
      }
    }
  }
}
`)
  })
  expect(pruefeModell(model)).toEqual([])
})

test('technology mit mehreren Wörtern, Aufzählung oder Schrägstrich wird abgelehnt', async () => {
  for (const tech of ['REST HTTPS', 'REST, SOAP', 'REST/HTTPS', 'REST;SOAP']) {
    const v = await verletzungenNach((root) => {
      patch(root, 'model/interfaces/externals.c4', "technology 'REST'", `technology '${tech}'`)
    })
    expect(v.some(m => m.includes('nicht genau ein Wort'))).toBe(true)
  }
})

test('technology fehlt bei einer Schnittstelle über die Systemgrenze: abgelehnt', async () => {
  const v = await verletzungenNach((root) => {
    patch(root, 'model/interfaces/externals.c4', "    technology 'REST'\n", '')
  })
  expect(v.some(m => m.includes('technology fehlt'))).toBe(true)
})

test('technology mit einem Wort (auch mit Bindestrich) ist erlaubt', async () => {
  for (const tech of ['SOAP', 'REST', 'Datenbank-Zugriff', 'OFFEN']) {
    const v = await verletzungenNach((root) => {
      patch(root, 'model/interfaces/externals.c4', "technology 'REST'", `technology '${tech}'`)
    })
    expect(v).toEqual([])
  }
})

test('Links auf Confluence oder DrawIO werden abgelehnt, API-Links sind erlaubt', async () => {
  const wiki = await verletzungenNach((root) => {
    patch(root, 'model/systems/qualitaetsmanagement.c4', "      description 'Verwaltet Datensätze über den gesamten Lebenszyklus.'\n", "      description 'Verwaltet Datensätze über den gesamten Lebenszyklus.'\n      link https://wiki.example.org/display/X 'Confluence: Seite'\n")
  })
  expect(wiki.some(m => m.includes('auftragsverwaltung') && m.includes('Confluence/DrawIO'))).toBe(true)

  const drawio = await verletzungenNach((root) => {
    patch(root, 'model/interfaces/externals.c4', "    technology 'REST'\n", "    technology 'REST'\n    link https://app.diagrams.example/files/landschaft.drawio 'Diagramm'\n")
  })
  expect(drawio.some(m => m.includes('Confluence/DrawIO'))).toBe(true)

  // Das Fixture enthält OpenAPI- und AsyncAPI-Links und ist gültig.
  expect(pruefeModell(await ladeFixture())).toEqual([])
})

test('Beschreibung einer Schnittstelle: mehrzeilig, Anführungszeichen und Apostroph werden übernommen', async () => {
  const model = await ladeFixture()
  const rels = [...model.relationships()]
  const if1 = rels.find(r => r.getMetadata('interface_id') === 'IF-0001')!
  const text = if1.description?.text ?? ''
  expect(text).toContain('Liefert ein Profil.')
  expect(text).toContain('[[id]]')
  expect(text).toContain('Kontaktweg')
  expect(text).toContain('\n')
  const if3 = rels.find(r => r.getMetadata('interface_id') === 'IF-0003')!
  expect(if3.description?.text).toContain("Partner's API")
})

test('unklare Subdomain: System unter «Keine Subdomain» mit subdomain_zuordnung OFFEN ist erlaubt und wird gemeldet', async () => {
  const model = await ladeFixture((root) => {
    schreibe(root, 'model/systems/zentrale-systeme.c4', `model {
  extend drmuellers-cloud.zentrale-systeme {
    supportingSystem zuordnungsfrage 'System mit offener Zuordnung' {
      metadata {
        product_owner 'OFFEN'
        subdomain_zuordnung 'OFFEN: Quelle nennt zwei Bereiche'
      }
    }
  }
}
`)
  })
  expect(pruefeModell(model)).toEqual([])
  expect(offeneAngaben(model).some(o => o.stelle.includes('zuordnungsfrage') && o.feld === 'subdomain_zuordnung')).toBe(true)
  const aw = offenAuswertung(model)
  const topf = aw.subdomains.find(z => z.subdomain === 'zentrale-systeme')!
  expect(topf).toMatchObject({ systeme: 1, offeneAngaben: 2, systemeMitOffen: 1, anteil: '1/1 (100%)' })
  expect(aw.felder.find(z => z.feld === 'subdomain_zuordnung')).toMatchObject({ anzahl: 1, anteil: '1/5 (20%)' })
  expect(aw.felder.find(z => z.feld === 'product_owner')).toMatchObject({ anzahl: 1, anteil: '1/5 (20%)' })
})


test('subdomain_zuordnung ausserhalb von «Keine Subdomain» oder ohne OFFEN wird abgelehnt', async () => {
  const falscheSubdomain = await verletzungenNach((root) => {
    const adressvalidierung = "supportingSystem adressvalidierung 'Profilprüfung' {\n      metadata {"
    patch(root, 'model/systems/forschung-beratung.c4', adressvalidierung, adressvalidierung + "\n        subdomain_zuordnung 'OFFEN'")
  })
  expect(falscheSubdomain.some(m => m.includes('adressvalidierung') && m.includes('subdomain_zuordnung'))).toBe(true)

  const ohneOffen = await verletzungenNach((root) => {
    schreibe(root, 'model/systems/zentrale-systeme.c4', `model {
  extend drmuellers-cloud.zentrale-systeme {
    supportingSystem raten 'Geratenes System' {
      metadata {
        product_owner 'OFFEN'
        subdomain_zuordnung 'qualitaetsmanagement'
      }
    }
  }
}
`)
  })
  expect(ohneOffen.some(m => m.includes('raten') && m.includes('subdomain_zuordnung'))).toBe(true)
})
