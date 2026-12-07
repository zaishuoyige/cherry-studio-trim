import { createFileRoute } from '@tanstack/react-router'

import { AbsoluteFilePathSchema } from '@shared/types/file'

export const Route = createFileRoute('/app/notes')({
  validateSearch: (search: Record<string, unknown>): { notePath?: string } => ({
    notePath: AbsoluteFilePathSchema.safeParse(search.notePath).data
  })
})
