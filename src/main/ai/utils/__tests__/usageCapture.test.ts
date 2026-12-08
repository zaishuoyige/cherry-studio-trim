import { describe, expect, it } from 'vitest'

import { CHERRY_CLOUD_PROVIDER_ID, CHERRYAI_PROVIDER_ID } from '@shared/data/presets/cherryai'

import { createAiUsageCaptureContext, resolveUsageFreeQuota } from '../usageCapture'

describe('resolveUsageFreeQuota & createAiUsageCaptureContext', () => {
  it('marks built-in CherryAI invocations as free quota', () => {
    expect(resolveUsageFreeQuota({ providerId: CHERRYAI_PROVIDER_ID, modelId: 'qwen' })).toBe(true)

    const context = createAiUsageCaptureContext({
      providerId: CHERRYAI_PROVIDER_ID,
      modelId: 'qwen',
      pricing: {
        input: { perMillionTokens: 0.1, currency: 'USD' },
        output: { perMillionTokens: 0.2, currency: 'USD' }
      },
      isFreeQuota: resolveUsageFreeQuota({ providerId: CHERRYAI_PROVIDER_ID, modelId: 'qwen' })
    })

    expect(context.pricingSnapshot?.isFreeQuota).toBe(true)
  })

  it('falls back to registry free-variant suffix when Cherry Cloud snapshot is unknown unless custom pricing is set', () => {
    expect(
      resolveUsageFreeQuota({
        providerId: CHERRY_CLOUD_PROVIDER_ID,
        modelId: 'deepseek-v4.1-flash-1017-free'
      })
    ).toBe(true)

    expect(
      resolveUsageFreeQuota({
        providerId: CHERRY_CLOUD_PROVIDER_ID,
        modelId: 'deepseek-v4.1-flash-1017-free',
        hasCustomPricing: true
      })
    ).toBeUndefined()
  })

  it('captures third-party free-variant models as free unless custom pricing overrides it, and omits flag for paid models', () => {
    expect(resolveUsageFreeQuota({ providerId: 'openrouter', modelId: 'deepseek/deepseek-r1:free' })).toBe(true)
    expect(
      resolveUsageFreeQuota({
        providerId: 'openrouter',
        modelId: 'deepseek/deepseek-r1:free',
        hasCustomPricing: true
      })
    ).toBe(false)

    const regularContext = createAiUsageCaptureContext({
      providerId: 'openai',
      modelId: 'gpt-4o',
      pricing: {
        input: { perMillionTokens: 2.5, currency: 'USD' },
        output: { perMillionTokens: 10, currency: 'USD' }
      },
      isFreeQuota: resolveUsageFreeQuota({ providerId: 'openai', modelId: 'gpt-4o' })
    })

    expect(regularContext.pricingSnapshot?.isFreeQuota).toBeUndefined()
    expect('isFreeQuota' in (regularContext.pricingSnapshot ?? {})).toBe(false)
  })
})
