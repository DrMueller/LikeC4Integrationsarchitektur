import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { LikeC4 } from 'likec4'
import { SUBDOMAINS, validateModel } from './conventions'

export const repoRoot = join(import.meta.dirname, '..')

/**
 * Builds a temporary workspace from the repository configuration and specifications,
 * the fixed subdomain list, fixture model, and optionally fixture views.
 * Fixtures are excluded from project configuration and do not affect the real model.
 * View tests use fixture views rather than repository views.
 */
export function buildFixtureWorkspace(options: { withViews?: boolean, withoutSystems?: boolean } = {}): string {
  const dir = mkdtempSync(join(tmpdir(), 'lc-fixture-'))
  cpSync(join(repoRoot, 'likec4.config.json'), join(dir, 'likec4.config.json'))
  mkdirSync(join(dir, 'model'))
  cpSync(join(repoRoot, 'model', 'specifications'), join(dir, 'model', 'specifications'), { recursive: true })
  if (!options.withoutSystems) {
    cpSync(join(repoRoot, 'test/fixtures/model'), join(dir, 'model'), { recursive: true })
  }
  // The fixed subdomain list is part of the real model and is copied into the fixture workspace.
  cpSync(join(repoRoot, 'model/drmuellers-cloud.c4'), join(dir, 'model/drmuellers-cloud.c4'))
  for (const id of Object.keys(SUBDOMAINS)) {
    const directory = join('model', 'subdomains', id)
    mkdirSync(join(dir, directory), { recursive: true })
    cpSync(join(repoRoot, directory, `${id}.c4`), join(dir, directory, `${id}.c4`))
  }
  if (options.withViews) {
    cpSync(join(repoRoot, 'test/fixtures/views'), join(dir, 'views'), { recursive: true })
  }
  return dir
}

export function patch(root: string, rel: string, find: string, replace: string) {
  const path = join(root, rel)
  const source = readFileSync(path, 'utf8').replace(/\r\n/g, '\n')
  if (!source.includes(find)) {
    throw new Error(`Pattern not found in ${rel}: ${find}`)
  }
  writeFileSync(path, source.replace(find, replace))
}

export function writeFile(root: string, relativePath: string, content: string) {
  const path = join(root, relativePath)
  mkdirSync(join(path, '..'), { recursive: true })
  writeFileSync(path, content)
}

export async function loadFixture(
  mutate: (root: string) => void = () => {},
  options: { withViews?: boolean, withoutSystems?: boolean } = {},
) {
  const dir = buildFixtureWorkspace(options)
  try {
    mutate(dir)
    const likeC4 = await LikeC4.fromWorkspace(dir)
    return await likeC4.computedModel()
  }
  finally {
    if (existsSync(dir)) rmSync(dir, { recursive: true, force: true })
  }
}

export async function getViolationsAfter(mutate: (root: string) => void): Promise<string[]> {
  return validateModel(await loadFixture(mutate))
}
