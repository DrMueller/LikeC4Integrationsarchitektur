# Hosted LikeC4 MCP

This service exposes the repository's LikeC4 model to remote MCP clients through Azure App Service. The existing static LikeC4 website remains a separate deployment.

## Runtime

- Azure App Service: Linux, Node.js 22 runtime compatible with LikeC4's Node.js `>=22.23.3` requirement.
- Source project: this directory, `sources/mcp-host/`, with an independent npm lockfile.
- Local checks from the repository root: `npm --prefix sources/mcp-host ci` and `npm --prefix sources/mcp-host test`.
- Startup command inside the App Service ZIP: `npm --prefix mcp-host start`.
- Public routes: `https://<app-service-host>/mcp` and `https://<app-service-host>/health`.
- The MCP transport is Streamable HTTP. Configure clients to send `Authorization: Bearer <key>` on every MCP request.
- The service starts LikeC4 MCP 1.61.1 as a child process on port 33336. Only the proxy listens on App Service `PORT`.

## Provisioning

Provision a separate Linux Node.js App Service outside this application pipeline and configure its Node 22 runtime. The pipeline requires these Azure DevOps variables to be replaced/configured before use:

- `azureServiceConnection`: Azure Resource Manager service connection allowed to deploy to the MCP App Service.
- `appServiceName`: the dedicated MCP App Service name.
- `appServiceResourceGroup`: the resource group containing the MCP App Service.

Configure the App Service application setting `MCP_API_KEY` out of band. Use a high-entropy secret, preferably a Key Vault reference. Do not pass it through the deployment pipeline, package, URL, or logs. Configure one App Service instance; MCP sessions are in memory and clients must reconnect after restarts and deployments.

The API key is shared access, not user identity. Anyone holding it can read the published architecture model. To rotate it, update the App Service setting and update all client configurations. Rotation invalidates the previous key after the App Service restarts with the new setting.

## Deployment

The MCP pipelines live in `sources/mcp-host/pipelines/`. The chain is `Continous_Integration_Site` → `Continous_Integration_Mcp` → `Create_Artifacts_Mcp` → `Release_Mcp`. MCP CI runs after successful Site model CI, checks out the same commit, and runs the MCP-host tests. Artifact creation packages the host from `sources/mcp-host/` plus the model project from `models/`, installs production dependencies into the package, and publishes `drmuellers-cloud-mcp` as a revision-stamped ZIP. The package includes `revision.json` for traceability. In the ZIP, LikeC4 configuration/model/views/assets stay at the ZIP root and the host remains under `mcp-host/`, so the startup command is unchanged. Release downloads and deploys that artifact without rebuilding it.

App Service must not enable remote build for this package because the deployment artifact includes the production dependencies. The pipeline configures `SCM_DO_BUILD_DURING_DEPLOYMENT=false`.

## Client example

MCP clients that support Streamable HTTP and custom headers can use the endpoint in this shape:

```json
{
  "mcpServers": {
    "likec4": {
      "url": "https://<app-service-host>/mcp",
      "headers": {
        "Authorization": "Bearer <key>"
      }
    }
  }
}
```

Do not commit a real key into client configuration files shared with others.

## Read-only policy

Only reviewed LikeC4 read tools are advertised or callable. `apply-semantic-layout` and unknown tools are denied. `preview-view` is permitted because it renders supplied DSL without saving it. The proxy rejects browser-origin requests by default and does not expose LikeC4's wildcard CORS response header.

## Health

`GET /health` returns `200` with `ok` only after both the proxy and LikeC4 child are ready. It does not expose model data, process details, or the API key. MCP requests made before readiness receive `503`.
