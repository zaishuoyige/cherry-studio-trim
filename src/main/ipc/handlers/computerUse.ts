import type { computerUseRequestSchemas } from '@shared/ipc/schemas/computerUse'
import type { IpcHandlersFor } from '@shared/ipc/types'

function removed(): never {
  throw new Error('Computer Use is unavailable')
}

export const computerUseHandlers: IpcHandlersFor<typeof computerUseRequestSchemas> = {
  'computer_use.revoke_approval': removed,
  'computer_use.get_approvals': async () => [],
  'computer_use.respond_approval': removed,
  'computer_use.get_call_apps': async () => [],
  'computer_use.get_app_icon': async () => ({ status: 'unavailable' }),
  'computer_use.get_controls': async () => [],
  'computer_use.stop_app': removed,
  'computer_use.stop_all': removed,
  'computer_use.get_permission_status': removed,
  'computer_use.request_permissions': removed
}
