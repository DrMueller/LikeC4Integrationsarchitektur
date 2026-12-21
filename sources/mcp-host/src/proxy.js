import { createHash, timingSafeEqual } from 'node:crypto'
import { createServer } from 'node:http'
import { Readable } from 'node:stream'

export const READ_ONLY_TOOLS = new Set([
  'list-projects',
  'read-project-summary',
  'search-element',
  'read-element',
  'read-deployment',
  'read-view',
  'render-view',
  'preview-view',
  'find-relationships',
  'query-graph',
  'query-incomers-graph',
  'query-outgoers-graph',
  'query-by-metadata',
  'query-by-tags',
  'query-by-tag-pattern',
  'find-relationship-paths',
  'batch-read-elements',
  'subgraph-summary',
  'element-diff',
  'removal-impact',
  'list-diffs',
  'open-view',
])

const hopByHopHeaders = new Set([
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
])

export function createProxyServer({ apiKey, upstreamUrl, maxRequestBytes = 1_048_576, isReady = () => true }) {
  if (!apiKey) throw new Error('An API key is required')
  if (!upstreamUrl) throw new Error('An upstream URL is required')

  const expectedKeyHash = hash(apiKey)
  const upstreamBase = new URL(upstreamUrl)

  return createServer(async (request, response) => {
    const url = new URL(request.url, 'http://localhost')

    if (url.pathname === '/health' && request.method === 'GET') {
      response.writeHead(isReady() ? 200 : 503, { 'content-type': 'text/plain; charset=utf-8' })
      response.end(isReady() ? 'ok' : 'starting')
      return
    }

    if (!isReady()) {
      response.writeHead(503)
      response.end()
      return
    }

    if (url.pathname !== '/mcp') {
      response.writeHead(404)
      response.end()
      return
    }

    if (!isAuthorized(request.headers.authorization, expectedKeyHash)) {
      response.writeHead(401, { 'www-authenticate': 'Bearer' })
      response.end()
      return
    }

    if (request.headers.origin) {
      response.writeHead(403)
      response.end()
      return
    }

    if (!['GET', 'POST', 'DELETE'].includes(request.method)) {
      response.writeHead(405, { allow: 'GET, POST, DELETE' })
      response.end()
      return
    }

    let requestBody = Buffer.alloc(0)
    let rpcMessages
    if (request.method === 'POST') {
      try {
        requestBody = await readRequestBody(request, maxRequestBytes)
      } catch (error) {
        response.writeHead(error.code === 'TOO_LARGE' ? 413 : 400)
        response.end()
        return
      }

      try {
        rpcMessages = JSON.parse(requestBody.toString('utf8'))
      } catch {
        response.writeHead(400)
        response.end()
        return
      }

      if (containsDeniedToolCall(rpcMessages)) {
        response.writeHead(403, { 'content-type': 'application/json' })
        response.end(JSON.stringify({ error: 'Tool is not available through the read-only MCP endpoint' }))
        return
      }
    }

    const controller = new AbortController()
    const cancelUpstream = () => controller.abort()
    response.on('close', () => {
      if (!response.writableEnded) cancelUpstream()
    })
    request.on('aborted', cancelUpstream)

    const target = new URL(url.pathname + url.search, upstreamBase)
    const headers = copyHeaders(request.headers, { request: true })
    headers.delete('host')
    headers.delete('authorization')
    headers.delete('origin')
    headers.delete('accept-encoding')

    try {
      const upstreamResponse = await fetch(target, {
        method: request.method,
        headers,
        body: request.method === 'POST' ? requestBody : undefined,
        signal: controller.signal,
      })

      if (isToolsListRequest(rpcMessages) && isJsonResponse(upstreamResponse)) {
        const payload = await upstreamResponse.json()
        filterListedTools(payload)
        const body = JSON.stringify(payload)
        const responseHeaders = copyHeaders(upstreamResponse.headers)
        responseHeaders.delete('content-length')
        responseHeaders.delete('content-encoding')
        responseHeaders.delete('access-control-allow-origin')
        responseHeaders.set('content-length', Buffer.byteLength(body).toString())
        response.writeHead(upstreamResponse.status, Object.fromEntries(responseHeaders))
        response.end(body)
        return
      }

      if (isToolsListRequest(rpcMessages) && upstreamResponse.headers.get('content-type')?.includes('text/event-stream')) {
        const eventHeaders = Object.fromEntries(copyHeaders(upstreamResponse.headers))
        delete eventHeaders['content-length']
        delete eventHeaders['content-encoding']
        response.writeHead(upstreamResponse.status, eventHeaders)
        const eventStream = filterToolsListEvents(upstreamResponse.body)
        const eventStreamReader = Readable.from(eventStream)
        eventStreamReader.on('error', error => {
          if (!controller.signal.aborted) response.destroy(error)
        })
        eventStreamReader.pipe(response)
        return
      }

      response.writeHead(upstreamResponse.status, Object.fromEntries(copyHeaders(upstreamResponse.headers)))
      if (!upstreamResponse.body) {
        response.end()
        return
      }

      const bodyStream = Readable.fromWeb(upstreamResponse.body)
      bodyStream.on('error', error => {
        if (!controller.signal.aborted) response.destroy(error)
      })
      bodyStream.pipe(response)
    } catch (error) {
      if (controller.signal.aborted) return
      if (!response.headersSent) {
        response.writeHead(502, { 'content-type': 'text/plain; charset=utf-8' })
        response.end('MCP upstream unavailable')
      } else {
        response.destroy(error)
      }
    }
  })
}

function isAuthorized(header, expectedKeyHash) {
  if (typeof header !== 'string') return false
  const match = /^Bearer ([^\s]+)$/i.exec(header ?? '')
  const suppliedHash = hash(match?.[1] ?? '')
  return timingSafeEqual(expectedKeyHash, suppliedHash) && Boolean(match)
}

function hash(value) {
  return createHash('sha256').update(value).digest()
}

async function readRequestBody(request, limit) {
  const chunks = []
  let bytes = 0
  for await (const chunk of request) {
    bytes += chunk.length
    if (bytes > limit) {
      request.resume()
      const error = new Error('Request body too large')
      error.code = 'TOO_LARGE'
      throw error
    }
    chunks.push(chunk)
  }
  return Buffer.concat(chunks)
}

function containsDeniedToolCall(messages) {
  const list = Array.isArray(messages) ? messages : [messages]
  return list.some(message => message?.method === 'tools/call'
    && !READ_ONLY_TOOLS.has(message.params?.name))
}

function isToolsListRequest(messages) {
  const list = Array.isArray(messages) ? messages : [messages]
  return list.some(message => message?.method === 'tools/list')
}

function filterListedTools(payload) {
  const list = Array.isArray(payload) ? payload : [payload]
  for (const message of list) {
    if (Array.isArray(message?.result?.tools)) {
      message.result.tools = message.result.tools.filter(tool => READ_ONLY_TOOLS.has(tool.name))
    }
  }
}

async function* filterToolsListEvents(stream) {
  let pending = ''
  for await (const chunk of Readable.fromWeb(stream)) {
    pending += Buffer.from(chunk).toString('utf8')
    let boundary
    while ((boundary = /\r?\n\r?\n/.exec(pending)) !== null) {
      const event = pending.slice(0, boundary.index + boundary[0].length)
      pending = pending.slice(boundary.index + boundary[0].length)
      yield filterToolsListEvent(event)
    }
  }
  if (pending) yield filterToolsListEvent(pending)
}

function filterToolsListEvent(event) {
  const lines = event.split(/(?<=\n)/)
  const data = lines.filter(line => /^data:\s?/.test(line))
  if (data.length === 0) return event

  try {
    const payload = JSON.parse(data.map(line => line.replace(/^data:\s?/, '').trimEnd()).join('\n'))
    filterListedTools(payload)
    const serialized = JSON.stringify(payload).split('\n').map((line, index) => `${index === 0 ? 'data: ' : 'data: '}${line}`).join('\n')
    const firstDataIndex = lines.findIndex(line => /^data:\s?/.test(line))
    const lastDataIndex = lines.findLastIndex(line => /^data:\s?/.test(line))
    lines.splice(firstDataIndex, lastDataIndex - firstDataIndex + 1, `${serialized}\n`)
    return lines.join('')
  } catch {
    return event
  }
}

function isJsonResponse(response) {
  return response.headers.get('content-type')?.includes('application/json')
}

function copyHeaders(source, { request = false } = {}) {
  const headers = new Headers()
  const entries = source instanceof Headers ? source : Object.entries(source)
  for (const [name, value] of entries) {
    const lowerName = name.toLowerCase()
    if (hopByHopHeaders.has(lowerName)) continue
    if (request && lowerName === 'content-length') continue
    if (!request && lowerName === 'access-control-allow-origin') continue
    headers.set(name, value)
  }
  return headers
}
