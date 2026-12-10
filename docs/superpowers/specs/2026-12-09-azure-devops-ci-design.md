# Design: Azure-DevOps-CI für DrMuellers Cloud

## Absicht

Modell- und Website-Änderungen sollen bei jedem Push auf `main` in Azure DevOps automatisch geprüft werden. Jeder Check erscheint als eigener Pipeline-Schritt, damit Fehler leicht zuzuordnen sind.

## Umfang

- Trigger ausschließlich für Pushes auf `main`; keine PR- oder sonstigen Branch-Trigger.
- Microsoft-hosted Ubuntu-Agent.
- Node.js 22.23.3, entsprechend der Projektvoraussetzung.
- Abhängigkeiten über `npm ci` installieren.
- Danach sequentiell und als getrennte Schritte ausführen: `npm run validate`, `npm run format:check`, `npm test`, `npm run offen -- --strikt` und `npm run build`.
- Pipeline schlägt fehl und stoppt bei jedem fehlgeschlagenen Schritt.
- Keine Veröffentlichung/Deployment der Build-Ausgabe.

## Ansätze

- Den Sammelbefehl `npm run check` aufrufen: kürzer, aber einzelne Prüfungen sind als Pipeline-Schritte weniger sichtbar und der Offen-Check läuft darin nicht strikt.
- Jede Prüfung einzeln ausführen: klare Diagnose, exakte Kontrolle über strikte Offen-Prüfung. Das ist der gewählte Ansatz.

## Akzeptanz

Die YAML-Datei liegt unter `pipelines/azure-pipelines.yml`. Pushes auf `main` starten die Schritte in der festgelegten Reihenfolge; ein Fehler verhindert die Ausführung nachfolgender Schritte und markiert den Lauf als fehlgeschlagen. Andere Branches starten die Pipeline nicht.
