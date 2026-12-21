import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { once } from 'node:events'
import { fileURLToPath } from 'node:url'
import { dirname, join, resolve } from 'node:path'
import { createProxyServer } from './proxy.js'

const readinessTimeoutMs = 30_000
const shutdownTimeoutMs = 5_000

export async function startHost({
  env = process.env,
  rootDirectory = findWorkspace(resolve(dirname(fileURLToPath(import.meta.url)), '..')),
  spawnImpl = spawn,
  fetchImpl = fetch,
  hostName = '0.0.0.0',
  readinessTimeoutMs: readyTimeout = readinessTimeoutMs,
  pollIntervalMs = 500,
  shutdownTimeoutMs: shutdownTimeout = shutdownTimeoutMs,
} = {}) {
  if (!env.MCP_API_KEY) throw new Error('MCP_API_KEY is required')
  if (!env.PORT) throw new Error('PORT is required')

  const childPort = Number(env.LIKEC4_PORT || 33336)
  if (!Number.isInteger(childPort) || childPort < 1 || childPort > 65535) {
    throw new Error('LIKEC4_PORT must be a valid TCP port')
  }

  const executable = process.execPath
  const hostDirectory = resolve(fileURLToPath(new URL('..', import.meta.url)))
  const cliEntryPoint = join(hostDirectory, 'node_modules', '@likec4', 'mcp', 'bin', 'likec4-mcp.mjs')
  const child = spawnImpl(executable, [cliEntryPoint, '--http', '--port', String(childPort), rootDirectory], {
    cwd: hostDirectory,
    stdio: ['ignore', 'ignore', 'pipe'],
    windowsVerbatimArguments: false,
    env: childEnvironment(env, rootDirectory),
  })

  let rejectChildStart
  const childError = new Promise((_, reject) => {
    rejectChildStart = error => reject(new Error('LikeC4 MCP failed to start', { cause: error }))
    child.once('error', rejectChildStart)
  })
  childError.catch(() => {})

  child.stderr?.on('data', chunk => {
    const text = chunk.toString().replace(/\x1b\[[0-9;]*m/g, '').trim()
    if (text) console.error(`[likec4] ${text}`)
  })

  let ready = false
  let childExited = false
  let server
  let serverClosed
  const markExited = () => { childExited = true }
  child.once('exit', markExited)
  child.once('exit', () => {
    ready = false
    if (server?.listening) {
      server.close()
      server.closeAllConnections()
    }
  })

  try {
    await Promise.race([
      waitForReadiness({ childPort, childExited: () => childExited, fetchImpl, timeoutMs: readyTimeout, pollIntervalMs }),
      childError,
    ])
    if (childExited) throw new Error('LikeC4 MCP exited before becoming ready')
    ready = true
  } catch (error) {
    child.off('error', rejectChildStart)
    child.kill('SIGTERM')
    throw error
  }
  child.off('error', rejectChildStart)

  server = createProxyServer({
    apiKey: env.MCP_API_KEY,
    upstreamUrl: `http://127.0.0.1:${childPort}/mcp`,
    isReady: () => ready && !childExited,
  })

  serverClosed = once(server, 'close')
  server.listen(Number(env.PORT), hostName)
  await once(server, 'listening')
  if (childExited) {
    server.close()
    server.closeAllConnections()
    throw new Error('LikeC4 MCP exited before the public listener became ready')
  }

  let closePromise
  const close = () => {
    if (closePromise) return closePromise
    ready = false
    closePromise = (async () => {
      if (server.listening) {
        server.close()
        server.closeAllConnections()
        await serverClosed
      }
      if (!childExited) {
        child.kill('SIGTERM')
        await Promise.race([
          once(child, 'exit'),
          new Promise(resolveTimeout => setTimeout(() => {
            if (!childExited) child.kill('SIGKILL')
            resolveTimeout()
          }, shutdownTimeout)),
        ])
      }
    })()
    return closePromise
  }

  return { server, child, close }
}

export function findWorkspace(startDirectory) {
  const sourceRoot = resolve(startDirectory)
  const packagedRoot = resolve(sourceRoot, '..')
  const modelsRoot = resolve(sourceRoot, '..', '..', 'models')
  const repositoryModelsRoot = resolve(sourceRoot, '..', '..', '..', 'models')
  if (existsSync(join(sourceRoot, 'likec4.config.json'))) return sourceRoot
  if (existsSync(join(packagedRoot, 'likec4.config.json'))) return packagedRoot
  if (existsSync(join(modelsRoot, 'likec4.config.json'))) return modelsRoot
  if (existsSync(join(repositoryModelsRoot, 'likec4.config.json'))) return repositoryModelsRoot
  return sourceRoot
}

async function waitForReadiness({ childPort, childExited, fetchImpl, timeoutMs, pollIntervalMs }) {
  const deadline = Date.now() + timeoutMs
  let lastError

  while (Date.now() < deadline) {
    if (childExited()) throw new Error('LikeC4 MCP exited before becoming ready')
    try {
      const response = await fetchImpl(`http://127.0.0.1:${childPort}/health`, {
        signal: AbortSignal.timeout(Math.max(pollIntervalMs * 2, 1000)),
      })
      if (response.ok) return
      lastError = new Error(`LikeC4 MCP health returned ${response.status}`)
    } catch (error) {
      lastError = error
    }
    await new Promise(resolveDelay => setTimeout(resolveDelay, pollIntervalMs))
  }

  throw new Error(`LikeC4 MCP did not become ready within ${timeoutMs}ms`, { cause: lastError })
}

function childEnvironment(env, rootDirectory) {
  const childEnv = { ...process.env, ...env, LIKEC4_WORKSPACE: rootDirectory }
  delete childEnv.MCP_API_KEY
  return childEnv
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  startHost().then(host => {
    const shutdown = () => host.close().finally(() => process.exit())
    process.once('SIGTERM', shutdown)
    process.once('SIGINT', shutdown)
    host.child.once('exit', code => {
      if (code !== 0) process.exitCode = 1
    })
  }).catch(error => {
    console.error(error.message)
    process.exitCode = 1
  })
}
