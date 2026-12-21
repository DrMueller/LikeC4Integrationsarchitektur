# DrMuellers Cloud

Fiktives LikeC4-Architekturbeispiel mit einem optional gehosteten, schreibgeschützten MCP-Zugang.

## Bereiche

- [`models/`](models/README.md): LikeC4-Modell, Sichten, Modelltests und Modellscripts. Es ist ein eigenständiges npm-Projekt; es gibt kein npm-Projekt im Repository-Root.
- [`sources/mcp-host/`](sources/mcp-host/README.md): eigenständiger Node.js-Host mit API-Key-geschütztem LikeC4-MCP-Proxy.
- Site-Pipelines: [`models/pipelines/`](models/pipelines/).
- MCP-Pipelines: [`sources/mcp-host/pipelines/`](sources/mcp-host/pipelines/).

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

## Pipelines

- Site: `Continous_Integration_Site` → `Create_Artifacts_Site` → `Release_Site`.
- MCP: `Continous_Integration_Site` → `Continous_Integration_Mcp` → `Create_Artifacts_Mcp` → `Release_Mcp`.

Site und MCP verwenden jeweils eigene CI-, Artefakt- und Release-Pipelines. Die MCP-CI startet nach erfolgreicher Modell-CI. Artefakt- und Release-Pipelines bleiben an den jeweiligen validierten Commit gebunden.
