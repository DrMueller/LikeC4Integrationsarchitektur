# Agentenhinweise für dieses Repository

Diese Datei gilt für das gesamte Repository. Sie ergänzt `README.md`; bei Widersprüchen mit ausführlicheren, aktuellen Modellkonventionen in der README oder den Tests haben diese Vorrang. Das Repository enthält ein LikeC4-Projekt (`drmuellers-cloud`) mit Modellquellen unter `model/` und Sichten unter `views/`.

## Vorgehen

- Lies vor Modelländerungen die einschlägigen Abschnitte in `README.md`, die Spezifikationen unter `model/specifications/` und vorhandene, thematisch passende `.c4`-Dateien.
- Halte Änderungen klein und ordne neue Inhalte in die bestehende Verzeichnisstruktur ein. Lege keine neue Subdomain, keinen neuen Systemtyp und keine neue Modellkonvention ohne ausdrückliche Anforderung an.
- Nutze die installierte LikeC4-Version aus `package.json`; ändere weder Version noch Konfigurationsdateien als Nebenwirkung einer Modelländerung.
- Ergänze oder passe Tests an, wenn eine Änderung eine geprüfte Konvention, einen Katalog oder eine Sichtnavigation betrifft.

## Projektstruktur

- `model/specifications/`: zentrale Element-, Relationship-, Tag- und Style-Definitionen. Neue DSL-Kinds und Tags gehören zuerst in die passende Spezifikation.
- `model/drmuellers-cloud.c4`: einziges Landschaftselement.
- `model/subdomains/<subdomain-id>/`: Definition der Subdomain und ihrer internen Systeme. Ein System kommt in eine eigene Datei `<system-id>.c4`.
- `model/externalsystems/<system-id>.c4`: jeweils ein externes System.
- `model/interfaces/`: Schnittstellenbeziehungen, gruppiert nach Anbieter-Subdomain; Beziehungen zu externen Anbietern gehören nach `externals.c4`.
- `views/`: Gesamt-, Subdomain- und Schnittstellensichten. Schnittstellen-ID-Sichten gehören nach `views/schnittstellen.c4`.
- `test/fixtures/`: isolierte Testmodelle und Testsichten. Diese Dateien sind in der Hauptprojektkonfiguration ausgeschlossen und werden von Tests gezielt geladen.

Die Projektkonfiguration liegt in `likec4.config.json`. Lege keine weitere LikeC4-Konfiguration an, außer ein separates LikeC4-Projekt ist ausdrücklich gewünscht.

## Modellkonventionen

- Bewahre die Hierarchie `DrMuellers Cloud > Subdomain > internes System`. Datenspeicher liegen neben ihrem zugeordneten System innerhalb derselben Subdomain; `owner_system` hält die Zuordnung fest. Queues/Topics liegen unter ihrem System. Externe Systeme stehen auf oberster Ebene außerhalb der Landschaft.
- Verwende ausschließlich die acht festgelegten Subdomain-IDs und Titel aus `README.md` sowie `test/conventions.ts`. Erfinde keine zusätzlichen Subdomains.
- Verwende für interne Systeme nur die festgelegten Kinds `businessSystem`, `integrationSystem`, `platformSystem` oder `supportingSystem`. Wenn die Quelle den Typ nicht belegt, nicht raten: `unbekanntesSystem` mit Metadata `systemtyp 'OFFEN'` verwenden.
- Externe Systeme verwenden `externalSystem` und den Tag `#extern`. `product_owner` ist für externe Systeme optional, für interne Systeme erforderlich.
- Halte Element-IDs technisch stabil: ASCII, kleingeschrieben, Bindestriche statt Leerzeichen. Sichtbare Titel und Beschreibungen sind verständlich, neutral und verwenden keine echten Personen-, Firmen- oder Quell-Branchennamen.
- Verwende vorhandene Element-IDs und ihre vollqualifizierten Namen (FQNs) in Beziehungen und dateiübergreifenden Referenzen. Kurze Namen übernehmen ihren lexikalischen Gültigkeitsbereich nicht über Dateigrenzen.
- Verwende Metadata für freie Werte, Kinds/Tags für feststehende Kategorien und `title`, `description` oder `technology` für im Diagramm sichtbare Texte. Halte Metadata-Schlüssel konsistent, insbesondere `product_owner`, `product_owner_deputy`, `systemtyp`, `subdomain_zuordnung`, `owner_system` und `interface_id`.
- Unbekannte oder nicht belegte Angaben als `OFFEN` kennzeichnen, nicht ergänzen oder plausibilisieren. Bei unklarer Subdomain-Zuordnung `subdomain_zuordnung 'OFFEN: …'` nur für Systeme unter `zentrale-systeme` nutzen.
- Vergib niemals eine bereits verwendete `interface_id` erneut. IDs haben das Format `IF-` plus genau vier Ziffern. Dieselbe ID gilt für alle Konsumenten desselben Vertrags; je ID und Konsument gibt es nur eine Beziehung. Anbieter, Titel und Technologie müssen für alle Beziehungen derselben ID übereinstimmen.

## Schnittstellen

- Schnittstellen werden als Relationships modelliert. Der Richtungspfeil zeigt vom Aufrufer zum Aufgerufenen beziehungsweise vom Publisher zum Queue-/Topic-Ziel.
- Nutze `-[sync]->` für synchrone Aufrufe, `-[async]->` für asynchrone Nachrichtenflüsse und `-[DBZugriff]->` für Zugriffe auf Datenspeicher. Ein als `DBZugriff` modellierter Zugriff benötigt ebenfalls eine `interface_id`, auch wenn er innerhalb eines Systems bleibt.
- Für Schnittstellen über Systemgrenzen sind `interface_id` und `technology` erforderlich. `technology` ist genau ein Token, zum Beispiel `REST`, `SOAP` oder `Datenbank-Zugriff`; bei unbekannter Technologie `OFFEN` setzen.
- Beschreibe den fachlichen Zweck neutral und knapp. Die Relationship-`title` enthält das Business Goal; `description` erläutert Vertrag oder Datenfluss.
- Verlinke wenn vorhanden die API-Spezifikation (OpenAPI/AsyncAPI) über `link` an der Relationship. Verlinke keine Confluence-Seiten oder Draw.io-Dateien aus dem Modell.
- Für mehrzeilige oder formatierte Beschreibungen Markdown-Strings mit dreifachen Anführungszeichen verwenden. DSL-Backslashes korrekt escapen; `[[...]]` ist LikeC4-Linksyntax und muss bei wörtlicher Verwendung escaped werden.

## LikeC4-DSL und Sichten

- In `.c4`-Dateien nur gültige LikeC4-Top-Level-Blöcke verwenden. Wiederholte `model`, `specification` und `views`-Blöcke werden projektweit zusammengeführt.
- Halte Spezifikationen in den vorhandenen Dateien unter `model/specifications/`; verteile keine konkurrierenden Definitionen für Kinds, Tags oder Styles.
- Erstelle Sichten für einen klaren Zweck und verwende vorhandene Sichten als Stil- und Strukturvorlage. Die Übersicht ist `index`; jede festgelegte Subdomain hat ihre Detailansicht in `views/subdomains.c4` mit Navigation aus `views/views.c4`.
- Schnittstellensichten filtern über die vollständige `interface_id` und verwenden den Titel `Schnittstellen / IF-xxxx …`. Änderungen an solchen Sichten müssen mit den Relationship-Titeln und IDs im Modell übereinstimmen.
- Verwende Include-Prädikate bewusst: `*` ist nicht rekursiv; `parent.*` meint direkte Kinder, `parent.**` rekursive Nachfahren. Verlasse dich nicht auf implizite Annahmen über den Umfang einer Sicht.
- Verwende für Verweise in Markdown nur existierende FQNs. Formatierung und Syntax mit den Repo-Kommandos prüfen, nicht durch manuelles Umformatieren vieler unabhängiger Dateien.

## Verifikation

- Nach Änderungen an `.c4`-Dateien mindestens `npm run check` ausführen. Es prüft LikeC4-Validierung ohne Warnungen, Formatierung, Tests und listet offene Angaben.
- Vor einem Merge zusätzlich `npm run offen -- --strikt` ausführen. Offene Angaben sind beim laufenden Modell zulässig, müssen aber sichtbar bleiben und dürfen nicht als vollständig geklärt dargestellt werden.
- Wenn `npm run format:check` fehlschlägt, `npm run format` ausführen und danach die Prüfungen erneut laufen lassen.
- Bei Änderungen an Modellkonventionen, Schnittstellen oder Sichten auch die passenden Tests unter `test/` aktualisieren und `npm test` ausführen.
- `npm run katalog` aktualisiert den generierten Schnittstellenkatalog. Ändere generierte Ausgaben nicht von Hand; führe den Generator aus, wenn die Ausgabe Teil der angeforderten Änderung ist.
