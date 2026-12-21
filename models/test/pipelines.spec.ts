import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test } from 'vitest'

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..')

test('pipelines use the separated model and MCP project roots', () => {
  const ci = readFileSync(join(repositoryRoot, 'pipelines/Continous_Integration.yml'), 'utf8')
  const artifacts = readFileSync(join(repositoryRoot, 'pipelines/Create_Artifacts.yml'), 'utf8')
  const mcp = readFileSync(join(repositoryRoot, 'pipelines/Mcp_AppService.yml'), 'utf8')
  const terraformMain = readFileSync(join(repositoryRoot, 'pipelines/terraform/main.tf'), 'utf8')
  const terraformReadme = readFileSync(join(repositoryRoot, 'pipelines/terraform/README.md'), 'utf8')
  const gitignore = readFileSync(join(repositoryRoot, '.gitignore'), 'utf8')

  expect(ci).toContain('workingDirectory: $(Build.SourcesDirectory)/models')
  expect(artifacts).toContain('workingDirectory: $(Build.SourcesDirectory)/models')
  expect(artifacts).toContain('$(Build.SourcesDirectory)/models/dist')
  expect(artifacts).toContain('artifact: drmuellers-cloud-site')
  expect(mcp).toContain('workingDirectory: $(Build.SourcesDirectory)/sources/mcp-host')
  expect(mcp).toContain('sources/mcp-host/scripts/package.mjs')
  expect(mcp).toContain('--startup-file "npm --prefix mcp-host start"')
  expect(mcp).toContain("appName: '$(appServiceName)'")
  expect(terraformMain).toContain('backend "azurerm" {}')
  expect(terraformMain).toContain('required_version = ">= 1.10.0, < 2.0.0"')
  expect(terraformReadme).toContain('key=tf/terraform.tfstate')
  expect(gitignore).toContain('pipelines/terraform/.terraform/')
  expect(gitignore).toContain('pipelines/terraform/*.tfstate')
  expect(gitignore).toContain('pipelines/terraform/*.tfplan')
})
