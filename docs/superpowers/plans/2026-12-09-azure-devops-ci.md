# Azure DevOps CI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an Azure DevOps pipeline that runs each project check separately on pushes to `main` and fails the run when any check fails.

**Architecture:** Create one YAML pipeline under `pipelines/`. Use a Microsoft-hosted Ubuntu agent, pin Node.js to the documented project version, install via `npm ci`, then run validation, formatting, tests, strict open-data check and build as ordered individual steps. Do not publish or deploy artifacts.

**Tech Stack:** Azure DevOps Pipelines YAML, Node.js 22.23.3, npm.

**Spec:** `docs/superpowers/specs/2026-12-09-azure-devops-ci-design.md`

## Global Constraints

- Trigger only on pushes to `main`; no PR or other branch triggers.
- Use Node.js 22.23.3.
- Run `npm ci` before validation.
- Run `npm run validate`, `npm run format:check`, `npm test`, `npm run offen -- --strikt`, and `npm run build` in separate sequential steps.
- Stop on failed steps using normal Azure Pipelines failure behavior; do not use `continueOnError`.
- Do not deploy or publish build output.

## Review Focus

- Pipeline accidentally runs on PRs or other branches; inspect trigger and PR trigger declarations.
- A check failure does not fail the job; verify no `continueOnError` or error-swallowing shell behavior is configured.
- Dependency install is omitted or steps run out of order; verify `npm ci` precedes every check.
- Strict open-data validation is replaced with the non-strict command; verify the exact `npm run offen -- --strikt` invocation.
- Node runtime drifts below the repository's declared minimum; verify the exact 22.23.3 pin.

---

### Task 1: Add the Azure DevOps validation pipeline

**Files:**
- Create: `pipelines/azure-pipelines.yml`

**Interfaces:**
- Consumes: the package scripts in `package.json` and the Node.js requirement in `README.md`.
- Produces: a push-to-main pipeline with seven sequential script tasks: install Node, `npm ci`, validate, format check, tests, strict open-data check, and build.

- [ ] Create the pipeline YAML with trigger restricted to `main`, a Microsoft-hosted Ubuntu image, and the specified Node.js version.
- [ ] Add `npm ci`, followed by each of the five project checks as a separate script task, in the order specified above.
- [ ] Review the YAML for trigger scope, step ordering and fail-fast defaults; confirm no deployment or artifact-publishing task exists.
- [ ] Run `npm run check` locally to confirm the commands named by the YAML all pass against the current project.
