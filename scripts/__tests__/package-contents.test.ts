import { readFileSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'

import { describe, expect, it } from 'vitest'
import { parse } from 'yaml'

import { getNativeModuleFilters } from '../packaging/before-pack'

const projectRoot = path.resolve(import.meta.dirname, '../..')
const require = createRequire(import.meta.url)
const builderRequire = createRequire(require.resolve('electron-builder'))
const { FileMatcher } = builderRequire('app-builder-lib/out/fileMatcher')
const config = parse(readFileSync(path.join(projectRoot, 'electron-builder.yml'), 'utf8')) as { files: string[] }
const fileStat = statSync(path.join(projectRoot, 'package.json'))

function includesFile(filename: string, patterns = config.files): boolean {
  return new FileMatcher(projectRoot, projectRoot, (value: string) => value, patterns).createFilter()(
    path.join(projectRoot, filename),
    fileStat
  )
}

describe('packaged dependency contents', () => {
  it.each(['node_modules', 'node_modules/consumer/node_modules'])(
    'excludes SQLite build inputs and cached binaries under %s while preserving its runtime',
    (modules) => {
      const root = `${modules}/better-sqlite3`
      for (const file of [
        'deps/sqlite3/sqlite3.c',
        'build/Release/obj/gen/sqlite3/sqlite3.c',
        'build/Release/better_sqlite3.node',
        'bin/darwin-x64-149/better-sqlite3.node',
        'src/better_sqlite3.cpp'
      ]) {
        expect(includesFile(`${root}/${file}`), file).toBe(false)
      }
      for (const file of ['package.json', 'lib/database.js']) {
        expect(includesFile(`${root}/${file}`), file).toBe(true)
      }
    }
  )

  it.each([
    ['darwin', 'arm64'],
    ['darwin', 'x64'],
    ['linux', 'arm64'],
    ['linux', 'x64'],
    ['win32', 'arm64'],
    ['win32', 'x64']
  ])('ships only the %s %s SQLite prebuild', (platform, arch) => {
    const patterns = [...config.files, ...getNativeModuleFilters(platform, arch)]
    for (const modules of ['node_modules', 'node_modules/consumer/node_modules']) {
      for (const targetPlatform of ['darwin', 'linux', 'linuxmusl', 'win32']) {
        for (const targetArch of ['arm64', 'x64']) {
          const file = `${modules}/better-sqlite3/prebuilds/${targetPlatform}-${targetArch}.node`
          expect(includesFile(file, patterns), file).toBe(targetPlatform === platform && targetArch === arch)
        }
      }
    }
  })

  it.each(['x64', 'arm64'])('keeps the matching Windows %s sandbox and terminal binaries', (arch) => {
    const patterns = [...config.files, ...getNativeModuleFilters('win32', arch)]
    const otherArch = arch === 'x64' ? 'arm64' : 'x64'
    const modules = 'node_modules/consumer/node_modules'
    const sandbox = `${modules}/@microsoft/mxc-sdk/bin`
    const pty = `${modules}/node-pty/prebuilds`

    for (const file of [
      `${sandbox}/${arch}/mxc_ffi.dll`,
      `${sandbox}/${arch}/wxc-exec.exe`,
      `${sandbox}/${arch}/mxc-wslc-gateway.tar`,
      `${pty}/win32-${arch}/pty.node`
    ]) {
      expect(includesFile(file, patterns), file).toBe(true)
    }
    for (const file of [
      `${sandbox}/${arch}/libmxc_ffi.so`,
      `${sandbox}/${arch}/lxc-exec`,
      `${sandbox}/${otherArch}/mxc_ffi.dll`,
      `${pty}/darwin-${arch}/pty.node`,
      `${pty}/win32-${otherArch}/pty.node`
    ]) {
      expect(includesFile(file, patterns), file).toBe(false)
    }
  })

  it('ships the Sherpa ONNX wrapper for on-demand voice inference', () => {
    expect(includesFile('node_modules/sherpa-onnx-node/sherpa-onnx.js')).toBe(true)
  })
})
