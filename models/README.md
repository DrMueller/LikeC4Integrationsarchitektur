# DrMuellers Cloud (fiktives Architekturbeispiel)

Fiktives, fachlich neutrales Architekturbeispiel mit generischen Funktionsbereichen, Systemrollen und Personennamen. Schnittstellenbeispiele und technische Abläufe sind fiktiv und nicht auf eine bestimmte Branche bezogen. Namen wurden nicht auf Markenrechte oder Namenskollisionen geprüft.

## Schnellstart

Voraussetzung: Node.js 22.23.3 oder neuer.

```sh
npm ci                # in models/ (npm install erzeugt package-lock.json, falls sie fehlt)
npm run check         # Sammelbefehl: validate, format:check, test, offen
npm run validate      # Syntax und Semantik (likec4 validate --max-warnings 0)
npm run format:check  # Format (npm run format korrigiert)
npm test              # Konventionen und Negativtests (Vitest)
npm run offen         # Liste der «OFFEN»-Angaben und Anteil je Subdomain/Feld (Exit-Code 0)
npm run offen -- --strikt  # wie offen, aber Exit-Code 1 bei offenen Angaben (vor dem Merge)
npm run katalog       # schreibt docs/schnittstellenkatalog.md
npm run start         # lokale Vorschau (Matthias)
npm run build         # statische Website nach ./dist
```

`npm run check` bricht bei einem Fehler von `validate`, `format:check` oder `test` ab. Offene Angaben (`offen`) brechen den Lauf **nicht** ab: sie werden aufgelistet, dazu eine Auswertung des OFFEN-Anteils je Subdomain und Feld, damit ein offener Punkt den grünen Abschluss nicht verhindert, aber sichtbar bleibt. Vor dem Merge gilt `npm run offen -- --strikt`.

Der optionale gehostete MCP-Zugriff auf das Modell ist separat unter [`sources/mcp-host/`](../sources/mcp-host/README.md) dokumentiert und wird unabhängig von der statischen Website bereitgestellt.

Die VS-Code-Extension «LikeC4» zeigt eine Live-Vorschau der `.c4`-Dateien.

## Was wohin gehört

| Pfad relativ zu diesem Verzeichnis | Inhalt |
|---|---|
| `model/specifications/elements.c4` | element kinds (Subdomain, interne und externe Systemtypen, Platzhalter, Datenspeicher und Queues) und die Subdomain-Farbe |
| `model/specifications/relationships.c4` | Relationship kinds `sync`, `async` und `DBZugriff` |
| `model/specifications/tags.c4` | Tag `extern` |
| `model/specifications/styles.c4` | globale Styles |
| `model/drmuellers-cloud.c4` | Dachelement DrMuellers Cloud |
| `model/subdomains/<id>/<id>.c4` | Je eine Subdomain-Definition unter DrMuellers Cloud |
| `model/subdomains/<id>/<system-id>.c4` | Je ein internes System mit seinen Datenspeichern, Queues und internen Beziehungen |
| `model/externalsystems/<system-id>.c4` | Je ein externes System |
| `model/interfaces/` | Schnittstellen, gruppiert nach Subdomain des Anbieters |
| `views/views.c4` | Gesamtübersicht (`index`) |
| `views/subdomains.c4` | Eine Detailansicht je Subdomain. Ein Klick in der Gesamtübersicht öffnet ihre Systeme und Schnittstellen. |
| `views/schnittstellen.c4` | Schnittstellen-Sichten (anlegen, sobald es Schnittstellen gibt) |
| `docs/` | Modellinventar und generierte Modellausgaben |
| `test/` | Konventionsprüfungen, Negativtests, Fixtures |

## Konventionen

- **Hierarchie:** DrMuellers Cloud > Subdomain > System. Direkt angesprochene Datenspeicher stehen neben dem zugeordneten System in derselben Subdomain. `owner_system` hält die Zuordnung fest. Queues liegen unter ihrem System. Externe Systeme liegen auf der obersten Ebene neben DrMuellers Cloud.
- **Subdomains:** nur die feste Liste in `model/subdomains/`: `qualitaetsmanagement` (Quality & Release), `forschung-beratung` (Data Services), `betriebsservices` (Operations & Workflow), `nachhaltigkeit-mitglieder` (Accounts & Relations), `tierproduktion-logistik` (Service Delivery), `standards-zertifizierung` (Policy & Review), `it-datenintegration` (Integration Services), `zentrale-systeme` (Central Systems). Keine weiteren anlegen. Die Labels sind generische Beispielbereiche; technische Subdomain-IDs bleiben stabile Modellreferenzen.
- **Farben:** Subdomains haben eine eigene Farbe (`subdomain-farbe`), die kein Systemtyp verwendet; die vier Systemtypen und der Platzhalter sind untereinander verschieden.
- **Namen:** Element-IDs sind stabile technische Referenzen in ASCII, kleingeschrieben und mit Bindestrichen. Sichtbare Titel und Beschreibungen verwenden neutrale Funktionsrollen. In Relationships bleiben vollqualifizierte Namen (FQN) auf Basis der IDs erhalten.
- **Systemtyp** ist der element kind: `businessSystem`, `integrationSystem`, `platformSystem`, `supportingSystem`. Es gibt keinen weiteren festgelegten Systemtyp. Ist der Typ in den Quellen nicht ermittelbar: kind `unbekanntesSystem` plus Metadata `systemtyp 'OFFEN'` (nicht einen der vier Typen raten).
- **Extern:** Externe Systeme haben den Typ `externalSystem` mit eigener Farbe und Notation. Der Tag `#extern` unterstützt Filter und die gestrichelte Darstellung. Sie liegen auf oberster Ebene. `product_owner` ist optional.
- **Metadata-Keys:** System `product_owner`, `product_owner_deputy`, bei offenem Typ `systemtyp`, bei unklarer Subdomain `subdomain_zuordnung`; Schnittstelle `interface_id`.
- **Entscheidungsregel für neue Felder:** feste Liste je System → kind oder Tag; freier Wert → Metadata; Text, der im Diagramm stehen soll → `title` / `description` / `technology`.
- **Schnittstellen** sind Relationships. Beschreibungen sind für dieses fiktive Beispiel neutralisiert und verwenden keine Originaltexte oder Firmennamen. Der Pfeil bedeutet:
  - synchron (`-[sync]->`): Aufrufer → Aufgerufener
  - Datenbankzugriff (`-[DBZugriff]->`): vom aufrufenden System zum Datenspeicher. Jeder dieser Zugriffe erhält eine `interface_id`.
  - asynchron (`-[async]->`): Nachrichtenfluss, Publisher → Topic/Queue. Für Broker-Ziele dient ein `queue`-Element unter dem Integrations- oder Plattform-System.
  - `technology` ist **genau ein Wort**: `SOAP`, `REST`, `Datenbank-Zugriff` o.ä. (Bindestrich erlaubt; keine Leerzeichen, Kommas, Semikolons oder Schrägstriche; Pflicht bei Schnittstellen über die Systemgrenze, unbekannt: `OFFEN`).
  - `description` erläutert die Schnittstelle in fachlich neutraler Form. Einzeilig: `'…'`, Apostroph als `\'`. Mehrzeilig oder mit Absätzen: `'''…'''` (Markdown). Darin Backslash doppelt (`\\`), und ein `[[` als `\\[[` schreiben, sonst wird es als Element-Link gelesen.
  - Link auf die API-Spezifikation (OpenAPI/AsyncAPI) als `link <url> 'Label'` an der Relationship. Keine Links auf Confluence-Seiten oder DrawIO-Dateien im Modell. Das Business Goal steht im `title`.
- **Ebene:** Eine Schnittstelle hängt auf der Ebene, auf der sie technisch besteht (System, Datenspeicher oder Queue). Gezählt wird die **Systemgrenze**: Interne Beziehungen brauchen eine `interface_id`, sobald sie als `DBZugriff` modelliert sind.
- **`interface_id`** ist die selbst vergebene Vertrags-ID im Format `IF-0001` (`IF-` plus genau vier Ziffern). Dieselbe ID gilt für alle Aufrufer derselben Schnittstelle. Jede ID gehört zu genau einer Schnittstelle (gleicher Anbieter, Titel und Technologie). Das Paar (ID, Konsument) ist eindeutig. Eine ID nie für eine andere Schnittstelle wiederverwenden. Eine in den Quellen genannte ID nicht als `interface_id` übernehmen; sie darf im `description`-Text stehen.
- **Gruppierung der Interface-Dateien:** nach der Subdomain des Anbieters (Sync: das aufgerufene System; Async-Publish: der Publisher; externer Anbieter: `model/interfaces/externals.c4`).
- **Unbekanntes nicht raten:** fehlende Angaben als `OFFEN` eintragen (`product_owner 'OFFEN'`, `technology 'OFFEN'`, Titel `'OFFEN: …'`; unklarer Systemtyp: kind `unbekanntesSystem` plus `systemtyp 'OFFEN'`). Nicht für `interface_id`: die wird selbst im Format `IF-0001` vergeben. Die Tests lassen OFFEN bei den übrigen Feldern zu, `npm run offen` listet es, `npm run offen -- --strikt` schlägt dann fehl.

## Ein System ergänzen

1. Interne Systeme in `model/subdomains/<id>/<system-id>.c4` mit `extend drmuellers-cloud.<id> { … }` einordnen. Externe Systeme in `model/externalsystems/<system-id>.c4` direkt im `model`-Block deklarieren.
2. System mit kind und `product_owner` einfügen. Externe Systeme als `externalSystem` mit Tag `#extern` erfassen. `product_owner` ist optional. Typ unklar: `unbekanntesSystem` plus `systemtyp 'OFFEN'`.
3. Schnittstellen über die Systemgrenze in `model/interfaces/` eintragen, mit `interface_id` (nächste freie Nummer `IF-xxxx`, nie wiederverwenden).
4. `npm run check` muss fehlerfrei durchlaufen (bei Formatfehlern zuerst `npm run format`). Vor dem Merge zusätzlich `npm run offen -- --strikt`.
