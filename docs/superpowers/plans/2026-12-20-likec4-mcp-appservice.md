# Hosted LikeC4 MCP App Service Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Host a read-only, API-key-protected LikeC4 1.61.1 Streamable HTTP MCP endpoint in a separate Node.js Azure App Service while leaving the static website deployment unchanged.

**Architecture:** Add an isolated Node application under `mcp-host/`. It starts the existing LikeC4 CLI as a child process on a private app port, exposes `/mcp` through a bearer-key-checking streaming proxy, and packages the model sources from the repository root. Add a separate Azure DevOps pipeline that is triggered by successful model CI and deploys the same validated commit to a separately provisioned Linux Node App Service.

**Tech Stack:** Node.js 22, LikeC4 1.61.1, Node built-in HTTP/test APIs, Azure DevOps YAML, Azure App Service.

**Spec:** `docs/superpowers/specs/2026-12-20-likec4-mcp-appservice-design.md`

## Global Constraints

- Keep LikeC4 pinned to version `1.61.1`.
- Keep the MCP host under `mcp-host/` and do not add a nested LikeC4 configuration.
- Preserve the existing Static Web Apps pipelines and static website deployment unchanged.
- Use one shared bearer API key from an App Service application setting; never commit or log it.
- Public routes are `/mcp` and `/health`; validate the key on every MCP request.
- Keep only reviewed read-only LikeC4 tools callable; reject `apply-semantic-layout` and unknown tools.
- Preserve Streamable HTTP status, session/protocol/event headers, query strings, and streaming; cancel upstream on client disconnect.
- Package the host and model from the same commit that passed model validation.
- Start with one App Service instance; clients must reconnect after host restart/deployment.

## Review Focus

- Missing/incorrect bearer token, including key values with unusual characters: test exact header parsing and constant-time comparison behavior.
- MCP protocol requests using JSON or SSE responses: test tool-list filtering and call allowlisting without breaking event streams.
- Long-lived streams and disconnects: test headers/body streaming and cancellation without response buffering.
- LikeC4 child startup failure, early exit, and shutdown: test readiness gating and service failure behavior.
- Unknown routes, query strings, `Origin`, and malformed/oversized requests: test closed-by-default routing and origin/body-size policy.

---

### Task 1: API-Key MCP Proxy and Read-Only Protocol Policy

**Files:**
- Create: `mcp-host/package.json`
- Create: `mcp-host/package-lock.json`
- Create: `mcp-host/src/proxy.js`
- Create: `mcp-host/test/proxy.test.js`
- Modify: root `package.json` only if a convenient test script is needed; do not change existing scripts' behavior.

**Interfaces:**
- Produces `createProxyServer({ apiKey, upstreamUrl, maxRequestBytes })`, returning a Node HTTP server.
- Produces a named read-only tool allowlist in `mcp-host/src/proxy.js`; deny unknown tool names and `apply-semantic-layout`.
- Consumes an upstream LikeC4 MCP HTTP endpoint at `http://127.0.0.1:<port>/mcp`.

- [ ] **Step 1: Write failing tests** for `401` on missing/invalid bearer token; authenticated request forwarding; `tools/list` filtering; `tools/call` denial for `apply-semantic-layout` and unknown tools; preservation of safe read tool calls including read-only `preview-view`; rejection of unknown routes and unapproved `Origin`; request-size limit; request/response headers and query strings; streamed SSE response; cancellation after client disconnect.
- [ ] **Step 2: Run the focused Node test file** with `node --test mcp-host/test/proxy.test.js`; verify it fails because the proxy module is missing.
- [ ] **Step 3: Implement the HTTP proxy** using Node built-in APIs only. Validate `Authorization: Bearer` before proxying. Inspect JSON-RPC request envelopes to enforce the tool-call allowlist. Filter `tools/list` responses to the reviewed read-only tool set; buffer/transform only that response when required, while streaming all other response bodies. Strip unsafe hop-by-hop and external authorization headers; preserve MCP protocol/session/event headers. Deny `Origin` by default and remove upstream wildcard CORS headers.
- [ ] **Step 4: Run focused proxy tests** and verify all authorization, policy, protocol, streaming, disconnect, input-limit, and route tests pass.

### Task 2: App Service Host and LikeC4 Subprocess Lifecycle

**Files:**
- Create: `mcp-host/src/server.js`
- Create: `mcp-host/test/server.test.js`
- Modify: `mcp-host/package.json`
- Modify: `mcp-host/package-lock.json`

**Interfaces:**
- Consumes `createProxyServer` from Task 1.
- Produces a runnable entry point `node mcp-host/src/server.js`.
- Reads `MCP_API_KEY`, `PORT`, and optional `LIKEC4_PORT` from process environment; production requires `MCP_API_KEY` and `PORT`.

- [ ] **Step 1: Write failing lifecycle tests** for missing API key startup failure; spawning the pinned LikeC4 executable with the repository root as workspace and `--http --port <LIKEC4_PORT>`; readiness wait using child `/health`; public health success only when child is ready; refusal to serve MCP before readiness; child early-exit failure; graceful shutdown on termination signal.
- [ ] **Step 2: Run the focused server tests** with `node --test mcp-host/test/server.test.js`; verify failure before implementation.
- [ ] **Step 3: Implement startup and lifecycle management**. Resolve the repository root relative to the host directory, start the locally installed LikeC4 CLI from the isolated host dependency tree, poll `/health` with a bounded timeout, then listen on App Service `PORT`. Bind the proxy to the App Service interface and keep the LikeC4 subprocess on its distinct port. Stop readiness and terminate the host if the child exits; terminate the child during graceful shutdown with a bounded fallback.
- [ ] **Step 4: Run focused lifecycle tests** and verify startup, readiness, failure, health, and shutdown behavior.

### Task 3: Immutable Deployment Package and App Service Pipeline

**Files:**
- Create: `pipelines/Mcp_AppService.yml`
- Create: `mcp-host/scripts/package.mjs` if needed to assemble a deterministic package
- Create: `mcp-host/test/package.test.js` if packaging is scripted
- Modify: `mcp-host/package.json` and lockfile only if packaging scripts are needed

**Interfaces:**
- Consumes a successful model CI pipeline resource and its exact `sourceCommit` metadata.
- Produces an App Service deployment ZIP containing the host, production dependencies, root `likec4.config.json`, `model/`, `views/`, and referenced `assets/`.
- Uses an externally configured Azure DevOps service connection and App Service name; no subscription-specific values or credentials are committed.

- [ ] **Step 1: Write packaging assertions** (or a script-level test) verifying the package contains the host entry point, production LikeC4 dependency, root LikeC4 configuration, model, views, and assets, and excludes `node_modules` from the repository root, tests/fixtures, `.git`, secrets, and `dist/`.
- [ ] **Step 2: Run the packaging test** and verify it fails before the packaging implementation exists.
- [ ] **Step 3: Implement package assembly** so all runtime code and model sources come from the same validated CI revision. Preserve a revision manifest in the package for deployment traceability and rollback.
- [ ] **Step 4: Add a separate MCP pipeline** triggered by the successful model CI pipeline. Verify `Build.SourceVersion` matches `resources.pipeline.modelCi.sourceCommit`, build/test the host, package it, and deploy to a Linux Node.js App Service using the configured service connection. Set the supported Node.js 22 runtime and startup command. Keep the existing Static Web Apps pipeline files and artifacts unchanged.
- [ ] **Step 5: Review the pipeline statically** for exact-revision checkout, no inline secrets, independent App Service deployment, and no edits to the existing static-site pipeline behavior.

### Task 4: Host Operations Documentation and End-to-End Validation

**Files:**
- Create: `mcp-host/README.md`
- Modify: root `README.md` with a concise link/section only if appropriate.

**Interfaces:**
- Documents public MCP URL shape, API-key provisioning/rotation, App Service settings, client header configuration, health route, deployment and rollback.

- [ ] **Step 1: Document operator setup** including out-of-band App Service provisioning, `MCP_API_KEY` configuration/rotation, supported Node runtime, pipeline service connection, and a client example using the `/mcp` URL with a bearer header.
- [ ] **Step 2: Run Node tests** with `node --test mcp-host/test/*.test.js`.
- [ ] **Step 3: Run the repository's required model and website checks** with `npm run check` and `npm run build`; verify static site output and existing pipeline definitions remain unaffected.
- [ ] **Step 4: If Azure credentials and a provisioned App Service are available, deploy and smoke-test:** unauthenticated `401`, authenticated MCP initialize/tools/list/read call, SSE behavior, child-port isolation, health, and key absence from logs. If unavailable, report the deployment smoke test as an environment blocker rather than claiming it passed.
