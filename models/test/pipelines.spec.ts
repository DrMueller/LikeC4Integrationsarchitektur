import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test } from 'vitest'

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..')

test('Site CI and artifact pipelines only own the Site build and artifact', () => {
  const ci = readFileSync(join(repositoryRoot, 'models/pipelines/Continous_Integration_Site.yml'), 'utf8')
  const artifacts = readFileSync(join(repositoryRoot, 'models/pipelines/Create_Artifacts_Site.yml'), 'utf8')

  expect(ci).toContain('npm run validate')
  expect(ci).toContain('npm run format:check')
  expect(ci).toContain('npm test')
  expect(ci).toContain('npm run offen -- --strikt')
  expect(ci).not.toContain('npm run build')
  expect(ci).not.toContain('mcp-host')
  expect(artifacts).toContain('source: 01-Continous-Integration-Site')
  expect(artifacts).toContain('workingDirectory: $(Build.SourcesDirectory)/models')
  expect(artifacts).toContain('$(Build.SourcesDirectory)/models/dist')
  expect(artifacts).toContain('artifact: drmuellers-cloud-site')
  expect(artifacts).toContain('npm run build')
})

test('Site release consumes the Site artifact pipeline output', () => {
  const release = readFileSync(join(repositoryRoot, 'models/pipelines/Release_Site.yml'), 'utf8')

  expect(release).toContain('source: 02-Create-Artifacts-Site')
  expect(release).toContain('artifact: drmuellers-cloud-site')
  expect(release).toContain('download: createArtifacts')
  expect(release).toContain('AzureStaticWebApp@0')
})

test('MCP CI runs MCP checks after the Site CI validates the same commit', () => {
  const ci = readFileSync(join(repositoryRoot, 'sources/mcp-host/pipelines/Continous_Integration_Mcp.yml'), 'utf8')

  expect(ci).toContain('source: 01-Continous-Integration-Site')
  expect(ci).toContain('- main')
  expect(ci).toContain('resources.pipeline.modelCi.sourceCommit')
  expect(ci).toContain('$(Build.SourceVersion)')
  expect(ci).toContain('version: 22.23.3')
  expect(ci).toContain('workingDirectory: $(Build.SourcesDirectory)/sources/mcp-host')
  expect(ci).toContain('npm ci')
  expect(ci).toContain('npm test')
  expect(ci).not.toContain('npm run validate')
  expect(ci).not.toContain('npm run build')
})

test('MCP artifact pipeline packages the exact MCP CI revision', () => {
  const artifacts = readFileSync(join(repositoryRoot, 'sources/mcp-host/pipelines/Create_Artifacts_Mcp.yml'), 'utf8')

  expect(artifacts).toContain('source: 01-Continous-Integration-MCP')
  expect(artifacts).toContain('resources.pipeline.mcpCi.sourceCommit')
  expect(artifacts).toContain('Build.SourceVersion')
  expect(artifacts).toContain('sources/mcp-host/scripts/package.mjs')
  expect(artifacts).toContain('MCP_SOURCE_REVISION')
  expect(artifacts).toContain('likec4-mcp-$(resources.pipeline.mcpCi.sourceCommit).zip')
  expect(artifacts).toContain('artifact: drmuellers-cloud-mcp')
  expect(artifacts).not.toContain('npm test')
  expect(artifacts).not.toContain('npm ci')
  expect(artifacts).not.toContain('AzureWebApp@1')
})

test('MCP release deploys only the artifact from its triggering pipeline', () => {
  expect(readdirSync(join(repositoryRoot, 'sources/mcp-host/pipelines'))).toContain('Release_Mcp.yml')
  const release = readFileSync(join(repositoryRoot, 'sources/mcp-host/pipelines/Release_Mcp.yml'), 'utf8')

  expect(release).toContain('source: 02-Create-Artifacts-MCP')
  expect(release).toContain('artifact: drmuellers-cloud-mcp')
  expect(release).toContain('download: createArtifactsMcp')
  expect(release).toContain('likec4-mcp-*.zip')
  expect(release).toContain('AzureWebApp@1')
  expect(release).not.toContain('checkout: self')
  expect(release).not.toContain('npm ci')
  expect(release).not.toContain('npm test')
  expect(release).not.toContain('package.mjs')
})
