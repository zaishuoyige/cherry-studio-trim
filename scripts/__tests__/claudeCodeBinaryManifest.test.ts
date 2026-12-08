import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { afterEach, expect, it } from 'vitest'

import { claudeCodeBinaryManifest } from '../claudeCodeBinaryManifest'
import pinned from '../claudeCodeBinaryPackages.json'

const root = mkdtempSync(path.join(os.tmpdir(), 'claude-manifest-'))
afterEach(() => rmSync(root, { recursive: true, force: true }))

it('verifies the pinned download metadata without installing the platform packages', () => {
  const sdkDir = path.join(root, 'node_modules/@anthropic-ai/claude-agent-sdk')
  mkdirSync(sdkDir, { recursive: true })
  const sdkManifest = {
    version: pinned.version,
    main: 'sdk.mjs',
    optionalDependencies: Object.fromEntries(Object.values(pinned.packages).map(({ name }) => [name, pinned.version]))
  }
  const writeProject = (version: string) =>
    writeFileSync(
      path.join(root, 'package.json'),
      JSON.stringify({ dependencies: { '@anthropic-ai/claude-agent-sdk': version } })
    )
  writeProject(pinned.version)
  writeFileSync(path.join(sdkDir, 'sdk.mjs'), '')
  writeFileSync(path.join(sdkDir, 'package.json'), JSON.stringify(sdkManifest))

  expect(claudeCodeBinaryManifest(root)).toEqual(pinned)

  writeProject('99.0.0')
  writeFileSync(path.join(sdkDir, 'package.json'), JSON.stringify({ ...sdkManifest, version: '99.0.0' }))
  expect(() => claudeCodeBinaryManifest(root)).toThrow('manifest does not match')
})
