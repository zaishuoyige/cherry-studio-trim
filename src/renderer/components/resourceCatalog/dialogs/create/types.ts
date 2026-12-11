import type { ResourceCreateValues } from '@renderer/types/resourceCatalog'
import type { UniqueModelId } from '@shared/data/types/model'

export type ResourceCreateWizardKind = 'assistant'

/**
 * An uploaded avatar held until the resource exists. An Agent sends the bytes with its create command;
 * an Assistant saves them right after create.
 */
export type AvatarImageDraft = {
  /** Prepared by `prepareAvatarImage`. */
  data: Uint8Array<ArrayBuffer>
  previewUrl: string
}

/**
 * Internal react-hook-form state for the stepped create wizard.
 *
 * Field names are deliberately aligned with the shared edit-dialog field
 * components (`avatar`, `name`, `description`, `modelId`) so those components
 * can be reused as-is. `knowledgeBaseIds` is shared by both kinds, while
 * `skillIds` is set by the Agent capability step or by auto create.
 */
export type ResourceCreateWizardFormValues = {
  avatar: string
  /** Shown instead of `avatar` while set; the emoji stays the fallback. */
  avatarImage: AvatarImageDraft | null
  name: string
  description: string
  /** Agent runtime driver. Ignored for the assistant kind. */
  /** Agent permission policy. Ignored for the assistant kind. */
  modelId: UniqueModelId | null
  prompt: string
  // assistant step 3 / agent step 4
  // agent step 3
  // agent MCP step, or auto create
  mcpServerIds: string[]
  // set only by auto create
  enableWebSearch: boolean
  // agent tools step
  // agent advanced step: reply language, heartbeat, env vars
}

/**
 * Validated submit payload handed to the caller's `onSubmit`. `modelId` is
 * guaranteed non-null (both the basic step and the entry view require a model).
 */
export type ResourceCreateWizardValues = Pick<
  ResourceCreateValues,
  'avatar' | 'name' | 'modelId' | 'description' | 'prompt' | 'mcpServerIds' | 'enableWebSearch'
>
