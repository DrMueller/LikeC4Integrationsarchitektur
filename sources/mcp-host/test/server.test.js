import assert from 'node:assert/strict'
import { EventEmitter, once } from 'node:events'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PassThrough } from 'node:stream'
import { afterEach, test } from 'node:test'
import { findWorkspace, startHost } from '../src/server.js'

const hosts = []

afterEach(async () => {
  await Promise.all(hosts.splice(0).map(host => host.close()))
})

test('requires an API key before starting the host', async () => {
  await assert.rejects(
    startHost({ env: { PORT: '0' }, spawnImpl: failIfSpawned }),
    /MCP_API_KEY is required/,
  )
})

test('finds the model beside a source checkout and at a packaged workspace root', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'likec4-workspace-layout-'))
  try {
    const sourceHost = join(directory, 'sources', 'mcp-host')
    const modelRoot = join(directory, 'models')
    const packagedRoot = join(directory, 'runtime')
    await mkdir(sourceHost, { recursive: true })
    await mkdir(modelRoot, { recursive: true })
    await mkdir(join(packagedRoot, 'mcp-host'), { recursive: true })
    await mkdir(join(directory, 'sources', 'mcp-host'), { recursive: true })
    await mkdir(join(directory, 'models'), { recursive: true })
    await writeFile(join(modelRoot, 'likec4.config.json'), '{}')
    await writeFile(join(packagedRoot, 'likec4.config.json'), '{}')
    await writeFile(join(directory, 'models', 'likec4.config.json'), '{}')

    assert.equal(findWorkspace(sourceHost), modelRoot)
    assert.equal(findWorkspace(join(directory, 'sources', 'mcp-host')), join(directory, 'models'))
    assert.equal(findWorkspace(join(packagedRoot, 'mcp-host')), packagedRoot)
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
})

test('spawns LikeC4 for the repository root and waits for readiness before listening', async () => {
  const rootDirectory = resolve(tmpdir(), 'source', 'sources', 'mcp-host')
  let releaseReadiness
  const readiness = new Promise(resolve => { releaseReadiness = resolve })
  let spawnOptions
  let spawnEnvironment
  let spawnArguments
  let spawnCommand
  let spawnExecutable
  let hostStarted = false
  const hostPromise = startHost({
    env: { MCP_API_KEY: 'test-key', PORT: '0', LIKEC4_PORT: '33336' },
    rootDirectory: findWorkspace(rootDirectory),
    spawnImpl: (command, args, options) => {
      spawnExecutable = command
      spawnCommand = command
      spawnOptions = options
      spawnEnvironment = options.env
      spawnArguments = args
      return fakeChild()
    },
    fetchImpl: async url => {
      assert.equal(url, 'http://127.0.0.1:33336/health')
      await readiness
      return new Response('ok', { status: 200 })
    },
    hostName: '127.0.0.1',
    readinessTimeoutMs: 1000,
    pollIntervalMs: 5,
  })
  hostPromise.then(() => { hostStarted = true })

  await new Promise(resolve => setTimeout(resolve, 25))
  assert.equal(hostStarted, false)
  releaseReadiness()
  const host = await hostPromise
  hosts.push(host)

  assert.match(spawnOptions.cwd.replaceAll('\\', '/'), /[/\\]sources[/\\]mcp-host$/)
  assert.equal(spawnExecutable, process.execPath)
  assert.notEqual(spawnOptions.shell, true)
  assert.match(spawnArguments[0], /sources[\\/]mcp-host[\\/]node_modules[\\/]@likec4[\\/]mcp[\\/]bin[\\/]likec4-mcp\.mjs$/)
  assert.deepEqual(spawnArguments.slice(1), ['--http', '--port', '33336', rootDirectory])
  assert.equal(spawnEnvironment.MCP_API_KEY, undefined)
  assert.equal(host.server.listening, true)
  assert.equal(host.server.address().port > 0, true)
  const health = await fetch(`http://127.0.0.1:${host.server.address().port}/health`)
  assert.equal(health.status, 200)
})

test('closes the public listener when the LikeC4 child exits', async () => {
  const child = fakeChild()
  const host = await startHost({
    env: { MCP_API_KEY: 'test-key', PORT: '0', LIKEC4_PORT: '33337' },
    rootDirectory: 'C:/source',
    spawnImpl: () => child,
    fetchImpl: async () => new Response('ok', { status: 200 }),
    hostName: '127.0.0.1',
    readinessTimeoutMs: 100,
    pollIntervalMs: 1,
  })
  hosts.push(host)

  child.emit('exit', 1, null)
  await once(host.server, 'close')

  assert.equal(host.server.listening, false)
})

test('fails immediately when the LikeC4 executable cannot be spawned', async () => {
  const child = fakeChild()
  const start = startHost({
    env: { MCP_API_KEY: 'test-key', PORT: '0', LIKEC4_PORT: '33339' },
    rootDirectory: 'C:/source',
    spawnImpl: () => child,
    fetchImpl: async () => new Response('ok', { status: 200 }),
    hostName: '127.0.0.1',
    readinessTimeoutMs: 1000,
    pollIntervalMs: 1,
  })

  child.emit('error', new Error('spawn failed'))
  await assert.rejects(start, /LikeC4 MCP failed to start/)
})

test('does not open the public listener if the child exits as readiness completes', async () => {
  const child = fakeChild()
  const start = startHost({
    env: { MCP_API_KEY: 'test-key', PORT: '0', LIKEC4_PORT: '33340' },
    rootDirectory: 'C:/source',
    spawnImpl: () => child,
    fetchImpl: async () => {
      child.emit('exit', 1, null)
      return new Response('ok', { status: 200 })
    },
    hostName: '127.0.0.1',
    readinessTimeoutMs: 100,
    pollIntervalMs: 1,
  })

  await assert.rejects(start, /LikeC4 MCP exited before becoming ready/)
})

test('terminates the LikeC4 child during graceful shutdown', async () => {
  const child = fakeChild()
  const host = await startHost({
    env: { MCP_API_KEY: 'test-key', PORT: '0', LIKEC4_PORT: '33338' },
    rootDirectory: 'C:/source',
    spawnImpl: () => child,
    fetchImpl: async () => new Response('ok', { status: 200 }),
    hostName: '127.0.0.1',
    readinessTimeoutMs: 100,
    pollIntervalMs: 1,
    shutdownTimeoutMs: 50,
  })
  hosts.push(host)

  await host.close()

  assert.equal(child.killed, true)
})

function fakeChild() {
  const child = new EventEmitter()
  child.stdout = new PassThrough()
  child.stderr = new PassThrough()
  child.killed = false
  child.kill = () => {
    child.killed = true
    queueMicrotask(() => child.emit('exit', 0, null))
    return true
  }
  return child
}

function failIfSpawned() {
  assert.fail('LikeC4 should not start without an API key')
}
