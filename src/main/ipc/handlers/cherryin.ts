import { IpcError } from '@shared/ipc/errors/IpcError'
import type { cherryinRequestSchemas } from '@shared/ipc/schemas/cherryin'
import type { IpcHandlersFor } from '@shared/ipc/types'

function unavailable(): never {
  throw new IpcError('CHERRYIN_DISABLED', 'CherryIN is disabled')
}

export const cherryinHandlers: IpcHandlersFor<typeof cherryinRequestSchemas> = {
  'cherryin.sign_in': unavailable,
  'cherryin.get_balance': unavailable,
  'cherryin.logout': unavailable
}
