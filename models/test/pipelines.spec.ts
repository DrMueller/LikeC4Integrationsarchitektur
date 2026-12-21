import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test } from 'vitest'

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..')

test('pipelines use the separated model and MCP project roots', () => {
  const ci = readFileSync(join(repositoryRoot, 'pipelines/Continous_Integration.yml'), 'utf8')
  const artifacts = readFileSync(join(repositoryRoot, 'pipelines/Create_Artifacts.yml'), 'utf8')
  const mcp = readFileSync(join(repositoryRoot, 'pipelines/Release_MCP.yml'), 'utf8')

  expect(ci).toContain('workingDirectory: $(Build.SourcesDirectory)/models')
  expect(artifacts).toContain('workingDirectory: $(Build.SourcesDirectory)/models')
  expect(artifacts).toContain('$(Build.SourcesDirectory)/models/dist')
  expect(artifacts).toContain('artifact: drmuellers-cloud-site')
  expect(mcp).toContain('workingDirectory: $(Build.SourcesDirectory)/sources/mcp-host')
  expect(mcp).toContain('sources/mcp-host/scripts/package.mjs')
  expect(mcp).toContain('--startup-file "npm --prefix mcp-host start"')
  expect(mcp).toContain("appName: '$(appServiceName)'")
})
