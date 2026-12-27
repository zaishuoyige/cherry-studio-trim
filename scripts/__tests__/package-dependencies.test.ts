import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

const projectRoot = path.resolve(import.meta.dirname, '../..')
const require = createRequire(import.meta.url)
const builderRequire = createRequire(require.resolve('electron-builder'))
const { PnpmNodeModulesCollector } = builderRequire(
  'app-builder-lib/out/node-module-collector/pnpmNodeModulesCollector'
)
const { TmpDir } = builderRequire('temp-file')
const { satisfies } = builderRequire('semver')

type CollectedModule = { name: string; version: string; dir: string; dependencies?: CollectedModule[] }

async function collectProductionModules(): Promise<CollectedModule[]> {
  const temporaryDirectory = new TmpDir()
  try {
    const { nodeModules } = await new PnpmNodeModulesCollector(projectRoot, temporaryDirectory).getNodeModules({
      packageName: 'CherryStudio'
    })
    const modules: CollectedModule[] = []
    const visit = (nodes: CollectedModule[]) => {
      for (const node of nodes) {
        modules.push(node)
        visit(node.dependencies ?? [])
      }
    }
    visit(nodeModules)
    return modules
  } finally {
    await temporaryDirectory.cleanup()
  }
}

describe('packaged production dependency closure', () => {
  // Moving a package to devDependencies can drop the only production source of another package's
  // peer; dev and tests still resolve it from the workspace, so only the packaged app fails to load.
  it('ships every required peer of every packaged module', async () => {
    const modules = await collectProductionModules()
    const versions = new Map<string, string[]>()
    for (const node of modules) versions.set(node.name, [...(versions.get(node.name) ?? []), node.version])
    const unmet: string[] = []
    let checked = 0
    for (const node of modules) {
      const manifest = JSON.parse(readFileSync(path.join(node.dir, 'package.json'), 'utf8'))
      for (const [peer, range] of Object.entries<string>(manifest.peerDependencies ?? {})) {
        if (manifest.peerDependenciesMeta?.[peer]?.optional) continue
        checked++
        const shipped = versions.get(peer) ?? []
        if (!shipped.some((version) => satisfies(version, range))) {
          unmet.push(`${node.name} -> ${peer}@${range} (shipped: ${shipped.join(', ') || 'none'})`)
        }
      }
    }
    expect(checked).toBeGreaterThan(0)
    expect(unmet).toEqual([])
  }, 60_000)
})
