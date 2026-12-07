import { IpcError } from '@shared/ipc/errors/IpcError'
import type { cherryCloudRequestSchemas, CherryCloudStatus } from '@shared/ipc/schemas/cherryCloud'
import type { IpcHandlersFor } from '@shared/ipc/types'

const signedOut: CherryCloudStatus = {
  phase: 'signed-out',
  scopeId: '',
  revision: 0,
  accountId: null,
  displayName: null
}

function unavailable(): never {
  throw new IpcError('CHERRY_CLOUD_DISABLED', 'Cherry Cloud is disabled')
}

export const cherryCloudHandlers: IpcHandlersFor<typeof cherryCloudRequestSchemas> = {
  'cherry_cloud.status.get': async () => signedOut,
  'cherry_cloud.account_origin.get': unavailable,
  'cherry_cloud.login.start': unavailable,
  'cherry_cloud.subscription.start': unavailable,
  'cherry_cloud.amd_entry.open': unavailable,
  'cherry_cloud.login.cancel': async () => signedOut,
  'cherry_cloud.session.revoke': async () => signedOut,
  'cherry_cloud.models.sync': unavailable,
  'cherry_cloud.account.get': async () => ({
    status: signedOut,
    reason: 'initial',
    account: { freshness: 'unknown', error: null },
    models: { freshness: 'unknown', error: null },
    plans: { freshness: 'unknown', error: null }
  }),
  'cherry_cloud.account.refresh': async () => ({ outcome: 'signed-out', status: signedOut }),
  'cherry_cloud.account_portal.open': unavailable,
  'cherry_cloud.public_plans.get': unavailable,
  'cherry_cloud.amd_status.get': async () => null,
  'cherry_cloud.notifications.active.get': async () => false
}
