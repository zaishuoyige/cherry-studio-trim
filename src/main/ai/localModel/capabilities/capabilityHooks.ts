import { application } from '@application'
import type { LocalModelBundleId, LocalModelCapability } from '@shared/data/presets/localModel'

import type { CapabilityHooks } from '../installation/BundleInstaller'

const CAPABILITY_HOOKS: Record<LocalModelCapability, (modelId: LocalModelBundleId) => CapabilityHooks> = {
  tts: (modelId) => ({
    terminateRuntimeThen: (after) => application.get('TtsInferenceService').removeModelThen(modelId, after)
  }),
  asr: (modelId) => ({
    terminateRuntimeThen: (after) => application.get('AsrInferenceService').removeModelThen(modelId, after)
  })
}

export function capabilityHooksFor(capability: LocalModelCapability, modelId: LocalModelBundleId): CapabilityHooks {
  return CAPABILITY_HOOKS[capability](modelId)
}
