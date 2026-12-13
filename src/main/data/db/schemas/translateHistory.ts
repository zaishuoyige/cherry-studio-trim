import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'

import type { TranslateHistoryKind } from '@shared/data/types/translate'

import { createUpdateTimestamps, uuidPrimaryKeyOrdered } from './_columnHelpers'
import { translateLanguageTable } from './translateLanguage'

/** Retains standalone translation history and file links from earlier installations. */
export const translateHistoryTable = sqliteTable(
  'translate_history',
  {
    id: uuidPrimaryKeyOrdered(),
    kind: text().$type<TranslateHistoryKind>().notNull().default('text'),
    sourceText: text().notNull(),
    targetText: text().notNull(),
    sourceLanguage: text().references(() => translateLanguageTable.langCode, { onDelete: 'set null' }),
    targetLanguage: text().references(() => translateLanguageTable.langCode, { onDelete: 'set null' }),
    star: integer({ mode: 'boolean' }).notNull().default(false),
    ...createUpdateTimestamps
  },
  (t) => [
    index('translate_history_created_at_idx').on(t.createdAt),
    index('translate_history_star_created_at_idx').on(t.star, t.createdAt)
  ]
)
