import type * as z from 'zod'

import { type TranslateLanguage, TranslateLanguageSchema } from '../../types/translate'

export const CreateTranslateLanguageSchema = TranslateLanguageSchema.pick({
  langCode: true,
  value: true,
  emoji: true
})
/**
 * DTO for creating a translate language. Uses `.strict()` — unknown fields
 * are rejected rather than silently stripped, matching `UpdateTranslateLanguageSchema`.
 */
export type CreateTranslateLanguageDto = z.infer<typeof CreateTranslateLanguageSchema>

export const UpdateTranslateLanguageSchema = TranslateLanguageSchema.pick({
  value: true,
  emoji: true
}).partial()
/**
 * DTO for updating a translate language. Uses `.strict()` — unknown fields
 * (including `langCode`) are rejected, not silently stripped.
 */
export type UpdateTranslateLanguageDto = z.infer<typeof UpdateTranslateLanguageSchema>

// ============================================================================
// API Schema Definitions
// ============================================================================

export type TranslateSchemas = {
  '/translate/languages': {
    /** List all translate languages */
    GET: {
      response: TranslateLanguage[]
    }
    /** Create a new translate language */
    POST: {
      body: CreateTranslateLanguageDto
      response: TranslateLanguage
    }
  }

  '/translate/languages/:langCode': {
    /** Get a translate language by langCode */
    GET: {
      params: { langCode: string }
      response: TranslateLanguage
    }
    /** Update a translate language (value/emoji only, langCode is immutable) */
    PATCH: {
      params: { langCode: string }
      body: UpdateTranslateLanguageDto
      response: TranslateLanguage
    }
    /** Delete a translate language */
    DELETE: {
      params: { langCode: string }
      response: void
    }
  }
}
