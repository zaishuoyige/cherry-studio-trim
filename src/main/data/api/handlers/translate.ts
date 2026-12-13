/**
 * Translate API Handlers
 *
 * Implements custom translation language endpoints.
 * All input validation happens here at the system boundary.
 */

import { translateLanguageService } from '@data/services/TranslateLanguageService'
import {
  CreateTranslateLanguageSchema,
  type TranslateSchemas,
  UpdateTranslateLanguageSchema
} from '@shared/data/api/schemas/translate'
import type { HandlersFor } from '@shared/data/api/types'

export const translateHandlers: HandlersFor<TranslateSchemas> = {
  '/translate/languages': {
    GET: async () => {
      return translateLanguageService.list()
    },
    POST: async ({ body }) => {
      const parsed = CreateTranslateLanguageSchema.parse(body)
      return translateLanguageService.create(parsed)
    }
  },

  '/translate/languages/:langCode': {
    GET: async ({ params }) => {
      return translateLanguageService.getByLangCode(params.langCode)
    },
    PATCH: async ({ params, body }) => {
      const parsed = UpdateTranslateLanguageSchema.parse(body)
      return translateLanguageService.update(params.langCode, parsed)
    },
    DELETE: async ({ params }) => {
      translateLanguageService.delete(params.langCode)
      return undefined
    }
  }
}
