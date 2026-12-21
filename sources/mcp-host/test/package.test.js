import assert from 'node:assert/strict'
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { assembleRuntimeWorkspace, packageHost } from '../scripts/package.mjs'

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')

test('packages runtime files and model from the same revision without development data', async () => {
  const outputDirectory = await mkdtemp(join(tmpdir(), 'likec4-mcp-package-'))
  try {
    await packageHost({
      rootDirectory: repositoryRoot,
      outputDirectory,
      revision: 'validated-commit',
    })

    const files = await listFiles(outputDirectory)
    assert.ok(files.includes('mcp-host/src/server.js'))
    assert.ok(files.includes('mcp-host/src/proxy.js'))
    assert.ok(files.includes('mcp-host/package.json'))
    assert.ok(files.includes('mcp-host/package-lock.json'))
    assert.ok(files.includes('mcp-host/node_modules/likec4/package.json'))
    assert.ok(files.includes('mcp-host/node_modules/@likec4/mcp/package.json'))
    assert.equal(JSON.parse(await readFile(join(outputDirectory, 'mcp-host/node_modules/@likec4/mcp/package.json'), 'utf8')).version, '1.61.1')
    assert.ok(files.includes('likec4.config.json'))
    assert.ok(files.includes('model/drmuellers-cloud.c4'))
    assert.ok(files.includes('views/views.c4'))
    assert.ok(files.includes('assets/M.png'))
    assert.ok(files.includes('mcp-host/revision.json'))
    assert.ok(!files.includes('sources/mcp-host/package.json'))
    assert.ok(!files.includes('models/likec4.config.json'))
    assert.ok(!files.includes('likec4.app.config.ts'))
    assert.ok(!files.includes('likec4.customization.tsx'))
    assert.ok(!files.includes('likec4.app.config.ts'))
    assert.ok(!files.includes('likec4.customization.tsx'))
    assert.ok(!files.some(path => path.startsWith('test/')))
    assert.ok(!files.some(path => path.startsWith('mcp-host/test/')))
    assert.ok(!files.some(path => path.startsWith('mcp-host/scripts/')))
    assert.ok(!files.includes('likec4.app.config.ts'))
    assert.ok(!files.includes('likec4.customization.tsx'))
    assert.ok(!files.some(path => path.startsWith('node_modules/')))
    assert.ok(!files.some(path => path.startsWith('test/fixtures/')))
    assert.ok(!files.some(path => path.startsWith('mcp-host/test/')))
    assert.ok(!files.some(path => path.startsWith('mcp-host/scripts/')))
    assert.ok(!files.some(path => path.startsWith('assets/node_modules/')))
    assert.ok(!files.some(path => path.startsWith('.git/')))
    assert.ok(!files.includes('dist/index.html'))
    assert.equal(JSON.parse(await readFile(join(outputDirectory, 'mcp-host/revision.json'), 'utf8')).revision, 'validated-commit')

    const artifactPipeline = await readFile(join(repositoryRoot, 'sources/mcp-host/pipelines/Create_Artifacts_Mcp.yml'), 'utf8')
    assert.match(artifactPipeline, /source: 01-Continous-Integration-MCP/)
    assert.match(artifactPipeline, /resources\.pipeline\.mcpCi\.sourceCommit/)
    assert.match(artifactPipeline, /Build\.SourceVersion/)
    assert.match(artifactPipeline, /MCP_PACKAGE_OUTPUT/)
    assert.match(artifactPipeline, /MCP_SOURCE_REVISION/)
    assert.match(artifactPipeline, /node sources\/mcp-host\/scripts\/package\.mjs/)
    assert.match(artifactPipeline, /artifact: drmuellers-cloud-mcp/)
    assert.doesNotMatch(artifactPipeline, /npm ci|npm test|AzureWebApp@1/)
  } finally {
    await rm(outputDirectory, { recursive: true, force: true })
  }
})

test('assembles the App Service workspace from canonical model and source roots', async () => {
  const outputDirectory = await mkdtemp(join(tmpdir(), 'likec4-mcp-runtime-'))
  try {
    await assembleRuntimeWorkspace({ rootDirectory: repositoryRoot, outputDirectory })
    const files = await listFiles(outputDirectory)
    assert.ok(files.includes('likec4.config.json'))
    assert.ok(files.includes('model/drmuellers-cloud.c4'))
    assert.ok(files.includes('assets/M.png'))
    assert.ok(files.includes('mcp-host/src/server.js'))
    assert.ok(files.includes('mcp-host/package-lock.json'))
    assert.ok(!files.includes('sources/mcp-host/package.json'))
    assert.ok(!files.includes('models/likec4.config.json'))
    assert.ok(!files.includes('mcp-host/revision.json'))
  } finally {
    await rm(outputDirectory, { recursive: true, force: true })
  }
})

test('refuses to delete an output directory inside the source workspace', async () => {
  await assert.rejects(
    packageHost({ rootDirectory: repositoryRoot, outputDirectory: join(repositoryRoot, 'output'), revision: 'sha' }),
    /outside the source workspace/,
  )
})

test('MCP CI is triggered by successful Site CI and runs only MCP tests', async () => {
  const ci = await readFile(join(repositoryRoot, 'sources/mcp-host/pipelines/Continous_Integration_Mcp.yml'), 'utf8')

  assert.match(ci, /source: 01-Continous-Integration-Site/)
  assert.match(ci, /resources\.pipeline\.modelCi\.sourceCommit/)
  assert.match(ci, /Build\.SourceVersion/)
  assert.match(ci, /workingDirectory: \$\(Build\.SourcesDirectory\)\/sources\/mcp-host/)
  assert.match(ci, /npm test/)
  assert.doesNotMatch(ci, /npm run validate|npm run build/)
})

test('MCP release downloads and deploys the triggering MCP artifact without rebuilding', async () => {
  const release = await readFile(join(repositoryRoot, 'sources/mcp-host/pipelines/Release_Mcp.yml'), 'utf8')

  assert.match(release, /source: 02-Create-Artifacts-MCP/)
  assert.match(release, /download: createArtifactsMcp/)
  assert.match(release, /artifact: drmuellers-cloud-mcp/)
  assert.match(release, /likec4-mcp-\*\.zip/)
  assert.match(release, /AzureWebApp@1/)
  assert.doesNotMatch(release, /checkout: self|npm ci|npm test|package\.mjs/)
})

async function listFiles(directory, prefix = '') {
  const entries = await readdir(join(directory, prefix), { withFileTypes: true })
  const paths = []
  for (const entry of entries) {
    const path = join(prefix, entry.name).replaceAll('\\', '/')
    if (entry.isDirectory()) paths.push(...await listFiles(directory, path))
    else paths.push(path)
  }
  return paths
}
