import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'

import nativeManifest from './claudeCodeBinaryPackages.json'

export function claudeCodeBinaryManifest(root: string) {
  const project = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'))
  const require = createRequire(path.join(root, 'package.json'))
  const sdk = JSON.parse(
    readFileSync(path.join(path.dirname(require.resolve('@anthropic-ai/claude-agent-sdk')), 'package.json'), 'utf8')
  )
  if (sdk.version !== project.dependencies['@anthropic-ai/claude-agent-sdk']) {
    throw new Error('Claude SDK installation does not match package.json')
  }
  if (nativeManifest.version !== sdk.version) {
    throw new Error('Claude binary manifest does not match the installed SDK version')
  }
  const packages: Record<string, { name: string; integrity: string }> = {}
  const pinned: typeof packages = nativeManifest.packages
  for (const [name, version] of Object.entries(sdk.optionalDependencies)) {
    const target = name.replace('@anthropic-ai/claude-agent-sdk-', '')
    const pkg = pinned[target]
    if (version !== sdk.version || pkg?.name !== name || !pkg.integrity.startsWith('sha512-')) {
      throw new Error(`Missing pinned Claude binary integrity: ${name}@${version}`)
    }
    packages[target] = pkg
  }
  if (Object.keys(packages).length !== Object.keys(pinned).length) {
    throw new Error('Claude binary manifest contains unrecognized targets')
  }
  return { version: sdk.version as string, packages }
}
