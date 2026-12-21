# Getrennte Modell- und MCP-Pipelines Implementierungsplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Je sechs getrennte Site- und MCP-CI-, Artefakt- und Release-Pipelines einrichten, die nur ihren jeweiligen Bereich prüfen und exakt passende Artefakte weiterreichen.

**Architecture:** Die Site-Kette bleibt Modell-CI → Site-Artefakt → Site-Release. Die MCP-CI wird nach erfolgreicher Modell-CI auf demselben Commit ausgelöst; MCP-Artefaktpipeline und Release konsumieren jeweils exakt den Lauf der vorhergehenden Pipeline. CI validiert/testet, Artefaktpipelines bauen, Releasepipelines deployen ohne Neubau.

**Tech Stack:** Azure Pipelines YAML, Node.js 22.23.3, npm, LikeC4 1.61.1, Node test runner, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-21-separated-model-mcp-pipelines-design.md`

## Global Constraints

- Site files: `models/pipelines/Continous_Integration_Site.yml`, `models/pipelines/Create_Artifacts_Site.yml`, `models/pipelines/Release_Site.yml`; registered pipeline names are `Continous_Integration_Site`, `Create_Artifacts_Site`, `Release_Site`.
- MCP files: `sources/mcp-host/pipelines/Continous_Integration_Mcp.yml`, `sources/mcp-host/pipelines/Create_Artifacts_Mcp.yml`, `sources/mcp-host/pipelines/Release_Mcp.yml`; registered pipeline names are `Continous_Integration_Mcp`, `Create_Artifacts_Mcp`, `Release_Mcp`.
- The MCP CI runs only after successful model CI on `main` and must check identical source commits.
- The MCP artifact is `drmuellers-cloud-mcp`; MCP revision metadata uses `resources.pipeline.mcpCi.sourceCommit`.
- Keep the Site artifact `drmuellers-cloud-site`, MCP ZIP runtime layout, `revision.json`, App Service settings, and startup command `npm --prefix mcp-host start`.
- No root `package.json`, Terraform execution, Azure resource changes, or actual deployments.

## Review Focus

- A pipeline-resource trigger could use a display/file name instead of the registered Azure pipeline name; tests must assert exact `source` values in every downstream resource.
- A downstream run could use a newer checkout than its triggering validated source; tests must assert commit equality checks in artifact-producing pipelines.
- A release could download an unrelated/latest artifact; tests must assert it downloads the named artifact from its triggering pipeline resource.
- MCP revision metadata could record the model CI SHA instead of the MCP CI SHA; tests must assert `MCP_SOURCE_REVISION` is populated from `mcpCi.sourceCommit`.
- CI responsibilities could cross over; tests must assert site CI has no MCP steps and MCP CI contains no model validation/build commands.

---

### Task 1: Split Site CI From Site Artifact Creation

**Files:**
- Rename: `pipelines/Continous_Integration.yml` to `models/pipelines/Continous_Integration_Site.yml`
- Rename: `pipelines/Create_Artifacts.yml` to `models/pipelines/Create_Artifacts_Site.yml`
- Move: `pipelines/Release_Site.yml` to `models/pipelines/Release_Site.yml`
- Modify: `models/test/pipelines.spec.ts`
- Modify: `models/test/layout.spec.ts`
- Modify: `README.md`

**Interfaces:**
- Produces registered pipeline names `Continous_Integration_Site` and `Create_Artifacts_Site`; the artifact pipeline resource `source` uses the former.
- Site CI runs only validate, format check, model tests, and strict open-value check. Site build and ZIP publication run only in Site artifact creation.

- [x] **Step 1: Update tests first** to read the renamed files, assert Site CI contains its four checks and does not build or reference MCP, and assert Site artifact creation references `Continous_Integration_Site`, builds from `models/`, and publishes `drmuellers-cloud-site`.
- [x] **Step 2: Run model pipeline tests to verify they fail** because renamed files and assertions are not yet satisfied.
- [x] **Step 3: Rename and update the Site pipeline YAML files** with the exact names, make the artifact pipeline resource refer to `Continous_Integration_Site`, and remove the build step from Site CI while retaining it in the artifact pipeline.
- [x] **Step 4: Update README pipeline references** to `Continous_Integration_Site` and `Create_Artifacts_Site`.
- [x] **Step 5: Run `npm test` from `models/`**; all model tests must pass.

### Task 2: Add MCP CI Triggered by Site Model CI

**Files:**
- Create: `sources/mcp-host/pipelines/Continous_Integration_Mcp.yml`
- Modify: `models/test/pipelines.spec.ts`
- Modify: `sources/mcp-host/test/package.test.js`
- Modify: `sources/mcp-host/README.md`

**Interfaces:**
- Produces registered pipeline name `Continous_Integration_Mcp`.
- Its `modelCi` resource source is `Continous_Integration_Site`; its completion trigger is restricted to `main`.
- The same-repository pipeline resource provides `resources.pipeline.modelCi.sourceCommit`; CI asserts it equals `Build.SourceVersion` and runs only `npm ci` and `npm test` in `sources/mcp-host/`.

- [x] **Step 1: Add failing contract assertions** for MCP CI trigger source/branch, commit equality, MCP-only test steps, Node version, and absence of model validation/build commands.
- [x] **Step 2: Run the targeted model and MCP pipeline contract tests**; confirm they fail because `Continous_Integration_Mcp.yml` does not yet exist.
- [x] **Step 3: Create `Continous_Integration_Mcp.yml`** with the exact model-CI completion trigger, commit guard, Node.js 22.23.3 setup, MCP `npm ci`, and MCP `npm test` only.
- [x] **Step 4: Document the MCP CI prerequisite** in `sources/mcp-host/README.md`.
- [x] **Step 5: Run `npm test` from `models/` and `sources/mcp-host/`**; both suites must pass.

### Task 3: Add Separate MCP Artifact Pipeline

**Files:**
- Create: `sources/mcp-host/pipelines/Create_Artifacts_Mcp.yml`
- Modify: `models/test/pipelines.spec.ts`
- Modify: `sources/mcp-host/test/package.test.js`
- Modify: `sources/mcp-host/README.md`

**Interfaces:**
- Produces registered pipeline name `Create_Artifacts_Mcp`, triggered by `Continous_Integration_Mcp` on `main`.
- Checkout must equal `resources.pipeline.mcpCi.sourceCommit`.
- Runs the package builder from repository root with `MCP_SOURCE_REVISION` set to `resources.pipeline.mcpCi.sourceCommit`, archives a ZIP named with that SHA, and publishes it as `drmuellers-cloud-mcp`.

- [x] **Step 1: Add failing contract assertions** for resource name/source/branch, exact source-commit guard, package script and environment, artifact name, and no test or deployment steps.
- [x] **Step 2: Run targeted pipeline contract tests**; confirm the new MCP artifact pipeline assertions fail before implementation.
- [x] **Step 3: Create `Create_Artifacts_Mcp.yml`** with checkout, source-commit equality guard, Node 22.23.3, source packager, SHA-stamped archive, and `drmuellers-cloud-mcp` publication. Do not duplicate MCP tests or install dev dependencies; the packager installs production dependencies in the ZIP.
- [x] **Step 4: Document MCP artifact production** in `sources/mcp-host/README.md`.
- [x] **Step 5: Run model and MCP test suites**; both must pass and the package integration test must confirm unchanged ZIP layout and revision metadata.

### Task 4: Make MCP Release Consume Only the MCP Artifact

**Files:**
- Rename: `pipelines/Release_MCP.yml` to `sources/mcp-host/pipelines/Release_Mcp.yml`
- Modify: `models/test/pipelines.spec.ts`
- Modify: `sources/mcp-host/test/package.test.js`
- Modify: `sources/mcp-host/README.md`

**Interfaces:**
- The release pipeline resource source is the registered pipeline name `Create_Artifacts_Mcp`, with a `main` completion trigger.
- It downloads artifact `drmuellers-cloud-mcp` from that resource, extracts its ZIP, and deploys that package; it does not checkout source, install dependencies, test, or rebuild.
- Preserve existing Azure service connection/resource values, App Service runtime and startup configuration, and `SCM_DO_BUILD_DURING_DEPLOYMENT=false`.

- [x] **Step 1: Update release contract tests first** to assert the `Create_Artifacts_Mcp` resource, named artifact download, archive extraction, deployment from extracted ZIP, and no checkout/build/test steps.
- [x] **Step 2: Run targeted pipeline contract tests**; confirm they fail against current `Release_MCP.yml`.
- [x] **Step 3: Rename and rewrite `Release_Mcp.yml`** as an artifact-only deploy pipeline preserving existing App Service configuration and startup command.
- [x] **Step 4: Update MCP deployment documentation** with the six-pipeline flow and exact filenames/names.
- [x] **Step 5: Run model and MCP suites**; both must pass.

### Task 5: Final Pipeline Contract Validation

**Files:**
- Verify: all six YAML files, `README.md`, `AGENTS.md`, `models/test/pipelines.spec.ts`, and `sources/mcp-host/test/package.test.js`.

- [x] **Step 1: Search active documentation/tests for stale pipeline names** `Continous_Integration`, `Create_Artifacts`, and `Mcp_AppService` and update any operational references.
- [x] **Step 2: Run `npm --prefix models run check`**; validation, formatting, all tests, and strict open-value check must pass.
- [x] **Step 3: Run `npm --prefix sources/mcp-host test`**; all MCP tests must pass.
- [x] **Step 4: Run `git diff --check` and inspect `git status --short --branch`**; confirm only intended pipeline, test, and documentation changes.
