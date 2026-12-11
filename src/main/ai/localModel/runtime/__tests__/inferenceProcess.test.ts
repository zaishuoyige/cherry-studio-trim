import { MockMainPreferenceServiceUtils } from '@test-mocks/main/PreferenceService'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@application', async () => {
  const { mockApplicationFactory } = await import('@test-mocks/main/application')
  return mockApplicationFactory()
})

vi.mock('../../installation/LocalModelStorageService', () => ({
  localModelStorageService: { artifactPath: (id: string) => `/bindings/${id}.node` }
}))

const { asrInferenceProcess } = await import('../../capabilities/asr/AsrInferenceService')

const HARDWARE_KEY = 'feature.local_model.hardware_acceleration.enabled'

beforeEach(() => {
  MockMainPreferenceServiceUtils.resetMocks()
  // Pinned off so the resolved profile is `cpu` on every host platform.
  MockMainPreferenceServiceUtils.setPreferenceValue(HARDWARE_KEY, false)
})

describe('inference process definitions', () => {
  it('uses the capability-owned ASR profile policy for process initialization', async () => {
    MockMainPreferenceServiceUtils.setPreferenceValue(HARDWARE_KEY, true)

    const initData = await asrInferenceProcess.createInitData!()

    expect(Object.keys(initData).sort()).toEqual(['appPath', 'artifactPaths', 'runtimeProfile'])
    expect(initData.artifactPaths).toEqual({
      'sherpa-onnx': '/bindings/sherpa-onnx.node',
      'mlx-node': '/bindings/mlx-node.node'
    })
    expect(initData.runtimeProfile).toBe(asrInferenceProcess.resolveRuntimeProfile())
    expect(initData.runtimeProfile.id).toBe('cpu')
  })
})
