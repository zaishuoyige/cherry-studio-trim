import { application } from '@application'
import { defineUtilityProcess } from '@main/core/utilityProcess/defineUtilityProcess'
import type {
  UtilityProcessContract,
  UtilityProcessDefinition,
  UtilityProcessMethod,
  UtilityProcessStreamMethod
} from '@main/core/utilityProcess/types'

import type { AsrSegment, AsrTranscribePayload } from '../capabilities/asr/protocol'
import type { SharedArtifactId } from '../catalog/types'
import { localModelStorageService } from '../installation/LocalModelStorageService'
import { resolveLocalInferenceProfile } from './inferenceAcceleration'
import type { InferenceInitData, LocalInferenceRuntimeProfile } from './protocol'

export type AsrInferenceContract = {
  methods: {
    transcribe: UtilityProcessMethod<AsrTranscribePayload, { text: string; segments: AsrSegment[] }>
  }
  streams: {
    transcribe: UtilityProcessStreamMethod<
      { modelDir: string; sampleRate: number },
      { metadata: { startFrame: number }; payload: Uint8Array },
      {
        metadata:
          | { type: 'ready' }
          | { type: 'revision'; revision: number; text: string; provisionalStart: number; final: boolean }
      },
      { text: string }
    >
  }
}

const INFERENCE_IDLE_TIMEOUT_MS = 60 * 1000

type RuntimeProfileResolver = () => LocalInferenceRuntimeProfile

export type InferenceProcessDefinition<Contract extends UtilityProcessContract> = UtilityProcessDefinition<
  Contract,
  InferenceInitData
> &
  Readonly<{ resolveRuntimeProfile: RuntimeProfileResolver }>

function resolveConfiguredRuntimeProfile(): LocalInferenceRuntimeProfile {
  return resolveLocalInferenceProfile(
    application.get('PreferenceService').get('feature.local_model.hardware_acceleration.enabled')
  )
}

function createInferenceInitData(
  artifacts: readonly SharedArtifactId[],
  resolveRuntimeProfile: RuntimeProfileResolver
): InferenceInitData {
  return {
    appPath: application.getPath('app.root'),
    artifactPaths: Object.fromEntries(artifacts.map((id) => [id, localModelStorageService.artifactPath(id)])),
    runtimeProfile: resolveRuntimeProfile()
  }
}

export function defineInferenceProcess<Contract extends UtilityProcessContract>({
  artifacts,
  id,
  entry,
  resolveRuntimeProfile = resolveConfiguredRuntimeProfile
}: {
  artifacts: readonly SharedArtifactId[]
  id: string
  entry: string
  resolveRuntimeProfile?: RuntimeProfileResolver
}): InferenceProcessDefinition<Contract> {
  const definition = defineUtilityProcess<Contract, InferenceInitData>({
    id,
    entry,
    cancellation: 'terminate',
    idleTimeoutMs: INFERENCE_IDLE_TIMEOUT_MS,
    createInitData: () => createInferenceInitData(artifacts, resolveRuntimeProfile)
  })
  return Object.freeze({ ...definition, resolveRuntimeProfile })
}
