import { describe, expect, it } from 'vitest'

import { CreateTranslateLanguageSchema, UpdateTranslateLanguageSchema } from '@shared/data/api/schemas/translate'

describe('Translate handler validation (Zod schemas)', () => {
  describe('CreateTranslateLanguageSchema', () => {
    it('should accept valid dto', () => {
      const result = CreateTranslateLanguageSchema.parse({
        langCode: 'ja-jp',
        value: 'Japanese',
        emoji: '\uD83C\uDDEF\uD83C\uDDF5'
      })
      expect(result.langCode).toBe('ja-jp')
    })

    it('should reject empty langCode', () => {
      expect(() =>
        CreateTranslateLanguageSchema.parse({ langCode: '', value: 'Test', emoji: '\uD83C\uDDEF\uD83C\uDDF5' })
      ).toThrow()
    })

    it('should reject invalid langCode format', () => {
      expect(() =>
        CreateTranslateLanguageSchema.parse({
          langCode: 'INVALID-CODE',
          value: 'Test',
          emoji: '\uD83C\uDDEF\uD83C\uDDF5'
        })
      ).toThrow()
    })

    it('should reject missing required fields', () => {
      expect(() => CreateTranslateLanguageSchema.parse({})).toThrow()
    })
  })

  describe('UpdateTranslateLanguageSchema', () => {
    it('should accept partial update', () => {
      const result = UpdateTranslateLanguageSchema.parse({ value: 'Updated' })
      expect(result.value).toBe('Updated')
    })

    it('should reject langCode (immutable)', () => {
      expect(() => UpdateTranslateLanguageSchema.parse({ langCode: 'ja-jp', value: 'Updated' })).toThrow()
    })

    it('should reject empty value', () => {
      expect(() => UpdateTranslateLanguageSchema.parse({ value: '' })).toThrow()
    })
  })
})
