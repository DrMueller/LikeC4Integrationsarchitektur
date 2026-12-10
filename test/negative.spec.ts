import { expect, test } from 'vitest'
import { getOpenItems, getOpenShare, validateModel } from './conventions'
import { getViolationsAfter, loadFixture, patch, writeFile } from './helpers'

test('#extern is rejected on a datastore', async () => {
  const violations = await getViolationsAfter((root) => {
    patch(root, 'model/systems/qualitaetsmanagement.c4', "datastore auftrags-db 'Vorgangs-Datenspeicher' {", "datastore auftrags-db 'Vorgangs-Datenspeicher' {\n        #extern")
  })
  expect(violations.some(message => message.includes('auftrags-db') && message.includes('#extern nur an Systemen'))).toBe(true)
})

test('#extern is rejected on a subdomain', async () => {
  const violations = await getViolationsAfter((root) => {
    patch(root, 'model/subdomains/forschung-beratung/forschung-beratung.c4', "subdomain forschung-beratung 'Data Services'", "subdomain forschung-beratung 'Data Services' {\n    #extern\n  }")
  })
  expect(violations.some(message => message.includes('forschung-beratung') && message.includes('#extern nur an Systemen'))).toBe(true)
})

test('Non-external system outside a subdomain is rejected', async () => {
  const violations = await getViolationsAfter((root) => {
    writeFile(root, 'model/lose.c4', "model {\n  businessSystem lose 'Loses System' {\n    metadata {\n      product_owner 'x'\n    }\n  }\n}\n")
  })
  expect(violations.some(message => message.includes('lose') && message.includes('keiner Subdomain'))).toBe(true)
})

test('External system does not require a product owner', async () => {
  const model = await loadFixture()
  const externalSystem = [...model.elements()].find(element => element.id === 'postdienst')!
  expect(externalSystem.kind).toBe('externalSystem')
  expect(externalSystem.tags).toContain('extern')
  expect(externalSystem.getMetadata('product_owner')).toBeUndefined()
  expect(validateModel(model)).toEqual([])
})

test('Cross-system relationship to a queue without interface_id is rejected', async () => {
  const violations = await getViolationsAfter((root) => {
    patch(root, 'model/interfaces/externals.c4', 'model {', "model {\n  drmuellers-cloud.qualitaetsmanagement.auftragsverwaltung -[async]-> drmuellers-cloud.qualitaetsmanagement.esb.kunden-events 'unerfasst' {\n    technology 'REST'\n  }")
  })
  expect(violations.some(message => message.includes('kunden-events') && message.includes('interface_id fehlt'))).toBe(true)
})

test('Database access at subdomain level requires DBZugriff and an interface_id', async () => {
  const violations = await getViolationsAfter((root) => {
    writeFile(root, 'model/db-zugriff.c4', `model {
  extend drmuellers-cloud.qualitaetsmanagement {
    datastore archiv 'Archiv'
  }
  drmuellers-cloud.qualitaetsmanagement.auftragsverwaltung -[sync]-> drmuellers-cloud.qualitaetsmanagement.archiv 'Falscher Beziehungstyp'
  drmuellers-cloud.qualitaetsmanagement.auftragsverwaltung -[DBZugriff]-> drmuellers-cloud.qualitaetsmanagement.archiv 'Vertrag fehlt'
}`)
  })
  expect(violations.some(message => message.includes('Falscher Beziehungstyp') && message.includes('Beziehungstyp DBZugriff'))).toBe(true)
  expect(violations.some(message => message.includes('Vertrag fehlt') && message.includes('interface_id fehlt'))).toBe(true)
})

test('Duplicate interface_id for the same consumer is rejected', async () => {
  const violations = await getViolationsAfter((root) => {
    patch(root, 'model/interfaces/externals.c4', 'model {', "model {\n  drmuellers-cloud.forschung-beratung.adressvalidierung -[sync]-> postdienst 'Kontaktweg prüfen (Kopie)' {\n    technology 'REST'\n    metadata {\n      interface_id 'IF-0003'\n    }\n  }")
  })
  expect(violations.some(message => message.includes('IF-0003') && message.includes('Konsument') && message.includes('mehrfach'))).toBe(true)
})

test('Duplicate interface_id with a different title is rejected', async () => {
  const violations = await getViolationsAfter((root) => {
    patch(root, 'model/interfaces/externals.c4', 'model {', "model {\n  drmuellers-cloud.qualitaetsmanagement.auftragsverwaltung -[sync]-> postdienst 'Anderer Titel' {\n    technology 'REST'\n    metadata {\n      interface_id 'IF-0003'\n    }\n  }")
  })
  expect(violations.some(message => message.includes('IF-0003') && message.includes('unterschiedlicher Titel'))).toBe(true)
})

test('OFFEN values are allowed and reported, except for interface_id', async () => {
  const model = await loadFixture((root) => {
    patch(root, 'model/systems/forschung-beratung.c4', "product_owner 'Role Profile Owner'\n        product_owner_deputy 'Role Profile Deputy'\n      }\n    }\n\n    supportingSystem", "product_owner 'OFFEN'\n        product_owner_deputy 'Role Profile Deputy'\n      }\n    }\n\n    supportingSystem")
    patch(root, 'model/interfaces/externals.c4', "technology 'REST'", "technology 'OFFEN'")
    patch(root, 'model/interfaces/externals.c4', "'Kontaktweg prüfen'", "'OFFEN: Business Goal unklar'")
  })
  expect(validateModel(model)).toEqual([])
  const openItems = getOpenItems(model)
  expect(openItems.some(item => item.location.includes('kundenverwaltung') && item.field === 'product_owner' && item.value === 'OFFEN')).toBe(true)
  expect(openItems.some(item => item.field === 'interface_id')).toBe(false)
  expect(openItems.some(item => item.field === 'technology' && item.value === 'OFFEN')).toBe(true)
  expect(openItems.some(item => item.field === 'title' && item.value.startsWith('OFFEN'))).toBe(true)
})

test('interface_id outside the IF-0001 format is rejected', async () => {
  const firstViolations = await getViolationsAfter((root) => {
    patch(root, 'model/interfaces/externals.c4', "interface_id 'IF-0003'", "interface_id 'OFFEN-001'")
  })
  expect(firstViolations.some(message => message.includes('OFFEN-001') && message.includes('Format'))).toBe(true)

  const secondViolations = await getViolationsAfter((root) => {
    patch(root, 'model/interfaces/externals.c4', "interface_id 'IF-0003'", "interface_id 'IF-12'")
  })
  expect(secondViolations.some(message => message.includes('IF-12') && message.includes('Format'))).toBe(true)

  const thirdViolations = await getViolationsAfter((root) => {
    patch(root, 'model/interfaces/externals.c4', "interface_id 'IF-0003'", "interface_id 'if-0003'")
  })
  expect(thirdViolations.some(message => message.includes('if-0003') && message.includes('Format'))).toBe(true)
})

test('Different interfaces with the same interface_id are rejected', async () => {
  const violations = await getViolationsAfter((root) => {
    patch(root, 'model/interfaces/externals.c4', "interface_id 'IF-0003'", "interface_id 'IF-0001'")
  })
  expect(violations.some(message => message.includes('IF-0001') && (message.includes('unterschiedlicher') || message.includes('unterschiedliche')))).toBe(true)
})

test('unbekanntesSystem without systemtyp OFFEN metadata is rejected', async () => {
  const violations = await getViolationsAfter((root) => {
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
  expect(violations.some(message => message.includes('typunklar') && message.includes('systemtyp') && message.includes('OFFEN'))).toBe(true)
})

test('unbekanntesSystem is reported and externalSystem has a defined kind', async () => {
  const model = await loadFixture((root) => {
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
    writeFile(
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
  expect(validateModel(model)).toEqual([])
  const openItems = getOpenItems(model)
  expect(openItems.some(item => item.location.includes('typunklar') && item.field === 'kind' && item.value === 'unbekanntesSystem')).toBe(true)
  expect(openItems.some(item => item.location.includes('typunklar') && item.field === 'systemtyp' && item.value === 'OFFEN')).toBe(true)
  expect(openItems.some(item => item.location === 'partner')).toBe(false)
  const internalSystem = [...model.elements()].find(element => element.id.endsWith('typunklar'))!
  const externalSystem = [...model.elements()].find(element => element.id === 'partner')!
  expect(internalSystem.kind).toBe('unbekanntesSystem')
  expect(externalSystem.kind).toBe('externalSystem')
  expect(externalSystem.tags).toContain('extern')
  expect(externalSystem.getMetadata('product_owner')).toBeUndefined()
})

test('New subdomain outside the fixed list is rejected', async () => {
  const violations = await getViolationsAfter((root) => {
    patch(root, 'model/subdomains/tierproduktion-logistik/tierproduktion-logistik.c4', "subdomain tierproduktion-logistik 'Service Delivery'", "subdomain tierproduktion-logistik 'Service Delivery'\n  subdomain neueDomain 'Neue Domain'")
  })
  expect(violations.some(message => message.includes('neueDomain') && message.includes('nicht in der festen Liste'))).toBe(true)
})

test('Subdomain with a different title is rejected', async () => {
  const violations = await getViolationsAfter((root) => {
    patch(root, 'model/subdomains/nachhaltigkeit-mitglieder/nachhaltigkeit-mitglieder.c4', "subdomain nachhaltigkeit-mitglieder 'Accounts & Relations'", "subdomain nachhaltigkeit-mitglieder 'Members & Environment'")
  })
  expect(violations.some(message => message.includes('nachhaltigkeit-mitglieder') && message.includes('Titel'))).toBe(true)
})

test('Missing subdomain from the fixed list is rejected', async () => {
  const violations = await getViolationsAfter((root) => {
    patch(root, 'model/subdomains/it-datenintegration/it-datenintegration.c4', "    subdomain it-datenintegration 'Integration Services'\n", '')
  })
  expect(violations.some(message => message.includes('it-datenintegration') && message.includes('fehlt'))).toBe(true)
})

test('Nested subdomain is rejected', async () => {
  const violations = await getViolationsAfter((root) => {
    patch(root, 'model/subdomains/qualitaetsmanagement/qualitaetsmanagement.c4', "subdomain qualitaetsmanagement 'Quality & Release'", "subdomain qualitaetsmanagement 'Quality & Release' {\n    subdomain tierproduktion-logistik 'Service Delivery'\n  }")
    patch(root, 'model/subdomains/tierproduktion-logistik/tierproduktion-logistik.c4', "    subdomain tierproduktion-logistik 'Service Delivery'\n", '')
  })
    expect(violations.some(message => message.includes('tierproduktion-logistik') && message.includes('direkt unter DrMuellers Cloud'))).toBe(true)
})

test('System without a mapped subdomain is allowed', async () => {
  const model = await loadFixture((root) => {
    writeFile(root, 'model/systems/zentrale-systeme.c4', `model {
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
  expect(validateModel(model)).toEqual([])
})

test('Technology with multiple words, a list, or a slash is rejected', async () => {
  for (const technology of ['REST HTTPS', 'REST, SOAP', 'REST/HTTPS', 'REST;SOAP']) {
    const violations = await getViolationsAfter((root) => {
      patch(root, 'model/interfaces/externals.c4', "technology 'REST'", `technology '${technology}'`)
    })
    expect(violations.some(message => message.includes('nicht genau ein Wort'))).toBe(true)
  }
})

test('Technology is required for an interface crossing a system boundary', async () => {
  const violations = await getViolationsAfter((root) => {
    patch(root, 'model/interfaces/externals.c4', "    technology 'REST'\n", '')
  })
  expect(violations.some(message => message.includes('technology fehlt'))).toBe(true)
})

test('Single-token technology, including hyphens, is allowed', async () => {
  for (const technology of ['SOAP', 'REST', 'Datenbank-Zugriff', 'OFFEN']) {
    const violations = await getViolationsAfter((root) => {
      patch(root, 'model/interfaces/externals.c4', "technology 'REST'", `technology '${technology}'`)
    })
    expect(violations).toEqual([])
  }
})

test('Confluence and DrawIO links are rejected while API links are allowed', async () => {
  const wikiViolations = await getViolationsAfter((root) => {
    patch(root, 'model/systems/qualitaetsmanagement.c4', "      description 'Verwaltet Datensätze über den gesamten Lebenszyklus.'\n", "      description 'Verwaltet Datensätze über den gesamten Lebenszyklus.'\n      link https://wiki.example.org/display/X 'Confluence: Seite'\n")
  })
  expect(wikiViolations.some(message => message.includes('auftragsverwaltung') && message.includes('Confluence/DrawIO'))).toBe(true)

  const drawioViolations = await getViolationsAfter((root) => {
    patch(root, 'model/interfaces/externals.c4', "    technology 'REST'\n", "    technology 'REST'\n    link https://app.diagrams.example/files/landschaft.drawio 'Diagramm'\n")
  })
  expect(drawioViolations.some(message => message.includes('Confluence/DrawIO'))).toBe(true)

  // The fixture contains OpenAPI and AsyncAPI links and is valid.
  expect(validateModel(await loadFixture())).toEqual([])
})

test('Interface descriptions preserve multiple lines, quotes, and apostrophes', async () => {
  const model = await loadFixture()
  const relationships = [...model.relationships()]
  const interfaceOne = relationships.find(relationship => relationship.getMetadata('interface_id') === 'IF-0001')!
  const description = interfaceOne.description?.text ?? ''
  expect(description).toContain('Liefert ein Profil.')
  expect(description).toContain('[[id]]')
  expect(description).toContain('Kontaktweg')
  expect(description).toContain('\n')
  const interfaceThree = relationships.find(relationship => relationship.getMetadata('interface_id') === 'IF-0003')!
  expect(interfaceThree.description?.text).toContain("Partner's API")
})

test('Unclear subdomain assignment is allowed and reported for a system without a mapped subdomain', async () => {
  const model = await loadFixture((root) => {
    writeFile(root, 'model/systems/zentrale-systeme.c4', `model {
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
  expect(validateModel(model)).toEqual([])
  expect(getOpenItems(model).some(item => item.location.includes('zuordnungsfrage') && item.field === 'subdomain_zuordnung')).toBe(true)
  const report = getOpenShare(model)
  const centralSystems = report.subdomains.find(row => row.subdomain === 'zentrale-systeme')!
  expect(centralSystems).toMatchObject({ systems: 1, openItems: 2, systemsWithOpenItems: 1, share: '1/1 (100%)' })
  expect(report.fields.find(row => row.field === 'subdomain_zuordnung')).toMatchObject({ count: 1, share: '1/5 (20%)' })
  expect(report.fields.find(row => row.field === 'product_owner')).toMatchObject({ count: 1, share: '1/5 (20%)' })
})


test('subdomain_zuordnung is rejected outside the central systems subdomain or without OFFEN', async () => {
  const incorrectSubdomainViolations = await getViolationsAfter((root) => {
    const addressValidationSystem = "supportingSystem adressvalidierung 'Profilprüfung' {\n      metadata {"
    patch(root, 'model/systems/forschung-beratung.c4', addressValidationSystem, addressValidationSystem + "\n        subdomain_zuordnung 'OFFEN'")
  })
  expect(incorrectSubdomainViolations.some(message => message.includes('adressvalidierung') && message.includes('subdomain_zuordnung'))).toBe(true)

  const missingOpenPrefixViolations = await getViolationsAfter((root) => {
    writeFile(root, 'model/systems/zentrale-systeme.c4', `model {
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
  expect(missingOpenPrefixViolations.some(message => message.includes('raten') && message.includes('subdomain_zuordnung'))).toBe(true)
})
