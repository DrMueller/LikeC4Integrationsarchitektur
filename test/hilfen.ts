import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { LikeC4 } from 'likec4'
import { SUBDOMAINS, pruefeModell } from './konventionen'

export const repoRoot = join(import.meta.dirname, '..')

/**
 * Baut in einem Temp-Ordner einen Workspace aus: Projektkonfiguration und Specifications des Repos,
 * der festen Subdomain-Liste (model/drmuellers-cloud.c4 und model/subdomains/), dem Fixture-Modell (test/fixtures/model) und optional den Fixture-Views (test/fixtures/views).
 * Die Fixtures sind in der Projektkonfiguration ausgeschlossen und beeinflussen das echte Modell nicht.
 * Die Views-Tests hängen nicht an views/views.c4 des Repos; Schnittstellen-Sichten des echten Modells stehen in views/schnittstellen.c4.
 */
export function baueFixtureWorkspace(opts: { mitViews?: boolean, ohneSysteme?: boolean } = {}): string {
  const dir = mkdtempSync(join(tmpdir(), 'lc-fixture-'))
  cpSync(join(repoRoot, 'likec4.config.json'), join(dir, 'likec4.config.json'))
  mkdirSync(join(dir, 'model'))
  cpSync(join(repoRoot, 'model', 'specifications'), join(dir, 'model', 'specifications'), { recursive: true })
  if (!opts.ohneSysteme) {
    cpSync(join(repoRoot, 'test/fixtures/model'), join(dir, 'model'), { recursive: true })
  }
  // Die feste Subdomain-Liste ist Teil des echten Modells und wird mitgenommen.
  cpSync(join(repoRoot, 'model/drmuellers-cloud.c4'), join(dir, 'model/drmuellers-cloud.c4'))
  for (const id of Object.keys(SUBDOMAINS)) {
    const ordner = join('model', 'subdomains', id)
    mkdirSync(join(dir, ordner), { recursive: true })
    cpSync(join(repoRoot, ordner, `${id}.c4`), join(dir, ordner, `${id}.c4`))
  }
  if (opts.mitViews) {
    cpSync(join(repoRoot, 'test/fixtures/views'), join(dir, 'views'), { recursive: true })
  }
  return dir
}

export function patch(root: string, rel: string, find: string, replace: string) {
  const path = join(root, rel)
  const src = readFileSync(path, 'utf8').replace(/\r\n/g, '\n')
  if (!src.includes(find)) {
    throw new Error(`Muster nicht gefunden in ${rel}: ${find}`)
  }
  writeFileSync(path, src.replace(find, replace))
}

export function schreibe(root: string, rel: string, inhalt: string) {
  const path = join(root, rel)
  mkdirSync(join(path, '..'), { recursive: true })
  writeFileSync(path, inhalt)
}

export async function ladeFixture(
  mutate: (root: string) => void = () => {},
  opts: { mitViews?: boolean, ohneSysteme?: boolean } = {},
) {
  const dir = baueFixtureWorkspace(opts)
  try {
    mutate(dir)
    const likec4 = await LikeC4.fromWorkspace(dir)
    return await likec4.computedModel()
  }
  finally {
    if (existsSync(dir)) rmSync(dir, { recursive: true, force: true })
  }
}

export async function verletzungenNach(mutate: (root: string) => void): Promise<string[]> {
  return pruefeModell(await ladeFixture(mutate))
}
