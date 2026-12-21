# Repository Agent Instructions

This repository contains three responsibility areas and has no root `package.json`:

- `models/` is the LikeC4 project. Model-specific conventions, workflows, scripts, and tests are documented in `models/README.md` and `models/test/`.
- `sources/mcp-host/` is an independent Node.js application for the hosted, read-only LikeC4 MCP proxy. Its own manifest and lockfile live there.
- `models/pipelines/` contains the Site CI, artifact, and release pipeline YAML files.
- `sources/mcp-host/pipelines/` contains the MCP CI, artifact, and release pipeline YAML files.

## Working Rules

- Preserve the separation between `models/` and `sources/`; do not add a root npm manifest or npm workspace.
- For model changes, read `models/README.md`, relevant files under `models/model/specifications/`, and existing model/tests before editing. Run model checks from the `models/` project (`npm --prefix models run check`).
- For MCP host changes, use the independent project (`npm --prefix sources/mcp-host test`) and keep its runtime package version aligned with LikeC4 `1.61.1`.
- The MCP package builder maps canonical sources under `models/` and `sources/mcp-host/` into a separate App Service ZIP layout. The LikeC4 config/model/views/assets are at ZIP root, while the host is under ZIP child `mcp-host/`. Preserve that runtime layout and the startup command `npm --prefix mcp-host start` inside the ZIP.
- The existing Static Web Apps artifact contains the contents of `models/dist/`; preserve its artifact name and release target.
- Keep pipeline responsibilities separate: Site CI validates/tests the model, while MCP CI validates/tests only the MCP host after successful Site CI. Artifact pipelines build and publish; release pipelines deploy only their corresponding pipeline artifact.
- Do not change Azure resources, publish, deploy, commit, or push unless explicitly requested.

## Verification

- Model project: run `npm --prefix models run check`; for a production static output also run `npm --prefix models run build`.
- MCP host: run `npm --prefix sources/mcp-host test`.
- Check repository changes with `git diff --check` and inspect `git status` before handoff.
