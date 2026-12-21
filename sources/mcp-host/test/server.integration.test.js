import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import { after, test } from 'node:test'
import { startHost } from '../src/server.js'

let host
const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../../../models')

after(async () => host?.close())

test('serves the real LikeC4 MCP through the authenticated read-only proxy', async () => {
  const childPort = await getAvailablePort()
  host = await startHost({
    env: { ...process.env, MCP_API_KEY: 'integration-test-key', PORT: '0', LIKEC4_PORT: String(childPort) },
    rootDirectory: repositoryRoot,
    readinessTimeoutMs: 30_000,
    hostName: '127.0.0.1',
  })

  const endpoint = `http://127.0.0.1:${host.server.address().port}/mcp`
  const unauthorized = await fetch(endpoint, { method: 'POST', body: '{}' })
  assert.equal(unauthorized.status, 401)

  const initialize = await fetch(endpoint, {
    method: 'POST',
    headers: mcpHeaders(),
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: {
        protocolVersion: '2025-03-26',
        capabilities: {},
        clientInfo: { name: 'integration-test', version: '1.0.0' },
      },
    }),
  })
  assert.equal(initialize.status, 200)
  assert.equal(initialize.headers.get('content-type')?.includes('text/event-stream'), true)
  const initializationPayload = await readMcpPayload(initialize.clone())
  assert.equal(initializationPayload.result.serverInfo.name, 'LikeC4')
  await initialize.body?.cancel()

  const toolsResponse = await fetch(endpoint, {
    method: 'POST',
    headers: mcpHeaders(),
    body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list' }),
  })
  assert.equal(toolsResponse.status, 200)
  const payload = await readMcpPayload(toolsResponse)
  const toolNames = payload.result.tools.map(tool => tool.name)
  assert.ok(toolNames.includes('read-element'))
  assert.ok(toolNames.includes('preview-view'))
  assert.ok(!toolNames.includes('apply-semantic-layout'))

  const mutation = await fetch(endpoint, {
    method: 'POST',
    headers: mcpHeaders(),
    body: JSON.stringify({
      jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'apply-semantic-layout', arguments: {} },
    }),
  })
  assert.equal(mutation.status, 403)
})

function mcpHeaders() {
  return {
    authorization: 'Bearer integration-test-key',
    accept: 'application/json, text/event-stream',
    'content-type': 'application/json',
    'mcp-protocol-version': '2025-03-26',
  }
}

async function getAvailablePort() {
  const server = createServer()
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const { port } = server.address()
  await new Promise((resolveClose, reject) => server.close(error => error ? reject(error) : resolveClose()))
  return port
}

async function readMcpPayload(response) {
  if (response.headers.get('content-type')?.includes('application/json')) return response.json()
  const text = await response.text()
  const data = text.split(/\r?\n/).find(line => line.startsWith('data: '))
  assert.ok(data, `Expected MCP data event, got: ${text}`)
  return JSON.parse(data.slice(6))
}
