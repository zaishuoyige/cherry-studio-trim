import * as z from 'zod'

export const browserRefSchema = z.string().regex(/^e[1-9]\d*$/)

export const snapshotOptionsSchema = z
  .object({
    full: z.boolean().optional(),
    scope: browserRefSchema.optional(),
    maxChars: z.number().int().min(256).max(40_000).optional()
  })
  .strict()
