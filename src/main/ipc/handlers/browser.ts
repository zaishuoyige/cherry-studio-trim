import type { browserRequestSchemas } from '@shared/ipc/schemas/browser'
import type { IpcHandlersFor } from '@shared/ipc/types'

function removed(): never {
  throw new Error('Built-in browser is unavailable')
}

export const browserHandlers: IpcHandlersFor<typeof browserRequestSchemas> = {
  'browser.input.focused': removed,
  'browser.import.sources': removed,
  'browser.import.run': removed,
  'browser.data.clear': removed,
  'browser.pane.attach': removed,
  'browser.cursor.present': removed,
  'browser.cursor.arrive': removed,
  'browser.pane.detach': removed
}
