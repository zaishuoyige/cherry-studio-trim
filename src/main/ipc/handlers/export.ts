import { ExportService } from '@main/services/ExportService'
import type { exportRequestSchemas } from '@shared/ipc/schemas/export'
import type { IpcHandlersFor } from '@shared/ipc/types'

// Both are plain, non-lifecycle classes; a single module-level instance backs the routes.
const exportService = new ExportService()

export const exportHandlers: IpcHandlersFor<typeof exportRequestSchemas> = {
  'export.word.from_markdown': async ({ markdown, fileName }, ctx) => {
    return exportService.exportToWord(markdown, fileName, ctx.senderId)
  }
}
