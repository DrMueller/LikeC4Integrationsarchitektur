# Getrennte Modell- und MCP-Pipelineketten

## Ziel

Modell und MCP-Host erhalten jeweils eine eigene CI-, Artefakt- und Release-Pipeline. Jede CI-Pipeline prüft nur ihren Verantwortungsbereich. Die MCP-CI startet erst nach erfolgreicher Modell-CI, damit MCP-Integrationstests und das daraus gebaute MCP-Paket auf einem erfolgreich geprüften Modellstand basieren.

## Ansätze

- **Gemeinsame Modell-CI als Voraussetzung für MCP (gewählt):** Die Modell-CI prüft das LikeC4-Projekt. Die MCP-CI wird nach erfolgreichem Modell-CI-Lauf für denselben Commit gestartet und prüft den MCP-Host samt Paketierungs-/Integrationstests. Das hält die Prüfungen getrennt und stellt zugleich die Modellbasis sicher.
- **Unabhängige CI-Pipelines:** Modell und MCP laufen parallel bzw. unabhängig. Das wäre schneller entkoppelt, könnte aber MCP-Integrationstests gegen einen nicht erfolgreich geprüften Modellstand ausführen.
- **Gemeinsame CI mit beiden Prüfungen:** Weniger Pipeline-Ressourcen, aber die Verantwortlichkeiten und Fehlerursachen blieben vermischt; widerspricht der gewünschten Trennung.

## Struktur

- Site-Dateien unter `models/pipelines/` und Azure-Pipeline-Namen: `Continous_Integration_Site.yml` / `Continous_Integration_Site`, `Create_Artifacts_Site.yml` / `Create_Artifacts_Site`, `Release_Site.yml` / `Release_Site`.
- MCP-Dateien unter `sources/mcp-host/pipelines/` und Azure-Pipeline-Namen: `Continous_Integration_Mcp.yml` / `Continous_Integration_Mcp`, `Create_Artifacts_Mcp.yml` / `Create_Artifacts_Mcp`, `Release_Mcp.yml` / `Release_Mcp`.
- Modell-CI führt ausschließlich Modellvalidierung, Formatprüfung, Modelltests und strikte Prüfung offener Werte aus. Der Website-Build liegt in der Modell-Artefaktpipeline.
- MCP-CI wird durch erfolgreiche Modell-CI für `main` ausgelöst, muss denselben `sourceCommit` verwenden und führt ausschließlich MCP-Host-Tests aus.
- `Create_Artifacts_Site` konsumiert den erfolgreichen `Continous_Integration_Site`-Lauf, baut dessen exakten Commit und veröffentlicht das Site-ZIP als `drmuellers-cloud-site`.
- `Create_Artifacts_Mcp` konsumiert den erfolgreichen `Continous_Integration_Mcp`-Lauf, baut dessen exakten Commit und veröffentlicht das MCP-ZIP als `drmuellers-cloud-mcp`. Die Paket-Revision und der ZIP-Dateiname verwenden `resources.pipeline.mcpCi.sourceCommit`. Tests laufen nur in der MCP-CI; der Paketierer installiert die benötigten Runtime-Abhängigkeiten.
- `Release_Site` und `Release_Mcp` werden jeweils vom passenden Artefaktlauf ausgelöst und laden das Artefakt dieses Pipeline-Runs, nicht einen unabhängig ausgewählten neuesten Build. Beide deployen ohne erneuten Build.
- Die Site behält ihr bestehendes Artefakt und Deployziel. MCP-ZIP-Layout, Revisionstransparenz, App-Service-Konfiguration und Startkommando `npm --prefix mcp-host start` bleiben unverändert.
- Die Azure-DevOps-Pipeline-Definitionen müssen passend zu den Pipeline-Resource-`source`-Werten mit den oben genannten Namen registriert sein.

## Nicht-Ziele und Grenzen

- Keine Änderungen an Azure-Ressourcen oder tatsächliche Deployments.
- Kein Terraform-Lauf.
- Keine npm-Workspaces und kein Root-`package.json`.

## Akzeptanz

- Sechs klar getrennte Pipeline-Dateien bilden die beiden CI → Artefakt → Release-Ketten ab.
- Modell-CI enthält keine MCP-Schritte und MCP-CI keine Modellprüfschritte.
- Pipeline-Completion-Trigger und Commit-Zuordnung verhindern, dass ein Release ein anderes als das geprüfte Artefakt verwendet.
- Modell- und MCP-Test-Suites prüfen die neuen Pipelinepfade und bleiben grün.
