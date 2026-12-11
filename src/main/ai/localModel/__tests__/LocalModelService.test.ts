import fs from 'node:fs'

import { MockMainCacheServiceUtils } from '@test-mocks/main/CacheService'
import { MockMainPreferenceServiceUtils } from '@test-mocks/main/PreferenceService'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { LOCAL_MODEL_STATUS_CACHE_KEY, type LocalModelStatusSnapshot } from '@shared/data/presets/localModel'

import { LOCAL_MODEL_BUNDLES } from '../catalog/catalog'
import type { InstallState } from '../catalog/types'

const KOKORO = 'kokoro-multi-lang-v1.1'
const QWEN_ASR = 'qwen3-asr-1.7b-8bit'
const ASR = 'funasr-nano-int8'

const { scanBundleFiles, isArtifactReady, removeArtifactIfUnused, sweepStaleDownloads } = vi.hoisted(() => ({
  scanBundleFiles: vi.fn(),
  isArtifactReady: vi.fn(),
  removeArtifactIfUnused: vi.fn(),
  sweepStaleDownloads: vi.fn()
}))

const { terminateAsrRuntime } = vi.hoisted(() => ({
  terminateAsrRuntime: vi.fn(async (after: () => Promise<unknown>) => after())
}))

vi.mock('@application', async () => {
  const { mockApplicationFactory } = await import('@test-mocks/main/application')
  const result = mockApplicationFactory()
  const originalGet = result.application.get.getMockImplementation()!
  result.application.get.mockImplementation((name: string) => {
    if (name === 'AsrInferenceService')
      return { removeModelThen: (_id: string, after: () => Promise<unknown>) => terminateAsrRuntime(after) }
    return originalGet(name)
  })
  return result
})

vi.mock('../installation/LocalModelStorageService', () => ({
  localModelStorageService: {
    scanBundleFiles,
    isArtifactReady,
    isArtifactSupported: () => true,
    isBundleSupported: () => true,
    removeArtifactIfUnused,
    sweepStaleDownloads,
    bundleInstallDir: () => '/install',
    bundleRootDir: () => '/install',
    pendingBundleFiles: () => [],
    reserveArtifacts: vi.fn(async () => () => {})
  }
}))

const { LocalModelService } = await import('../LocalModelService')
const localModelService = new LocalModelService()

const INSTALLED: InstallState = { status: 'installed' }
const ABSENT: InstallState = { status: 'not_installed' }

function onDisk(states: Partial<Record<string, InstallState>>): void {
  scanBundleFiles.mockImplementation((bundle: { id: string }) => states[bundle.id] ?? ABSENT)
}

beforeEach(() => {
  vi.clearAllMocks()
  MockMainCacheServiceUtils.resetMocks()
  MockMainPreferenceServiceUtils.resetMocks()
  isArtifactReady.mockReturnValue(true)
  removeArtifactIfUnused.mockResolvedValue(true)
  sweepStaleDownloads.mockResolvedValue(undefined)
  onDisk({})
  vi.spyOn(fs.promises, 'rm').mockResolvedValue(undefined)
})

describe('lifecycle', () => {
  it('sweeps every bundle on init and keeps going when one sweep fails', async () => {
    sweepStaleDownloads.mockRejectedValueOnce(new Error('EACCES'))

    await expect(localModelService._doInit()).resolves.toBeUndefined()

    const swept = sweepStaleDownloads.mock.calls.map((call) => call[0].id).sort()
    expect(swept).toEqual(Object.keys(LOCAL_MODEL_BUNDLES).sort())
  })

  it('waits for all startup sweeps touching a shared runtime before starting a download', async () => {
    let releaseSweep!: () => void
    sweepStaleDownloads.mockImplementation((bundle: { id: string }) => {
      if (bundle.id === ASR) {
        return new Promise<void>((resolve) => {
          releaseSweep = resolve
        })
      }
      return Promise.resolve()
    })

    const init = localModelService._doInit()
    await vi.waitFor(() => expect(releaseSweep).toBeDefined())

    let sourceResolved = false
    let releaseSource!: () => void
    const download = localModelService.download(KOKORO, () => {
      sourceResolved = true
      return new Promise((resolve) => {
        releaseSource = () => resolve('global-first')
      })
    })

    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(sourceResolved).toBe(false)

    releaseSweep()
    await init
    await vi.waitFor(() => expect(sourceResolved).toBe(true))

    await localModelService.cancel(KOKORO)
    releaseSource()
    await expect(download).resolves.toBe('cancelled')
  })

  it('cancels an in-flight download on stop instead of leaving it to die with the process', async () => {
    const download = localModelService.download(KOKORO, () => new Promise(() => {}))

    await localModelService._doStop()

    await expect(download).resolves.toBe('cancelled')
    expect(MockMainCacheServiceUtils.getSharedCacheValue(LOCAL_MODEL_STATUS_CACHE_KEY)?.[KOKORO]).toEqual({
      status: 'not_downloaded',
      percent: 0
    })
  })

  it('waits for an in-flight removal on stop so the bundle directory is not left half-deleted', async () => {
    onDisk({ [QWEN_ASR]: INSTALLED })
    let finishRemoval!: () => void
    vi.mocked(fs.promises.rm).mockReturnValueOnce(new Promise<void>((resolve) => (finishRemoval = resolve)))
    const removal = localModelService.remove(QWEN_ASR)

    let stopped = false
    const stop = localModelService._doStop().then(() => (stopped = true))
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(stopped).toBe(false)

    finishRemoval()
    await stop
    await expect(removal).resolves.toEqual({ removed: true })
  })
})

describe('status snapshots', () => {
  it('refreshes the shared snapshot from the files on disk', () => {
    onDisk({ [KOKORO]: INSTALLED })

    expect(localModelService.refreshStatus(KOKORO)).toEqual({ status: 'ready' })
    expect(MockMainCacheServiceUtils.getSharedCacheValue(LOCAL_MODEL_STATUS_CACHE_KEY)).toEqual({
      [KOKORO]: { status: 'ready', percent: 100 }
    })
  })

  it('publishes the missing-runtime hint with the installed model files', () => {
    onDisk({ [QWEN_ASR]: INSTALLED })
    isArtifactReady.mockReturnValue(false)

    expect(localModelService.refreshStatus(QWEN_ASR)).toEqual({
      status: 'not_downloaded',
      hintCode: 'missing_shared_runtime'
    })
    expect(MockMainCacheServiceUtils.getSharedCacheValue(LOCAL_MODEL_STATUS_CACHE_KEY)?.[QWEN_ASR]).toEqual({
      status: 'not_downloaded',
      percent: 0,
      hintCode: 'missing_shared_runtime'
    })
  })

  it('preserves other bundle snapshots when publishing one bundle', () => {
    const asrSnapshot = { status: 'downloading', percent: 42 } satisfies LocalModelStatusSnapshot
    MockMainCacheServiceUtils.setSharedCacheValue(LOCAL_MODEL_STATUS_CACHE_KEY, { [QWEN_ASR]: asrSnapshot })

    localModelService.refreshStatus(KOKORO)

    const snapshots = MockMainCacheServiceUtils.getSharedCacheValue(LOCAL_MODEL_STATUS_CACHE_KEY)
    expect(snapshots?.[QWEN_ASR]).toBe(asrSnapshot)
    expect(snapshots?.[KOKORO]).toEqual({ status: 'not_downloaded', percent: 0 })
  })
})

describe('LocalModelService readiness', () => {
  it('answers for the capability, not for a specific bundle', () => {
    onDisk({ [ASR]: INSTALLED })

    expect(localModelService.isDefaultModelReady('asr')).toBe(true)
    expect(localModelService.isDefaultModelReady('tts')).toBe(false)
  })

  it('is false while the shared runtime the model needs is missing', () => {
    onDisk({ [ASR]: INSTALLED })
    isArtifactReady.mockReturnValue(false)

    expect(localModelService.isDefaultModelReady('asr')).toBe(false)
  })
})

describe('shared artifact cleanup', () => {
  it('drops a runtime once no model has files on disk', async () => {
    await localModelService.remove(ASR)

    expect(removeArtifactIfUnused).toHaveBeenCalledWith('sherpa-onnx')
  })

  it('keeps a runtime another installed model still requires', async () => {
    onDisk({ [KOKORO]: INSTALLED })

    await localModelService.remove(ASR)

    expect(removeArtifactIfUnused).not.toHaveBeenCalledWith('sherpa-onnx')
  })

  it('preserves MLX for installed TTS when Qwen3 ASR is removed', async () => {
    onDisk({ 'qwen3-tts-0.6b-customvoice-8bit': INSTALLED })
    removeArtifactIfUnused.mockImplementation(async (id) => {
      if (id === 'mlx-node') throw new Error('Live TTS runtime would be deleted')
      return true
    })
    await expect(localModelService.remove(QWEN_ASR)).resolves.toEqual({ removed: true })
    expect(removeArtifactIfUnused.mock.calls.flat()).not.toContain('mlx-node')
    expect(localModelService.isModelReady('qwen3-tts-0.6b-customvoice-8bit')).toBe(true)
    expect(localModelService.isModelReady(QWEN_ASR)).toBe(false)
  })

  it('does not let a locked runtime turn cleanup into a failure', async () => {
    removeArtifactIfUnused.mockRejectedValueOnce(new Error('EBUSY'))

    await expect(localModelService.remove(ASR)).resolves.toEqual({ removed: true })
  })
})

describe('removing the ASR model', () => {
  it('releases the ASR process before deleting model files and its unused runtime', async () => {
    await localModelService.remove(ASR)

    expect(terminateAsrRuntime).toHaveBeenCalledOnce()
    expect(removeArtifactIfUnused).toHaveBeenCalledWith('sherpa-onnx')
  })
})
