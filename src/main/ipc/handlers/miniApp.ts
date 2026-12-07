import type { miniAppRequestSchemas } from '@shared/ipc/schemas/miniApp'
import type { IpcHandlersFor } from '@shared/ipc/types'

function removed(): never {
  throw new Error('Mini apps are unavailable')
}

export const miniAppHandlers: IpcHandlersFor<typeof miniAppRequestSchemas> = {
  'mini_app.settings.set_logo': removed,
  'mini_app.install.pick_and_preview': removed,
  'mini_app.install.preview_file': removed,
  'mini_app.install.preview_url': removed,
  'mini_app.install.preview_builtin': removed,
  'mini_app.install.confirm': removed,
  'mini_app.install.cancel_preview': removed,
  'mini_app.uninstall': removed,
  'mini_app.runtime.prepare': removed,
  'mini_app.detail': removed,
  'mini_app.activity.list': removed,
  'mini_app.activity.clear': removed,
  'mini_app.activity.open_folder': removed,
  'mini_app.runtime.set_visible': removed,
  'mini_app.clear_data': removed,
  'mini_app.grant.approve_pending': removed,
  'mini_app.grant.snooze_pending': removed,
  'mini_app.grant.approve': removed,
  'mini_app.grant.revoke': removed,
  'mini_app.update.check': removed,
  'mini_app.update.check_on_open': removed,
  'mini_app.update.apply': removed,
  'mini_app.update.rollback': removed
}
