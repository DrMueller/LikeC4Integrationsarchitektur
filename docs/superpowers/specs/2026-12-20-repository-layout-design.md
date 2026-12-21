# Repository Layout Separation Design

## Intent

Group repository contents by responsibility so the LikeC4 model, application source, and pipeline/infrastructure code have clear boundaries. The root must not contain a `package.json`; the model and MCP host are separate npm projects with independent manifests and lockfiles.

## Goals

- Put all LikeC4 project inputs and model-specific tooling under `models/`.
- Put the MCP host and its own runtime/test dependencies under `sources/mcp-host/`.
- Keep Azure pipeline definitions and Terraform infrastructure together under `pipelines/`.
- Preserve existing local workflows through explicit directory-scoped commands in documentation and CI, not a root npm facade.
- Preserve deployed service behavior and the static website artifact while changing source layout.

## Non-goals

- Change the LikeC4 model, element IDs, views, interface IDs, validation conventions, or published diagrams.
- Change LikeC4, Node.js, Vitest, or MCP runtime versions.
- Merge the model and MCP host into one npm project or configure npm workspaces.
- Provision Azure resources, change secrets, or deploy as part of this reorganization.

## Anti-goals

- Do not leave duplicate model, source, pipeline, or Terraform trees behind after the move.
- Do not add a root `package.json` or `package-lock.json`.
- Do not make the MCP host depend on the caller's current working directory to locate the model.
- Do not alter the deployment ZIP's effective runtime layout unless startup and packaging are updated together.

## Current State

- LikeC4 configuration and application customization are at the repository root; model, views, assets, tests, and scripts are separate top-level directories.
- The root npm project owns LikeC4/Vitest dependencies and scripts for checking, building, catalog generation, and open-value reporting.
- `mcp-host/` is an independent npm project with its own lockfile and Node tests.
- Azure pipeline YAML and Terraform currently share `pipelines/` and `infra/terraform/` respectively.
- Root README documents both the model conventions and repository workflows.
- The MCP package assembly currently copies the model plus a normalized `mcp-host/` runtime tree into the App Service ZIP. That deployment artifact layout is separate from the canonical source layout and must remain deliberate.

## Chosen Structure

```text
models/
  likec4.config.json
  likec4.app.config.ts
  likec4.customization.tsx
  package.json
  package-lock.json
  model/
  views/
  assets/
  test/
  scripts/
  docs/
    inventar.md
    schnittstellenkatalog.md  # generated when present

sources/
  mcp-host/
    package.json
    package-lock.json
    src/
    test/
    scripts/
    README.md

pipelines/
  Continous_Integration.yml
  Create_Artifacts.yml
  Release.yml
  Mcp_AppService.yml
  terraform/
    ... existing Terraform configuration and documentation ...

README.md
AGENTS.md
.gitignore
docs/
  superpowers/
    ... engineering design and plan documents ...
```

No root npm package is retained. The model README becomes the detailed LikeC4/model workflow guide; the root README gives the three-part repository map and entry commands.

## Approaches

- **Three responsibility roots (chosen):** `models/`, `sources/`, and `pipelines/`; Terraform is nested under `pipelines/terraform/`. This matches the user's requested grouping, keeps each npm project independent, and makes ownership clear. It requires updating CI paths and the MCP packager's source-to-deployment mapping.
- **Keep Terraform at `infra/terraform/`:** fewer Terraform path changes, but creates a fourth top-level concern and weakens the requested three-area layout.
- **npm workspaces:** centralizes install/lock management, but requires a root package manifest and couples otherwise independent model and MCP dependency graphs; it conflicts with the explicit no-root-package requirement.

## Path and Workflow Decisions

- Move the current root `package.json` and lockfile into `models/`. Model commands run with `npm --prefix models ...`; no root aliases are added.
- Move LikeC4 config, app config, customization, `model/`, `views/`, `assets/`, `test/`, and model scripts under `models/`. The LikeC4 project root becomes `models/`; fixture exclusions and helper paths remain relative to that project root.
- Move `docs/inventar.md` and generated model catalog output under `models/docs/`. Keep repository-level design/plan documents under root `docs/superpowers/` because they describe engineering work, not model input.
- Move the complete MCP host from `mcp-host/` to `sources/mcp-host/`, preserving its own package and lock. MCP integration tests resolve `models/` by path relative to the test module, not by `process.cwd()`.
- Move Terraform from `infra/terraform/` to `pipelines/terraform/`. Existing Terraform state key and resource definitions stay unchanged; documentation paths are updated.
- CI runs model commands with `workingDirectory: models`; MCP host test/package steps use `sources/mcp-host` and the repository root explicitly.
- Static-site build output is `models/dist/`; its artifact pipeline archives that directory and the release pipeline continues to deploy the same static-site artifact to the existing Static Web App.
- The MCP source packager receives repository root and validated `sourceCommit`, reads model files from `models/` and host files from `sources/mcp-host/`, then assembles the existing App Service ZIP runtime layout intentionally. The running host locates the packaged model root deterministically, independent of App Service's working directory.
- Preserve the current App Service runtime ZIP contract: the archive root is a LikeC4 workspace containing `likec4.config.json`, `model/`, `views/`, and `assets/`; a child `mcp-host/` directory contains the host manifest, lockfile, `src/`, production dependencies, and `revision.json`. Keep the App Service startup command `npm --prefix mcp-host start`. Only canonical repository source paths move; the deployed ZIP layout does not.
- Root `README.md`, `AGENTS.md`, `.gitignore`, pipeline YAML, tests, package scripts, packaging tests, MCP documentation, and Terraform documentation are updated for the new canonical paths.
- Update `.gitignore` Terraform exclusions for `pipelines/terraform/`. Preserve the existing backend configuration, state key, resource names, and manual-only management model.
- Keep the prior MCP design and implementation plan as historical records; this layout design supersedes their source-path references. Functional requirements remain unchanged.

## Validation

- Confirm the root has no `package.json` or `package-lock.json`.
- Run model validation, format check, Vitest, strict open-value check, and static build from `models/`.
- Run MCP host tests from `sources/mcp-host/`, including its real LikeC4 MCP integration test and package assembly test.
- Inspect the generated MCP deployment package to verify the unchanged runtime shape: model config, DSL sources, views, and assets at ZIP root; host under `mcp-host/`; production dependencies and validated revision included; tests and packaging source excluded. Start the packaged host against that workspace and verify the image alias resolves to `assets/M.png`.
- Validate pipeline paths and commit identity references statically. Existing static artifact contents and release target must remain unchanged.
- Verify Terraform backend settings and state key are byte-for-byte unchanged by the move and Git ignores local `.terraform`, state, and plan files under `pipelines/terraform/`.
- If Azure credentials/resources are unavailable, report the hosted deployment smoke test as not run; do not claim remote deployment validation.

## Builder Decisions

- Keep `dist/` inside `models/` and ensure ignore rules cover it at any depth.
- Preserve the current model package scripts and dependency versions exactly while relocating them.
