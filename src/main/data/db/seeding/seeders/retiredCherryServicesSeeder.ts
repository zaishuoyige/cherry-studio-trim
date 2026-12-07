import { and, eq, inArray, or, sql } from 'drizzle-orm'

import { assistantTable } from '@data/db/schemas/assistant'
import { preferenceTable } from '@data/db/schemas/preference'
import { userModelTable } from '@data/db/schemas/userModel'
import { userProviderTable } from '@data/db/schemas/userProvider'
import { CHERRYAI_PROVIDER_ID, CHERRY_CLOUD_PROVIDER_ID } from '@shared/data/presets/cherryai'
import { SystemProviderIds } from '@shared/utils/systemProviderId'

import type { DbType, ISeeder } from '../../types'

const retiredIds = [CHERRYAI_PROVIDER_ID, CHERRY_CLOUD_PROVIDER_ID, SystemProviderIds.cherryin]

export class RetiredCherryServicesSeeder implements ISeeder {
  readonly name = 'retiredCherryServices'
  readonly version = '1'
  readonly description = 'Remove active references to retired Cherry services'

  run(db: DbType): void {
    db.transaction((tx) => {
      const retiredProviders = or(
        inArray(userProviderTable.providerId, retiredIds),
        inArray(userProviderTable.presetProviderId, retiredIds)
      )
      const providerIds = tx
        .select({ id: userProviderTable.providerId })
        .from(userProviderTable)
        .where(retiredProviders)
      const retiredModels = inArray(userModelTable.providerId, providerIds)
      const modelIds = tx.select({ id: userModelTable.id }).from(userModelTable).where(retiredModels)
      tx.update(assistantTable).set({ modelId: null }).where(inArray(assistantTable.modelId, modelIds)).run()
      tx.delete(preferenceTable)
        .where(
          or(
            eq(preferenceTable.key, 'app.user.id'),
            and(
              inArray(preferenceTable.key, [
                'chat.default_model_id',
                'feature.quick_assistant.model_id',
                'feature.translate.model_id',
                'chat.context_settings.compress.model_id',
                'feature.paintings.default_model_id',
                'feature.openclaw.selected_model_id'
              ]),
              inArray(sql`json_extract(${preferenceTable.value}, '$')`, modelIds)
            )
          )
        )
        .run()
      tx.update(userModelTable).set({ isEnabled: false, isHidden: true }).where(retiredModels).run()
      tx.update(userProviderTable).set({ isEnabled: false }).where(retiredProviders).run()
    })
  }
}
