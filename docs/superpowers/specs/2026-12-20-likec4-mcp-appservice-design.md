# Hosted LikeC4 MCP on Azure App Service

## Intent

Expose the existing LikeC4 architecture model to remote MCP clients through a small, read-only HTTP service hosted in Azure App Service. Clients authenticate with a shared API key. Keep the existing static diagram website and its deployment flow unchanged.

## Goals

- Provide a stable HTTPS MCP endpoint for clients that support Streamable HTTP and a configurable `Authorization: Bearer <key>` header.
- Validate the API key before forwarding any request to LikeC4.
- Keep the MCP host in a dedicated subdirectory of this repository, with its own deployment pipeline and App Service settings.
- Deploy the host and model from the same model-validated source revision.
- Keep LikeC4 pinned to the existing version, 1.61.1.

## Non-goals

- Add Entra ID, OAuth, per-user identity, or per-client keys.
- Allow MCP clients to edit model files or deploy model changes.
- Replace, proxy, or otherwise change the existing static LikeC4 site or Static Web Apps pipelines.
- Introduce .NET Aspire, containers, or API Management.

## Anti-goals

- Never expose the LikeC4 child server as a separately routed public endpoint that bypasses API-key validation.
- Never expose MCP tools that can change model files; deny unknown tools by default so a future LikeC4 tool cannot silently expand access.
- Never place the API key in source control, deployment artifacts, URLs, or logs.
- Do not use the mutable `main` branch at deployment time if it could differ from the revision that passed model validation.
- Do not buffer MCP event streams or strip protocol/session headers in the proxy.

## Constraints

- The repository is a Node.js/LikeC4 project with LikeC4 1.61.1 and Node.js 22.23.3 in its current CI workflow.
- The existing website is deployed as a static artifact to Azure Static Web Apps. It is not a suitable host for the persistent MCP process.
- LikeC4's HTTP MCP endpoint is Streamable HTTP at `/mcp` and its CLI provides an HTTP transport and configurable port, but no documented API-key option or bind-host option.
- The proxy therefore runs as the public Node.js process and starts LikeC4 MCP on a separate internal port. App Service routes public ingress only to the proxy's configured `PORT`; the LikeC4 port must not receive a public route. Verify this boundary in deployment smoke tests.
- Azure App Service supplies the listening port through `PORT`; the proxy must use it. The LikeC4 subprocess uses a distinct fixed port.
- The MCP endpoint must support the Streamable HTTP methods used by LikeC4 (`POST`, `GET`, and `DELETE`), preserve query strings and protocol/session headers, and stream responses such as SSE without buffering.

## Approaches

- **Direct Node proxy and LikeC4 subprocess in App Service (chosen):** the Node proxy validates the API key and forwards MCP traffic to the LikeC4 HTTP server on a separate port. This keeps the implementation in the repository's existing runtime and uses LikeC4's supported MCP implementation. It requires careful subprocess lifecycle and streaming handling.
- **Container Apps:** package the same processes as a container and deploy to Azure Container Apps. This gives explicit container boundaries but adds container build and hosting machinery for a small service.
- **Aspire orchestration:** introduce a .NET AppHost to coordinate the Node service and deployment. This adds a second runtime and toolchain without a current need for distributed local development.

The direct Node App Service approach was selected to minimize new infrastructure and keep hosting aligned with the repository's existing JavaScript toolchain.

## Design

- Add an isolated `mcp-host/` application containing the Node proxy, its own package manifest/lockfile, and a pinned runtime dependency on LikeC4 1.61.1. Do not add a nested LikeC4 project configuration; the packaged workspace must retain the existing root `likec4.config.json` and model/view sources.
- At startup, the host launches LikeC4 MCP in HTTP mode on a distinct internal port, explicitly using the packaged repository root as the LikeC4 workspace. It waits for the child's `/health` endpoint to become ready, then listens on `process.env.PORT` for public App Service traffic. The public `/health` returns success only when both proxy and child are ready. If the child exits, stop accepting traffic and fail/restart the host rather than silently serving an unavailable MCP endpoint. Gracefully stop the child when App Service shuts down.
- Expose the public MCP route at `/mcp` and a minimal health route at `/health`. Health checks must not reveal model data or secrets. Require the bearer key for every MCP request, reject missing/invalid keys before proxying, and never forward the external key to LikeC4.
- Enforce read-only behavior at the MCP protocol layer: filter `tools/list` so mutation tools are not advertised, reject `tools/call` for mutation tools (including LikeC4 1.61.1's `apply-semantic-layout`), and reject tool calls not in the reviewed read-only allowlist. `preview-view` may be allowed because it renders supplied DSL without saving it. Keep this policy covered by tests when the LikeC4 version changes.
- Stream request and response bodies end-to-end. Preserve MCP status codes, session/protocol/event headers, query strings, and disconnect cancellation. Do not enable response buffering or compression on the MCP route unless verified not to break SSE.
- Apply bounded request sizes and connection handling. Do not log authorization headers or MCP request bodies. Browser-origin access is denied by default: reject requests carrying an `Origin` header unless its origin is explicitly allowlisted, and do not pass through LikeC4's wildcard CORS response header. Only enable browser access if a specific client and origin are selected.
- Store the shared key as an Azure App Service application setting (prefer a Key Vault reference if one is already available). It is supplied outside source control and can be rotated by changing the setting and updating client configuration. The key grants access to the model for any holder; it is not user identity and cannot be individually revoked.
- Start with one App Service instance so in-memory MCP sessions remain local. App restarts or deployments invalidate sessions; clients must reconnect and initialize again. Do not scale out until session affinity or another session strategy is designed and tested.
- Create a separate MCP deployment pipeline. It consumes or checks out the exact source revision from the successful model CI run, installs the isolated host's locked dependencies, packages the host plus the existing root LikeC4 configuration, model, views, and referenced assets, and deploys that package to a separate Linux Node.js App Service. The existing Static Web Apps pipelines remain unchanged. Preserve the deployed source revision and package version for rollback.

## Acceptance criteria

- An unauthenticated or invalid-key MCP request receives `401` and is not forwarded.
- A configured MCP client can initialize, list LikeC4 tools, call a read tool, and close/reconnect over the deployed HTTPS endpoint.
- Streaming responses and MCP session/protocol headers work through the proxy; a disconnected client cancels its upstream request.
- The LikeC4 child port is not reachable through public App Service ingress.
- The health endpoint works without exposing the API key or model contents.
- The MCP tool list contains only reviewed read-only tools; calls to `apply-semantic-layout` and any unrecognized tool are rejected without changing repository files.
- The host artifact contains the model and LikeC4 runtime dependency from the same validated commit.
- API keys do not appear in repository files, artifacts, URLs, or logs.
- The existing static website build and deployment are unaffected.

## Builder decisions

- Select concrete request-size, idle-timeout, startup-readiness, and graceful-shutdown limits that fit App Service and the MCP client's streaming behavior; test SSE through the full hosted path.
- Configure the MCP App Service for a supported Node.js 22 runtime compatible with LikeC4 1.61.1's Node.js `>=22.23.3` requirement. Keep any runtime adjustment scoped to the MCP app unless a repository-wide CI change is separately approved.
- Configure the App Service, deployment credential/service connection, and initial key out of band; no secrets or subscription-specific identifiers belong in the repository.
- Add focused tests for API-key rejection, stream/header forwarding, client disconnects, subprocess readiness/failure, and graceful shutdown.
