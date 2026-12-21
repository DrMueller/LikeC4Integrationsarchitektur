import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const scriptPath = fileURLToPath(import.meta.url)
const hostDirectory = resolve(dirname(scriptPath), '..')
const repositoryRoot = resolve(hostDirectory, '../..')

export async function packageHost({ rootDirectory = repositoryRoot, outputDirectory, revision }) {
  if (!outputDirectory) throw new Error('An output directory is required')
  if (!revision) throw new Error('A source revision is required')

  const root = resolve(rootDirectory)
  const output = resolve(outputDirectory)
  if (output === root || output.startsWith(`${root}${sep}`)) {
    throw new Error('The output directory must be outside the source workspace')
  }
  await assembleRuntimeWorkspace({ rootDirectory: root, outputDirectory: output })

  const hostTarget = join(output, 'mcp-host')
  const hostPackage = JSON.parse(await readFile(join(hostTarget, 'package.json'), 'utf8'))
  const { execFileSync } = await import('node:child_process')
  if (hostPackage.dependencies?.likec4 !== '1.61.1') {
    throw new Error('The deployment package must pin LikeC4 1.61.1')
  }
  if (hostPackage.dependencies?.['@likec4/mcp'] !== '1.61.1') {
    throw new Error('The deployment package must pin @likec4/mcp 1.61.1')
  }
  hostPackage.scripts = { start: 'node src/server.js' }
  await writeFile(join(hostTarget, 'package.json'), `${JSON.stringify(hostPackage, null, 2)}\n`)

  execFileSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['ci', '--omit=dev', '--ignore-scripts'], {
    cwd: hostTarget,
    shell: process.platform === 'win32',
    stdio: 'inherit',
  })
  await writeFile(join(hostTarget, 'revision.json'), `${JSON.stringify({ revision }, null, 2)}\n`)

  return output
}

export async function assembleRuntimeWorkspace({ rootDirectory = repositoryRoot, outputDirectory }) {
  if (!outputDirectory) throw new Error('An output directory is required')

  const root = resolve(rootDirectory)
  const output = resolve(outputDirectory)
  if (output === root || output.startsWith(`${root}${sep}`)) {
    throw new Error('The output directory must be outside the source workspace')
  }
  await rm(output, { recursive: true, force: true })
  await mkdir(output, { recursive: true })

  const hostSource = resolve(root, 'sources', 'mcp-host')
  const hostTarget = join(output, 'mcp-host')
  await mkdir(join(hostTarget, 'src'), { recursive: true })
  for (const file of ['package.json', 'package-lock.json', 'src/proxy.js', 'src/server.js']) {
    await cp(join(hostSource, file), join(hostTarget, file))
  }

  const modelRoot = resolve(root, 'models')
  await cp(join(modelRoot, 'likec4.config.json'), join(output, 'likec4.config.json'))
  await cp(join(modelRoot, 'assets'), join(output, 'assets'), {
    recursive: true,
    filter: source => !source.includes(`${sep}node_modules${sep}`) && !source.includes(`${sep}.git${sep}`),
  })
  for (const directory of ['model', 'views']) {
    await cp(join(modelRoot, directory), join(output, directory), {
      recursive: true,
      filter: source => !source.includes(`${sep}fixtures${sep}`)
        && !source.includes(`${sep}node_modules${sep}`)
        && !source.includes(`${sep}.git${sep}`),
    })
  }

  return output
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [outputDirectory = process.env.MCP_PACKAGE_OUTPUT, revision = process.env.MCP_SOURCE_REVISION] = process.argv.slice(2)
  await packageHost({ rootDirectory: repositoryRoot, outputDirectory, revision })
  console.log(`Packaged MCP host for revision ${revision}`)
}
