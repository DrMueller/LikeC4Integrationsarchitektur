import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { afterEach, beforeEach, test } from 'node:test'
import { createProxyServer } from '../src/proxy.js'

const apiKey = 'key+/=_-'
let upstream
let proxy
let upstreamUrl
let proxyUrl
let requests

beforeEach(async () => {
  requests = []
  upstream = createServer(async (request, response) => {
    requests.push(request)
    let body
    try {
      body = await readBody(request)
    } catch (error) {
      if (request.aborted) return
      throw error
    }
    const parsed = body.length ? JSON.parse(body) : undefined

    if (request.headers.accept?.includes('text/event-stream') && parsed?.method === 'tools/list') {
      response.setHeader('content-type', 'text/event-stream')
      const event = `event: message\ndata: ${JSON.stringify({
        jsonrpc: '2.0',
        id: parsed.id,
        result: { tools: [
          { name: 'read-element' },
          { name: 'apply-semantic-layout' },
        ] },
      })}\n\n`
      if (request.headers['x-representation-headers'] === 'true') {
        response.setHeader('content-length', Buffer.byteLength(event))
        response.setHeader('content-encoding', 'identity')
      }
      response.write(event)
      if (request.headers['x-hold-open'] === 'true') return
      response.end()
      return
    }

    if (parsed?.method === 'tools/list') {
      response.setHeader('content-type', 'application/json')
      if (request.headers['x-accept-fallback'] === 'true') {
        response.removeHeader('content-type')
        response.setHeader('content-type', 'text/event-stream')
        response.end(`event: message\ndata: ${JSON.stringify({
          jsonrpc: '2.0',
          id: parsed.id,
          result: { tools: [
            { name: 'read-element' },
            { name: 'apply-semantic-layout' },
          ] },
        })}\n\n`)
        return
      }
      response.end(JSON.stringify({
        jsonrpc: '2.0',
        id: parsed.id,
        result: { tools: [
          { name: 'read-element' },
          { name: 'apply-semantic-layout' },
          { name: 'future-write-tool' },
        ] },
      }))
      return
    }

    if (parsed?.method === 'tools/call') {
      response.setHeader('content-type', 'application/json')
      response.end(JSON.stringify({ jsonrpc: '2.0', id: parsed.id, result: { content: [] } }))
      return
    }

    if (parsed?.method === 'notifications/initialized') {
      response.writeHead(202, { 'mcp-session-id': 'session-123' })
      response.end()
      return
    }

    response.writeHead(200, {
      'content-type': 'text/event-stream',
      'mcp-session-id': 'session-stream',
      'mcp-protocol-version': '2025-03-26',
      'access-control-allow-origin': '*',
    })
    response.write('event: message\ndata: {"jsonrpc":"2.0","id":1,"result":{}}\n\n')
    if (request.headers['x-hold-open'] === 'true') return
    response.end()
  })
  upstream.listen(0, '127.0.0.1')
  await once(upstream, 'listening')
  upstreamUrl = `http://127.0.0.1:${upstream.address().port}/mcp`

  proxy = createProxyServer({ apiKey, upstreamUrl, maxRequestBytes: 1024 })
  proxy.listen(0, '127.0.0.1')
  await once(proxy, 'listening')
  proxyUrl = `http://127.0.0.1:${proxy.address().port}`
})

afterEach(async () => {
  await Promise.all([closeServer(proxy), closeServer(upstream)])
})

test('rejects missing and invalid bearer keys without forwarding', async () => {
  const missing = await fetch(`${proxyUrl}/mcp`, { method: 'POST', body: '{}' })
  const invalid = await fetch(`${proxyUrl}/mcp`, {
    method: 'POST',
    headers: { authorization: 'Bearer wrong' },
    body: '{}',
  })

  assert.equal(missing.status, 401)
  assert.equal(invalid.status, 401)
  assert.equal(requests.length, 0)
})

test('rejects malformed, repeated, and empty bearer authorization headers', async () => {
  for (const authorization of ['Bearer', `Bearer ${apiKey} extra`, `Basic ${apiKey}`, 'Bearer ']) {
    const response = await fetch(`${proxyUrl}/mcp`, {
      method: 'POST',
      headers: { authorization },
      body: '{}',
    })
    assert.equal(response.status, 401)
  }
  const repeated = await fetch(`${proxyUrl}/mcp`, {
    method: 'POST',
    headers: [['authorization', `Bearer ${apiKey}`], ['authorization', 'Bearer wrong']],
    body: '{}',
  })
  assert.equal(repeated.status, 401)
  assert.equal(requests.length, 0)
})

test('forwards authenticated requests and MCP session headers without forwarding the key', async () => {
  const response = await fetch(`${proxyUrl}/mcp?cursor=abc`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${apiKey}`,
      'content-type': 'application/json',
      'mcp-protocol-version': '2025-03-26',
    },
    body: JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }),
  })

  assert.equal(response.status, 202)
  assert.equal(response.headers.get('mcp-session-id'), 'session-123')
  assert.equal(requests.length, 1)
  assert.equal(requests[0].url, '/mcp?cursor=abc')
  assert.equal(requests[0].headers['mcp-protocol-version'], '2025-03-26')
  assert.equal(requests[0].headers.authorization, undefined)
})

test('filters tools/list to the reviewed read-only allowlist', async () => {
  const response = await mcpPost({ jsonrpc: '2.0', id: 1, method: 'tools/list' })
  const payload = await response.json()

  assert.deepEqual(payload.result.tools.map(tool => tool.name), ['read-element'])
})

test('filters tools/list when LikeC4 returns a finite SSE response', async () => {
  const response = await fetch(`${proxyUrl}/mcp`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${apiKey}`,
      accept: 'text/event-stream',
      'content-type': 'application/json',
      'x-accept-fallback': 'true',
    },
    body: JSON.stringify({ jsonrpc: '2.0', id: 8, method: 'tools/list' }),
  })

  const body = await response.text()
  assert.match(body, /read-element/)
  assert.doesNotMatch(body, /apply-semantic-layout/)
})

test('streams filtered tools/list SSE before the upstream stream closes', async () => {
  const controller = new AbortController()
  const response = await fetch(`${proxyUrl}/mcp`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${apiKey}`,
      accept: 'text/event-stream',
      'content-type': 'application/json',
      'x-hold-open': 'true',
    },
    body: JSON.stringify({ jsonrpc: '2.0', id: 9, method: 'tools/list' }),
    signal: controller.signal,
  })

  const reader = response.body.getReader()
  const firstChunk = await Promise.race([
    reader.read(),
    new Promise((_, reject) => setTimeout(() => reject(new Error('SSE chunk was not streamed')), 1000)),
  ])
  await reader.cancel()
  controller.abort()
  const text = new TextDecoder().decode(firstChunk.value)
  assert.match(text, /read-element/)
  assert.doesNotMatch(text, /apply-semantic-layout/)
  await new Promise(resolve => setTimeout(resolve, 25))
})

test('removes stale representation headers from filtered SSE responses', async () => {
  const response = await fetch(`${proxyUrl}/mcp`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${apiKey}`,
      accept: 'text/event-stream',
      'content-type': 'application/json',
      'x-representation-headers': 'true',
    },
    body: JSON.stringify({ jsonrpc: '2.0', id: 10, method: 'tools/list' }),
  })

  assert.equal(response.headers.get('content-length'), null)
  assert.equal(response.headers.get('content-encoding'), null)
  await response.body?.cancel()
})

test('denies mutation and unknown tool calls but forwards reviewed read calls', async () => {
  const mutation = await mcpPost({
    jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'apply-semantic-layout' },
  })
  const unknown = await mcpPost({
    jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'future-write-tool' },
  })
  const read = await mcpPost({
    jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'read-element' },
  })

  assert.equal(mutation.status, 403)
  assert.equal(unknown.status, 403)
  assert.equal(read.status, 200)
  assert.equal(requests.length, 1)
})

test('allows preview-view because it renders supplied DSL without saving it', async () => {
  const preview = await mcpPost({
    jsonrpc: '2.0', id: 7, method: 'tools/call', params: { name: 'preview-view' },
  })

  assert.equal(preview.status, 200)
  assert.equal(requests.length, 1)
})

test('rejects unknown routes and browser origins', async () => {
  const unknown = await fetch(`${proxyUrl}/other`, { headers: { authorization: `Bearer ${apiKey}` } })
  const browser = await fetch(`${proxyUrl}/mcp`, {
    method: 'POST',
    headers: { authorization: `Bearer ${apiKey}`, origin: 'https://untrusted.example' },
    body: '{}',
  })

  assert.equal(unknown.status, 404)
  assert.equal(browser.status, 403)
  assert.equal(requests.length, 0)
})

test('rejects requests over the configured size limit', async () => {
  const response = await fetch(`${proxyUrl}/mcp`, {
    method: 'POST',
    headers: { authorization: `Bearer ${apiKey}` },
    body: 'x'.repeat(1025),
  })

  assert.equal(response.status, 413)
  assert.equal(requests.length, 0)
})

test('streams SSE and preserves MCP headers without wildcard CORS', async () => {
  const response = await fetch(`${proxyUrl}/mcp`, {
    method: 'POST',
    headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 5, method: 'ping' }),
  })

  assert.equal(response.headers.get('content-type'), 'text/event-stream')
  assert.equal(response.headers.get('mcp-session-id'), 'session-stream')
  assert.equal(response.headers.get('mcp-protocol-version'), '2025-03-26')
  assert.equal(response.headers.get('access-control-allow-origin'), null)
  assert.match(await response.text(), /event: message/)
})

test('cancels the upstream stream when the client disconnects', async () => {
  const controller = new AbortController()
  const response = await fetch(`${proxyUrl}/mcp`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${apiKey}`,
      'content-type': 'application/json',
      'x-hold-open': 'true',
    },
    body: JSON.stringify({ jsonrpc: '2.0', id: 6, method: 'ping' }),
    signal: controller.signal,
  })

  await response.body.getReader().read()
  controller.abort()
  await new Promise(resolve => setTimeout(resolve, 25))

  assert.equal(requests.length, 1)
  assert.equal(requests[0].destroyed, true)
})

async function mcpPost(payload) {
  return fetch(`${proxyUrl}/mcp`, {
    method: 'POST',
    headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  })
}

async function readBody(request) {
  const chunks = []
  for await (const chunk of request) chunks.push(chunk)
  return Buffer.concat(chunks).toString()
}

async function closeServer(server) {
  if (!server?.listening) return
  server.closeAllConnections()
  await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()))
}
