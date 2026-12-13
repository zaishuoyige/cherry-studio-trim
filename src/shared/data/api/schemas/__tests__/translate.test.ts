import { describe, expect, it } from 'vitest'

import { PersistedLangCodeSchema, TranslateLangCodeSchema } from '../../../preference/preferenceTypes'
import { TranslateLanguageSchema } from '../../../types/translate'
import { CreateTranslateLanguageSchema } from '../translate'

describe('PersistedLangCodeSchema', () => {
  it.each(['en-us', 'zh-cn', 'ja', 'ja-jp', 'zh-tw', 'fr-fr'])('accepts %s', (code) => {
    expect(PersistedLangCodeSchema.safeParse(code).success).toBe(true)
  })

  it('rejects the "unknown" UI sentinel so it cannot leak into the DB', () => {
    expect(PersistedLangCodeSchema.safeParse('unknown').success).toBe(false)
  })

  it.each(['', 'EN-US', 'NOT-A-CODE', 'a', 'toolong-toolong-toolong', 'zh_cn'])('rejects %s', (bad) => {
    expect(PersistedLangCodeSchema.safeParse(bad).success).toBe(false)
  })
})

describe('TranslateLangCodeSchema (permissive, UI/detection)', () => {
  it('accepts the "unknown" UI sentinel', () => {
    expect(TranslateLangCodeSchema.safeParse('unknown').success).toBe(true)
  })

  it('accepts real lang codes via the widened union', () => {
    expect(TranslateLangCodeSchema.safeParse('en-us').success).toBe(true)
  })

  it('still rejects malformed values', () => {
    expect(TranslateLangCodeSchema.safeParse('NOT-A-CODE').success).toBe(false)
  })
})

describe('Translate API DTOs reject the "unknown" sentinel at the persistence boundary', () => {
  it('CreateTranslateLanguageSchema rejects unknown langCode', () => {
    expect(
      CreateTranslateLanguageSchema.safeParse({ langCode: 'unknown', value: 'Unknown', emoji: '🏳️' }).success
    ).toBe(false)
  })

  it('CreateTranslateLanguageSchema accepts a real langCode', () => {
    expect(CreateTranslateLanguageSchema.safeParse({ langCode: 'xx-yy', value: 'Custom', emoji: '🌐' }).success).toBe(
      true
    )
  })

  it('CreateTranslateLanguageSchema rejects server-managed fields from picked entity schema', () => {
    expect(
      CreateTranslateLanguageSchema.safeParse({
        langCode: 'xx-yy',
        value: 'Custom',
        emoji: '🌐',
        createdAt: '2026-01-01T00:00:00.000Z'
      }).success
    ).toBe(false)
  })
})

describe('Translate entity schemas are strict', () => {
  it('TranslateLanguageSchema rejects unknown fields', () => {
    expect(
      TranslateLanguageSchema.safeParse({
        langCode: 'en-us',
        value: 'English',
        emoji: '🇺🇸',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
        extra: true
      }).success
    ).toBe(false)
  })
})
