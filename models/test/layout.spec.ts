import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { expect, test } from 'vitest'

const modelRoot = resolve(dirname(import.meta.filename), '..')
const repositoryRoot = resolve(modelRoot, '..')

test('model project is grouped under models without a root npm project', () => {
  expect(existsSync(join(modelRoot, 'package.json'))).toBe(true)
  expect(existsSync(join(modelRoot, 'likec4.config.json'))).toBe(true)
  expect(existsSync(join(modelRoot, 'model'))).toBe(true)
  expect(existsSync(join(modelRoot, 'model', 'drmuellers-cloud.c4'))).toBe(true)
  expect(existsSync(join(modelRoot, 'views'))).toBe(true)
  expect(existsSync(join(repositoryRoot, 'sources', 'mcp-host', 'package.json'))).toBe(true)
  expect(existsSync(join(modelRoot, 'pipelines', 'Continous_Integration_Site.yml'))).toBe(true)
  expect(existsSync(join(modelRoot, 'pipelines', 'Create_Artifacts_Site.yml'))).toBe(true)
  expect(existsSync(join(modelRoot, 'pipelines', 'Release_Site.yml'))).toBe(true)
  expect(existsSync(join(repositoryRoot, 'sources', 'mcp-host', 'pipelines', 'Continous_Integration_Mcp.yml'))).toBe(true)
  expect(existsSync(join(repositoryRoot, 'sources', 'mcp-host', 'pipelines', 'Create_Artifacts_Mcp.yml'))).toBe(true)
  expect(existsSync(join(repositoryRoot, 'sources', 'mcp-host', 'pipelines', 'Release_Mcp.yml'))).toBe(true)
  expect(existsSync(join(repositoryRoot, 'package.json'))).toBe(false)
  expect(existsSync(join(repositoryRoot, 'package-lock.json'))).toBe(false)
  expect(existsSync(join(repositoryRoot, 'model', 'drmuellers-cloud.c4'))).toBe(false)
  expect(existsSync(join(repositoryRoot, 'views', 'views.c4'))).toBe(false)
  expect(existsSync(join(repositoryRoot, 'pipelines', 'terraform'))).toBe(false)
  expect(existsSync(join(repositoryRoot, 'model', 'externalsystems', 'arbor-crop-service.c4'))).toBe(false)
})
