# Repository Responsibility Layout Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reorganize the repository into `models/`, `sources/`, and `pipelines/` without a root npm package, while preserving model behavior, CI, static-site output, and the deployed MCP package contract.

**Architecture:** Move the LikeC4 project into `models/` as an independent npm project and move the MCP project into `sources/mcp-host/` as a second independent npm project. Keep pipeline YAML and Terraform under `pipelines/`. Update scripts, docs, tests, and CI to use explicit project roots; the MCP packager maps canonical source folders into the existing App Service ZIP layout.

**Tech Stack:** Node.js 22.23.3, LikeC4 1.61.1, Vitest 3.2.7, Node `node:test`, Azure DevOps YAML, Terraform AzureRM.

**Spec:** `docs/superpowers/specs/2026-12-20-repository-layout-design.md`

## Global Constraints

- The repository root has no `package.json` or `package-lock.json`.
- LikeC4 configuration, model, views, assets, model tests, model scripts, and model documentation live under `models/`.
- The MCP application lives under `sources/mcp-host/` with an independent manifest and lockfile.
- Pipelines and Terraform live under `pipelines/`, with Terraform under `pipelines/terraform/`.
- LikeC4 remains pinned to `1.61.1`; MCP host Node engine remains `>=22.23.3`.
- The Azure App Service ZIP root stays a LikeC4 workspace; its `mcp-host/` child and startup command `npm --prefix mcp-host start` stay unchanged.
- Preserve the Static Web Apps ZIP contents and release target.
- Preserve Terraform resource definitions, backend configuration, and state key `tf/terraform.tfstate`; Terraform remains manual-only.
- Do not rewrite the prior MCP design/plan history; this layout spec supersedes their old source-path references.

## Review Focus

- LikeC4 project loaded from the relocated `models/` root: run validation, view/model tests, scripts, and build from that project root.
- App Service runtime package assembled from two new canonical source locations: package test and packaged-host smoke test verify runtime paths/config/image alias and startup contract.
- Static artifact equivalence after build moves to `models/dist/`: assert archive root semantics remain the static site root and release still consumes the same artifact name.
- Terraform state safety after directory move: assert backend key/resource configuration remains unchanged and new state/plan paths are ignored.
- No accidental root npm project or stale source-path references: assert root manifests are absent and search active docs/pipelines/config for old paths.

---

### Task 1: Move the LikeC4 Project into `models/`

**Files:**
- Move: root `package.json` and `package-lock.json` to `models/`
- Move: `likec4.config.json`, `likec4.app.config.ts`, `likec4.customization.tsx`, `model/`, `views/`, `assets/`, `test/`, and model `scripts/` to `models/`
- Move: `docs/inventar.md` to `models/docs/inventar.md`
- Modify: `models/package.json`, `models/likec4.config.json`, `models/test/helpers.ts`, `models/scripts/katalog.ts`, `models/scripts/offen.ts`, and model tests

**Interfaces:**
- Produces an independent LikeC4 npm project rooted at `models/`.
- Model commands run as `npm --prefix models <script>` from repository root or from inside `models/`.
- The model package's `build` script outputs to `models/dist/`.

- [ ] **Step 1: Update path-sensitive tests first.** Change fixture tests to expect `models/` as repository/model root and inventory tests to load `models/docs/inventar.md`; before moving the package, run the current root `npm test` and verify the revised tests fail because the new paths do not exist yet.
- [ ] **Step 2: Move the model project and its npm manifest/lockfile** into `models/`, keeping package name, dependency versions, and scripts unchanged except where a path/output argument must become relative to the model project root.
- [ ] **Step 3: Update path resolution** in fixture helpers and scripts to derive `models/` from module location, not the repository root or current working directory. Keep temporary fixture workspaces self-contained.
- [ ] **Step 4: Run model checks from the new root:** `npm ci --prefix models`, then `npm --prefix models run validate`, `npm --prefix models run format:check`, `npm --prefix models test`, `npm --prefix models run offen -- --strikt`, and `npm --prefix models run build`; expect all existing tests and LikeC4 checks to pass.

### Task 2: Relocate the MCP Application and Preserve Its Deployment ZIP

**Files:**
- Move: `mcp-host/` to `sources/mcp-host/`
- Modify: `sources/mcp-host/scripts/package.mjs`, package tests, integration tests, and host README

**Interfaces:**
- MCP host remains an independent npm project at `sources/mcp-host/`.
- The package builder accepts repository root, an output directory, and validated revision; reads model inputs from `models/` and host files from `sources/mcp-host/`.
- Its output remains: LikeC4 config/model/views/assets at ZIP root, `mcp-host/` host runtime below it, `revision.json`, and production dependencies.
- App Service startup remains `npm --prefix mcp-host start` inside the deployment ZIP.

- [ ] **Step 1: Update package and integration tests first** to derive repository root relative to each test module and expect source host under `sources/mcp-host/`, while asserting the package ZIP layout stays as specified; run the affected tests and verify they fail against current paths.
- [ ] **Step 2: Move the MCP project** under `sources/mcp-host/`, retaining its package versions, lockfile, HTTP proxy behavior, tests, and README.
- [ ] **Step 3: Update package assembly** to copy LikeC4 config/model/views/assets from `models/` and MCP runtime files/dependencies from `sources/mcp-host/`, while emitting the unchanged runtime ZIP layout and stripping source-only tests/scripts.
- [ ] **Step 4: Run the MCP suite from its actual project directory:** `npm ci --prefix sources/mcp-host` and `npm --prefix sources/mcp-host test`; expect proxy, lifecycle, package, and real LikeC4 integration tests to pass.
- [ ] **Step 5: Run the package-builder integration test** and verify a packaged host starts against the packaged LikeC4 workspace and the `@/M.png` alias resolves.

### Task 3: Move Pipelines and Terraform under `pipelines/`

**Files:**
- Move: `infra/terraform/` to `pipelines/terraform/`
- Modify: all four pipeline YAML files under `pipelines/`
- Modify: `.gitignore`

**Interfaces:**
- CI runs model commands with `workingDirectory: models` and MCP tests/package steps from `sources/mcp-host/` with repository root explicitly supplied where needed.
- Static artifact pipeline archives `models/dist/` contents to the existing `drmuellers-cloud-site` artifact.
- MCP App Service pipeline continues to compare `Build.SourceVersion` to `resources.pipeline.modelCi.sourceCommit`, package the same commit, and keep the existing App Service ZIP/startup contract.
- Terraform backend configuration and state key are byte-for-byte unchanged after the move.

- [ ] **Step 1: Add path-contract assertions** to pipeline/package tests for model working directory, `models/dist/`, MCP source directory, commit equality via `sourceCommit`, preserved artifact name, and unchanged App Service startup command; verify they fail before YAML updates.
- [ ] **Step 2: Move Terraform** into `pipelines/terraform/` and update `.gitignore` patterns for `.terraform/`, state, and plan files under the new path. Verify backend block, resource definitions, and state key remain unchanged.
- [ ] **Step 3: Update CI and static artifact YAML** to install/build the model npm project from `models/`, archive `models/dist/`, and continue publishing artifact `drmuellers-cloud-site` without changing the release target.
- [ ] **Step 4: Update MCP pipeline YAML** to use `sources/mcp-host/` for install/tests and the relocated packager while retaining the validated `sourceCommit`, Azure service connection/resource settings, package filename pattern, and startup command.
- [ ] **Step 5: Validate Terraform safety** with a textual comparison of old/new backend/resource configuration and `git check-ignore` probes for new `.terraform`, `terraform.tfstate`, and `.tfplan` paths; do not run `terraform init`, `plan`, or `apply`.

### Task 4: Update Repository Documentation and Final Verification

**Files:**
- Modify: root `README.md`, root `AGENTS.md`
- Create: `models/README.md` from existing model-specific instructions, updated for `models/` commands
- Modify: `sources/mcp-host/README.md`
- Leave: `docs/superpowers/specs/` and `docs/superpowers/plans/` at root as engineering history

**Interfaces:**
- Root README describes the three top-level areas and links to model and MCP guides.
- Root AGENTS gives repository-wide boundaries and points model conventions to `models/AGENTS.md` or `models/README.md`; model-specific instructions move with the project.
- No root npm install/test/build commands are documented; commands use `npm --prefix models ...` and `npm --prefix sources/mcp-host ...`.

- [ ] **Step 1: Update documentation and agent instructions** to distinguish canonical source layout from the intentionally normalized App Service ZIP layout.
- [ ] **Step 2: Search active source/configuration/docs for stale canonical paths** (`mcp-host/` as a source directory, root `model/`, root `views/`, root `test/`, root `scripts/`, `infra/terraform/`, root `dist/`) and update those references. Explicitly preserve the deployment ZIP's child `mcp-host/` and `npm --prefix mcp-host start`; historical MCP design/plan records may be left unchanged as specified.
- [ ] **Step 3: Assert repository root has no npm manifests** and confirm `models/package.json` and `sources/mcp-host/package.json` plus their lockfiles exist.
- [ ] **Step 4: Run complete checks sequentially:** model validation/format/tests/strict-open/build; MCP Node tests and package test; root `git diff --check`. Confirm the static ZIP root and App Service ZIP contract match the design.
- [ ] **Step 5: Perform a final independent code review** focusing on moved paths, release artifact equivalence, app startup/package root, Terraform state safety, and absence of root npm manifests.
