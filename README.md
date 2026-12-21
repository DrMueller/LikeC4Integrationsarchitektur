# DrMuellers Cloud

Fiktives LikeC4-Architekturbeispiel mit einem optional gehosteten, schreibgeschützten MCP-Zugang.

## Bereiche

- [`models/`](models/README.md): LikeC4-Modell, Sichten, Modelltests und Modellscripts. Es ist ein eigenständiges npm-Projekt; es gibt kein npm-Projekt im Repository-Root.
- [`sources/mcp-host/`](sources/mcp-host/README.md): eigenständiger Node.js-Host mit API-Key-geschütztem LikeC4-MCP-Proxy.
- [`pipelines/`](pipelines/): Azure-Pipelines und Terraform-Konfiguration für die statische Website und den MCP-App-Service.

## Prüfen und bauen

Aus dem Repository-Root lassen sich die getrennten Pakete gezielt aufrufen:

```sh
npm --prefix models ci
npm --prefix models run check
npm --prefix models run offen -- --strikt
npm --prefix models start
npm --prefix models run build
npm --prefix sources/mcp-host ci
npm --prefix sources/mcp-host test
```

`npm start` funktioniert nur im Verzeichnis `models/`; vom Repository-Root aus muss es mit `--prefix models` aufgerufen werden, da es dort absichtlich keine `package.json` gibt.

Die statische Website wird aus `models/dist/` gebaut und weiterhin separat nach Azure Static Web Apps veröffentlicht. Der MCP-App-Service nutzt ein separates Paket, das Modell und Host aus demselben validierten Commit zusammenstellt.
