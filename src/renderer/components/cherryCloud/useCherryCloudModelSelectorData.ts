import { useCallback, useMemo } from 'react'

import { usePersistCache } from '@data/hooks/useCache'
import {
  useModelSelectorData,
  type ModelSelectorFilter,
  type UseModelSelectorDataOptions
} from '@renderer/components/ModelSelector'
import { getModelDisplayTags } from '@renderer/components/tags/Model'
import { useCherryCloudModelAvailability } from '@renderer/hooks/useCherryCloudModelAvailability'
import { useProviders } from '@renderer/hooks/useProvider'
import { CHERRY_CLOUD_PROVIDER_ID, CHERRYAI_PROVIDER_ID } from '@shared/data/presets/cherryai'
import type { Model } from '@shared/data/types/model'
import type { Provider } from '@shared/data/types/provider'

const CHERRY_CLOUD_SELECTOR_PROVIDER_IDS = [CHERRYAI_PROVIDER_ID, CHERRY_CLOUD_PROVIDER_ID] as const

export function useCherryCloudModelSelectorPolicy({
  enabled = true,
  includeAgentOnlyModels = false,
  filter,
  prioritizedProviderIds
}: Pick<UseModelSelectorDataOptions, 'enabled' | 'includeAgentOnlyModels' | 'filter' | 'prioritizedProviderIds'>) {
  const availability = useCherryCloudModelAvailability(enabled)
  const [isCherryAIPinned, setCherryAIPinned] = usePersistCache('ui.model_selector.cherryai_pinned')
  const { providers } = useProviders({ enabled: true }, { enabled })
  const orderedProviderIds = useMemo(() => {
    if (isCherryAIPinned) return [...CHERRY_CLOUD_SELECTOR_PROVIDER_IDS, ...(prioritizedProviderIds ?? [])]

    const otherProviderIds = [...(prioritizedProviderIds ?? []), ...providers.map(({ id }) => id)].filter(
      (id) => !CHERRY_CLOUD_SELECTOR_PROVIDER_IDS.some((cloudId) => cloudId === id)
    )
    return [...otherProviderIds, ...CHERRY_CLOUD_SELECTOR_PROVIDER_IDS]
  }, [isCherryAIPinned, prioritizedProviderIds, providers])
  const { isModelHidden, isModelFree, getModelDescription, isModelUnavailable } = availability
  const modelFilter = useCallback<ModelSelectorFilter>(
    (model, provider) => !isModelHidden(model, includeAgentOnlyModels) && (filter?.(model, provider) ?? true),
    [isModelHidden, filter, includeAgentOnlyModels]
  )
  const getModelPresentation = useCallback(
    (model: Model, provider: Provider) => {
      const staticTags = getModelDisplayTags(model, undefined, provider)
      const tags = isModelFree(model) && !staticTags.includes('free') ? [...staticTags, 'free' as const] : staticTags
      return {
        tags,
        description: getModelDescription(model),
        disabled: isModelUnavailable(model),
        priority: isModelFree(model) ? 1 : 0
      }
    },
    [getModelDescription, isModelFree, isModelUnavailable]
  )
  return {
    availability,
    modelFilter,
    getModelPresentation,
    prioritizedProviderIds: orderedProviderIds,
    isCherryAIPinned,
    setCherryAIPinned
  }
}

/** Cloud-aware resolution for consumers that classify saved selections without rendering a picker. */
export function useCherryCloudModelSelectorData(options: UseModelSelectorDataOptions) {
  const { availability, modelFilter, getModelPresentation, prioritizedProviderIds } =
    useCherryCloudModelSelectorPolicy(options)
  const composition = useMemo(
    () => ({
      getModelPresentation,
      providerGroups: [{ id: CHERRYAI_PROVIDER_ID, providerIds: CHERRY_CLOUD_SELECTOR_PROVIDER_IDS }]
    }),
    [getModelPresentation]
  )
  const data = useModelSelectorData({
    ...options,
    filter: modelFilter,
    prioritizedProviderIds,
    composition
  })
  return {
    ...data,
    cloudAvailabilityReady: availability.isAvailabilityReady,
    cloudAvailabilityError: availability.availabilityError
  }
}
