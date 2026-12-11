import { act, cleanup, fireEvent, render, type RenderResult, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Activity, type ComponentProps, type ReactNode, useState } from 'react'
import type * as ReactHookForm from 'react-hook-form'
import { useWatch } from 'react-hook-form'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { AutoConfigProgressView } from '@renderer/hooks/resourceCatalog'
import { toast } from '@renderer/services/toast'
import type { AgentType } from '@shared/data/types/agent'
import type { McpServer } from '@shared/data/types/mcpServer'
import type { Model, UniqueModelId } from '@shared/data/types/model'
import type { Provider } from '@shared/data/types/provider'

import type { ResourceCreateWizardFormValues, ResourceCreateWizardKind } from '../types'

const manualMcp = vi.hoisted(() => ({ install: vi.fn<() => Promise<McpServer>>() }))

const autoConfigure = vi.hoisted(() => ({
  ready: true,
  generate:
    vi.fn<
      (input: {
        purpose: string
        name: string
        signal: AbortSignal
        onProgress?: (progress: AutoConfigProgressView) => void
      }) => Promise<unknown>
    >(),
  installFeaturedMcpServers: vi.fn<(ids: string[]) => Promise<string[]>>()
}))

const modelHook = vi.hoisted(() => ({
  defaultModel: undefined as Model | undefined,
  defaultProvider: { id: 'provider', name: 'Provider', isEnabled: true } as Provider | undefined,
  agentModelFilter: vi.fn<(agentType: AgentType | undefined, model: Model, provider?: Provider) => boolean>(() => true),
  unavailableModelIds: new Set<string>()
}))

function makeModel(id: UniqueModelId = 'provider::default'): Model {
  return {
    id,
    providerId: 'provider',
    apiModelId: id.split('::')[1],
    name: 'Default model',
    capabilities: [],
    supportsStreaming: true,
    isEnabled: true,
    isHidden: false
  }
}

// Interpolated values are appended so assertions can read them (`key:1/2`).
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: unknown) =>
      options && typeof options === 'object' ? `${key}:${Object.values(options).join('/')}` : key
  })
}))

vi.mock('@renderer/hooks/useModel', () => ({
  useDefaultModel: () => ({ defaultModel: modelHook.defaultModel, isDefaultModelLoading: false }),
  useModels: () => ({ models: modelHook.defaultModel?.isEnabled ? [modelHook.defaultModel] : [] }),
  useModelById: (id: string | null) => ({ model: id === 'provider::model' ? { name: 'Picked model' } : undefined })
}))

// Installed catalogs the result page resolves names from.
vi.mock('@renderer/hooks/useSkills', () => ({
  useInstalledSkills: () => ({
    skills: [
      { id: 'skill-builtin', name: 'Builtin skill', source: 'builtin' },
      { id: 'skill-review', name: 'Review skill', source: 'local' },
      { id: 'skill-unused', name: 'Unused skill', source: 'local' }
    ]
  }),
  useReconcileSkillsOnOpen: vi.fn()
}))
vi.mock('@renderer/hooks/useKnowledgeBase', () => ({
  useKnowledgeBases: () => ({
    bases: [
      { id: 'kb-docs', name: 'Docs' },
      { id: 'knowledge-draft', name: 'Draft base' }
    ]
  }),
  useCreateKnowledgeBase: () => ({ createBase: vi.fn(), isCreating: false })
}))
vi.mock('@renderer/hooks/useMcpServer', () => ({
  useMcpServers: () => ({ mcpServers: [{ id: 'mcp-github', name: 'GitHub' }] })
}))
vi.mock('@renderer/components/cherryCloud/CherryCloudModelSelector', () => ({ CherryCloudModelSelector: () => null }))
vi.mock('../../edit', () => ({
  ResourceEditDialogHost: ({ target }: { target: { kind: string; id: string } }) => (
    <div data-testid="edit-host">{`${target.kind}:${target.id}`}</div>
  )
}))

vi.mock('@renderer/hooks/useCherryCloudModelAvailability', () => ({
  useCherryCloudModelAvailability: () => ({
    isModelHidden: () => false,
    isModelUnavailable: (model: Model) => modelHook.unavailableModelIds.has(model.id),
    getModelDescription: () => undefined
  })
}))

vi.mock('@renderer/hooks/useProvider', () => ({
  useProviderById: () => ({ provider: modelHook.defaultProvider })
}))

vi.mock('@renderer/hooks/agent/useAgentModelFilter', () => ({
  useAgentModelFilter: (agentType: AgentType | undefined) => (model: Model, provider?: Provider) =>
    modelHook.agentModelFilter(agentType, model, provider)
}))

// Mock the step bodies so the wizard shell (navigation, validation gate, submit
// mapping) is exercised in isolation. BasicInfoStep fills the fields that gate
// the Next button; SystemPromptStep fills the prompt.
vi.mock('../steps/BasicInfoStep', () => ({ BasicInfoStep: StepHarness }))
// The entry shares the basic step's fields (one form), so it gets the same harness.
vi.mock('../steps/AutoCreateEntry', () => ({ AutoCreateEntry: StepHarness }))
vi.mock('@renderer/hooks/resourceCatalog', () => ({
  useAgentMutationsById: () => ({ updateAgent: vi.fn() }),
  useResourceAutoConfigure: () => ({
    ready: autoConfigure.ready,
    generate: autoConfigure.generate,
    installFeaturedMcpServers: autoConfigure.installFeaturedMcpServers
  })
}))
vi.mock('@renderer/components/PromptEditorField', () => ({
  PromptEditorIconButton: ({ label, onClick }: { label: string; onClick: () => void }) => (
    <button type="button" onClick={onClick}>
      {label}
    </button>
  ),
  default: ({
    label,
    actions,
    value,
    onChange,
    editorLabel
  }: {
    label?: ReactNode
    actions?: ReactNode
    value: string
    onChange: (value: string) => void
    editorLabel?: string
  }) => (
    <div>
      {label}
      {actions}
      <textarea aria-label={editorLabel} value={value} onChange={(event) => onChange(event.target.value)} />
    </div>
  )
}))
vi.mock('../steps/SystemPromptStep', () => ({
  SystemPromptStep: ({ form }: { form: ReactHookForm.UseFormReturn<ResourceCreateWizardFormValues> }) => (
    <>
      <DraftValues form={form} />
      <textarea aria-label="draft prompt" {...form.register('prompt')} />
      <button type="button" onClick={() => form.setValue('prompt', 'be helpful')}>
        fill system prompt
      </button>
    </>
  )
}))
// The tools and advanced steps run for real; only their catalog-backed and Radix-select fields are stubbed.
vi.mock('@renderer/services/mainWindowNavigation', () => ({ openSettingsTab: vi.fn() }))
vi.mock('@renderer/components/resourceCatalog/dialogs/components/McpCapabilityList', () => ({
  McpCapabilityList: ({
    onSelectedIdsChange,
    onFeaturedInstall
  }: {
    onSelectedIdsChange: (ids: string[]) => void
    onFeaturedInstall: (install: Promise<McpServer>) => Promise<void>
  }) => (
    <>
      <button type="button" onClick={() => onSelectedIdsChange(['mcp-github'])}>
        select MCP server
      </button>
      <button type="button" onClick={() => void onFeaturedInstall(manualMcp.install())}>
        install featured MCP
      </button>
    </>
  )
}))
vi.mock('@renderer/components/resourceCatalog/dialogs/components/ReplyLanguageSelect', () => ({
  ReplyLanguageSelect: ({
    onChange
  }: {
    onChange: (patch: { languageMode: 'custom'; languageCustom: string }) => void
  }) => (
    <button type="button" onClick={() => onChange({ languageMode: 'custom', languageCustom: '日本語' })}>
      reply in Japanese
    </button>
  )
}))

import { ResourceCreateWizard } from '../ResourceCreateWizard'

const NEXT = 'library.config.dialogs.create.next'
const CREATE = 'library.config.dialogs.create.submit'
const CANCEL = 'common.cancel'
const MANUAL = 'library.config.dialogs.create.auto.manual'
const AUTO = 'library.config.dialogs.create.auto.submit'
const START = 'library.config.dialogs.create.result.start'
const PERMISSION_ROW = 'library.config.agent.section.permission.title'
const SKILLS_ROW = 'library.config.agent.section.tools.tab.skills'
const MCP_ROW = 'library.config.agent.section.tools.tab.mcp'
const RESULT = 'library.config.dialogs.create.result'

/** The value cell of a result-page summary row. */
const summaryValue = (label: string) => screen.getByText(label).nextElementSibling

/** The dialog's own X button (its sr-only label is not exposed in jsdom). */
const dialogCloseButton = () => document.querySelector<HTMLElement>('[data-slot="dialog-close"]')!

const BASIC = /library\.config\.dialogs\.create\.step\.basic$/
const PROMPT = 'library.config.prompt.label'
const onSubmitSpy = vi.fn()
const UPLOADED_AVATAR = { data: new Uint8Array([1, 2, 3]), previewUrl: 'data:image/webp;base64,AQID' }
const draft = {
  name: '  Activity draft  ',
  description: '  Description preserved across tabs  ',
  prompt: `  DRAFT_START
${'Keep every instruction across tab switches.\n'.repeat(40)}DRAFT_END  `
}

function StepHarness({ form }: { form: ReactHookForm.UseFormReturn<ResourceCreateWizardFormValues> }) {
  const modelId = useWatch({ control: form.control, name: 'modelId' })
  const name = useWatch({ control: form.control, name: 'name' })

  return (
    <>
      <div data-testid="model-id">{modelId ?? 'empty'}</div>
      <div data-testid="name">{name || 'empty'}</div>
      <DraftValues form={form} />
      <input aria-label="draft name" {...form.register('name')} />
      <input aria-label="draft description" {...form.register('description')} />
      <button type="button" onClick={() => form.setValue('name', 'My Resource')}>
        fill name
      </button>
      <button
        type="button"
        onClick={() => {
          form.setValue('name', 'My Resource')
          form.setValue('modelId', 'provider::model')
        }}>
        fill basic
      </button>
      <button type="button" onClick={() => form.setValue('modelId', 'provider::model')}>
        fill model
      </button>
      <button type="button" onClick={() => form.setValue('avatar', '🦊')}>
        pick avatar
      </button>
      <button type="button" onClick={() => form.setValue('avatarImage', UPLOADED_AVATAR, { shouldDirty: true })}>
        upload avatar
      </button>
      <button
        type="button"
        onClick={() =>
          form.setValue('avatarImage', { data: new Uint8Array([7, 8, 9]), previewUrl: 'data:image/webp;base64,BwgJ' })
        }>
        choose draft image
      </button>
    </>
  )
}

function DraftValues({ form }: { form: ReactHookForm.UseFormReturn<ResourceCreateWizardFormValues> }) {
  const [name, description, prompt, avatar] = useWatch({
    control: form.control,
    name: ['name', 'description', 'prompt', 'avatar']
  })
  return (
    <>
      <div data-testid="draft-avatar">{avatar}</div>
      <div data-testid="draft-name">{name}</div>
      <div data-testid="draft-description">{description}</div>
      <div data-testid="draft-prompt">{prompt}</div>
    </>
  )
}

function ActivityHost({
  visible,
  kind,
  initialName
}: {
  visible: boolean
  kind: ResourceCreateWizardKind
  initialName?: string
}) {
  const [open, setOpen] = useState(true)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        reopen wizard
      </button>
      <Activity mode={visible ? 'visible' : 'hidden'}>
        <div aria-label="wizard-activity">
          <ResourceCreateWizard
            kind={kind}
            open={open}
            onOpenChange={setOpen}
            onStartConversation={vi.fn()}
            onSubmit={onSubmitSpy}
            initialName={initialName}
          />
        </div>
      </Activity>
    </>
  )
}

async function hideAndShow(
  rerender: RenderResult['rerender'],
  props: { kind: ResourceCreateWizardKind; initialName?: string }
) {
  await act(async () => rerender(<ActivityHost {...props} visible={false} />))
  await waitFor(() => expect(screen.getByLabelText('wizard-activity')).not.toBeVisible())
  await act(async () => rerender(<ActivityHost {...props} visible />))
  await waitFor(() => expect(screen.getByLabelText('wizard-activity')).toBeVisible())
}

async function fillDraftToPrompt(user: ReturnType<typeof userEvent.setup>) {
  await user.clear(screen.getByRole('textbox', { name: 'draft name' }))
  await user.type(screen.getByRole('textbox', { name: 'draft name' }), draft.name)
  await user.type(screen.getByRole('textbox', { name: 'draft description' }), draft.description)
  await user.click(screen.getByRole('button', { name: MANUAL }))
  await user.click(screen.getByRole('button', { name: NEXT }))
  await replacePrompt(user, 'draft prompt')
}

async function replacePrompt(user: ReturnType<typeof userEvent.setup>, label: string) {
  await user.clear(screen.getByRole('textbox', { name: label }))
  await user.paste(draft.prompt)
}

async function walkToLastStep(user: ReturnType<typeof userEvent.setup>) {
  while (screen.queryByRole('button', { name: NEXT })) await user.click(screen.getByRole('button', { name: NEXT }))
}

function expectDraft() {
  expect(screen.getByRole('textbox', { name: 'draft prompt' })).toHaveValue(draft.prompt)
  expect(screen.getByTestId('draft-name').textContent).toBe(draft.name)
  expect(screen.getByTestId('draft-description').textContent).toBe(draft.description)
  expect(screen.getByTestId('draft-prompt').textContent).toBe(draft.prompt)
}

function expectDefaults(_kind: ResourceCreateWizardKind, name = '') {
  expect(screen.getByRole('button', { name: MANUAL })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: BASIC })).not.toBeInTheDocument()
  expect(screen.getByRole('textbox', { name: 'draft name' })).toHaveValue(name)
  expect(screen.getByRole('textbox', { name: 'draft description' })).toHaveValue('')
  expect(screen.getByTestId('draft-prompt')).toBeEmptyDOMElement()
}

afterEach(() => {
  cleanup()
  onSubmitSpy.mockReset()
  modelHook.defaultModel = undefined
  modelHook.defaultProvider = { id: 'provider', name: 'Provider', isEnabled: true } as Provider
  modelHook.agentModelFilter.mockReset()
  modelHook.agentModelFilter.mockReturnValue(true)
  modelHook.unavailableModelIds.clear()
  autoConfigure.ready = true
  autoConfigure.generate.mockReset()
  autoConfigure.installFeaturedMcpServers.mockReset()
})

describe('ResourceCreateWizard', () => {
  it('asks before discarding a typed draft', async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    render(<ResourceCreateWizard kind="assistant" open onOpenChange={onOpenChange} onSubmit={vi.fn()} />)

    await user.type(screen.getByRole('textbox', { name: 'draft name' }), 'Draft agent')
    fireEvent.click(dialogCloseButton())
    expect(onOpenChange).not.toHaveBeenCalledWith(false)
    await user.click(screen.getByRole('button', { name: 'common.discard_changes' }))
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })
  it('preserves image bytes across steps and a failed submit, guards repeated activation, and resets on reopen', async () => {
    const user = userEvent.setup()
    modelHook.defaultModel = makeModel()
    let fail!: (error: Error) => void
    const onSubmit = vi
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise((_resolve, reject) => {
            fail = reject
          })
      )
      .mockResolvedValue('assistant-1')
    const onOpenChange = vi.fn()
    const props = { kind: 'assistant' as const, onOpenChange, onSubmit, onStartConversation: vi.fn() }
    const { rerender } = render(<ResourceCreateWizard {...props} open />)
    await user.click(screen.getByRole('button', { name: MANUAL }))
    await user.click(screen.getByRole('button', { name: 'fill name' }))
    await user.click(screen.getByRole('button', { name: 'choose draft image' }))
    await walkToLastStep(user)
    const create = screen.getByRole('button', { name: CREATE })
    act(() => {
      fireEvent.click(create)
      fireEvent.click(create)
      fireEvent.click(screen.getByRole('button', { name: CANCEL }))
    })
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onOpenChange).not.toHaveBeenCalled()
    await act(async () => fail(new Error('upload failed')))
    expect(screen.getByText('upload failed')).toBeInTheDocument()
    await user.click(create)
    expect(onSubmit).toHaveBeenCalledTimes(2)
    expect(onSubmit.mock.calls[1][0]).toMatchObject({ name: 'My Resource' })
    const avatarRequest = vi.mocked(window.api.ipcApi.request)
    await waitFor(() =>
      expect(avatarRequest).toHaveBeenCalledWith('assistant.set_avatar', {
        assistantId: 'assistant-1',
        avatar: { kind: 'image', data: new Uint8Array([7, 8, 9]) }
      })
    )
    avatarRequest.mockClear()
    rerender(<ResourceCreateWizard {...props} open={false} />)
    rerender(<ResourceCreateWizard {...props} open />)
    await user.click(screen.getByRole('button', { name: MANUAL }))
    await user.click(screen.getByRole('button', { name: 'fill name' }))
    await walkToLastStep(user)
    await user.click(screen.getByRole('button', { name: CREATE }))
    expect(onSubmit).toHaveBeenCalledTimes(3)
    expect(avatarRequest).not.toHaveBeenCalledWith('assistant.set_avatar', expect.anything())
  })

  it.each(['assistant'] as const)(
    'keeps the draft and the current step after <Activity> hide/show (%s kind)',
    async (kind) => {
      const user = userEvent.setup()
      modelHook.defaultModel = makeModel()
      const { rerender } = render(<ActivityHost kind={kind} visible />)
      await fillDraftToPrompt(user)
      expectDraft()

      await hideAndShow(rerender, { kind })

      expectDraft()
      await walkToLastStep(user)
      await user.click(screen.getByRole('button', { name: CREATE }))
      expect(onSubmitSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Activity draft',
          description: 'Description preserved across tabs',
          prompt: draft.prompt.trim()
        })
      )
    }
  )

  it.each(['assistant'] as const)(
    'reinitialises the wizard on a committed close and reopen of the same instance (%s kind)',
    async (kind) => {
      const user = userEvent.setup()
      modelHook.defaultModel = makeModel()
      const { rerender } = render(<ActivityHost kind={kind} visible />)
      await fillDraftToPrompt(user)
      await hideAndShow(rerender, { kind })
      expectDraft()

      await user.click(screen.getByRole('button', { name: CANCEL }))
      await user.click(screen.getByRole('button', { name: 'common.discard_changes' }))
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      await user.click(screen.getByRole('button', { name: 'reopen wizard' }))

      expectDefaults(kind)
    }
  )

  it('keeps the draft when initialName changes while open and uses the newest seed on the next open', async () => {
    const user = userEvent.setup()
    modelHook.defaultModel = makeModel()
    const { rerender } = render(<ActivityHost kind="assistant" initialName="First seed" visible />)
    expectDefaults('assistant', 'First seed')
    await fillDraftToPrompt(user)
    await hideAndShow(rerender, { kind: 'assistant', initialName: 'First seed' })
    expectDraft()

    rerender(<ActivityHost kind="assistant" initialName="Newest seed" visible />)

    expectDraft()
    await user.click(screen.getByRole('button', { name: CANCEL }))
    await user.click(screen.getByRole('button', { name: 'common.discard_changes' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await user.click(screen.getByRole('button', { name: 'reopen wizard' }))
    expectDefaults('assistant', 'Newest seed')
  })

  it('prefills the model from the default model when the wizard opens', async () => {
    modelHook.defaultModel = makeModel()

    render(
      <ResourceCreateWizard
        kind="assistant"
        open
        onOpenChange={vi.fn()}
        onStartConversation={vi.fn()}
        onSubmit={vi.fn()}
      />
    )

    expect(await screen.findByTestId('model-id')).toHaveTextContent('provider::default')
  })

  it('does not prefill a disabled default model', async () => {
    modelHook.defaultModel = { ...makeModel(), isEnabled: false }

    render(
      <ResourceCreateWizard
        kind="assistant"
        open
        onOpenChange={vi.fn()}
        onStartConversation={vi.fn()}
        onSubmit={vi.fn()}
      />
    )

    expect(await screen.findByTestId('model-id')).toHaveTextContent('empty')
  })

  it('submits the default model when the user does not choose another model', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()
    modelHook.defaultModel = makeModel()
    render(
      <ResourceCreateWizard
        kind="assistant"
        open
        onOpenChange={vi.fn()}
        onStartConversation={vi.fn()}
        onSubmit={onSubmit}
      />
    )

    expect(await screen.findByTestId('model-id')).toHaveTextContent('provider::default')
    await user.click(screen.getByRole('button', { name: 'fill name' }))
    await user.click(screen.getByRole('button', { name: MANUAL }))
    expect(screen.getByRole('button', { name: NEXT })).toBeEnabled()

    await user.click(screen.getByRole('button', { name: NEXT }))
    await user.click(screen.getByRole('button', { name: CREATE }))

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'My Resource', modelId: 'provider::default' })
    )
  })

  it('seeds the name from initialName so a caller-supplied name clears the first step', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()
    modelHook.defaultModel = makeModel()

    render(
      <ResourceCreateWizard
        kind="assistant"
        open
        onOpenChange={vi.fn()}
        onStartConversation={vi.fn()}
        onSubmit={onSubmit}
        initialName="测试助手"
      />
    )

    expect(await screen.findByTestId('name')).toHaveTextContent('测试助手')
    // Name + default model are both set, so the first step is already cleared.
    await user.click(screen.getByRole('button', { name: MANUAL }))
    expect(screen.getByRole('button', { name: NEXT })).toBeEnabled()

    await user.click(screen.getByRole('button', { name: NEXT }))
    await user.click(screen.getByRole('button', { name: CREATE }))

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ name: '测试助手' }))
  })

  it('does not prefill a default model rejected by the wizard model filter', async () => {
    modelHook.defaultModel = makeModel()

    render(
      <ResourceCreateWizard
        kind="assistant"
        open
        onOpenChange={vi.fn()}
        onStartConversation={vi.fn()}
        onSubmit={vi.fn()}
        modelFilter={() => false}
      />
    )

    expect(await screen.findByTestId('model-id')).toHaveTextContent('empty')
  })

  it('gates Next on a valid name + model, then walks assistant steps to a mapped submit', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()
    render(
      <ResourceCreateWizard
        kind="assistant"
        open
        onOpenChange={vi.fn()}
        onStartConversation={vi.fn()}
        onSubmit={onSubmit}
      />
    )

    // Step 1: Next is blocked until name + model are set.
    await user.click(screen.getByRole('button', { name: MANUAL }))
    expect(screen.getByRole('button', { name: NEXT })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'fill basic' }))
    expect(screen.getByRole('button', { name: NEXT })).toBeEnabled()

    // Step 1 → 2 (System Prompt)
    await user.click(screen.getByRole('button', { name: NEXT }))
    await user.click(screen.getByRole('button', { name: 'fill system prompt' }))

    // Final create → mapped payload
    await user.click(screen.getByRole('button', { name: CREATE }))
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'My Resource', modelId: 'provider::model', prompt: 'be helpful' })
    )
  })

  it('surfaces the actionable submit error and leaves the dialog closable after failure', async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    const onSubmit = vi.fn().mockRejectedValue(new Error('Selected skill no longer exists'))

    render(
      <ResourceCreateWizard
        kind="assistant"
        open
        onOpenChange={onOpenChange}
        onStartConversation={vi.fn()}
        onSubmit={onSubmit}
      />
    )

    await user.click(screen.getByRole('button', { name: 'fill basic' }))
    await user.click(screen.getByRole('button', { name: MANUAL }))
    await user.click(screen.getByRole('button', { name: NEXT }))
    await user.click(screen.getByRole('button', { name: CREATE }))

    expect(await screen.findByText('Selected skill no longer exists')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'library.config.dialogs.create.assistant_title' })).toBeInTheDocument()
    expect(onOpenChange).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: CANCEL }))
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })
})

describe('ResourceCreateWizard auto create', () => {
  const generated = {
    name: 'PR Reviewer',
    emoji: '🔍',
    description: 'Reviews pull requests',
    prompt: 'You review pull requests.',
    mcpServerIds: ['mcp-github'],
    skillIds: ['skill-review'],
    permissionMode: 'default',
    enableWebSearch: false
  }

  async function describePurpose(user: ReturnType<typeof userEvent.setup>, purpose = 'Review my GitHub PRs') {
    await user.type(screen.getByRole('textbox', { name: 'draft description' }), purpose)
  }

  /** Auto create needs a name; the purpose is optional. A name the test already typed is kept. */
  async function describeEntry(user: ReturnType<typeof userEvent.setup>, purpose = 'Review my GitHub PRs') {
    const name = screen.getByRole('textbox', { name: 'draft name' })
    if (!(name as HTMLInputElement).value) await user.type(name, 'PR Reviewer')
    if (purpose) await describePurpose(user, purpose)
  }

  beforeEach(() => {
    // Generation needs a default model; keeping it out of the selector leaves the model field to each test.
    modelHook.defaultModel = makeModel()
    modelHook.unavailableModelIds.add('provider::default')
    autoConfigure.installFeaturedMcpServers.mockImplementation(async (ids) => ids)
  })

  it.each(['assistant'] as const)(
    'opens on the entry and enables Auto create once name and model are set, without a purpose (%s kind)',
    async (kind) => {
      const user = userEvent.setup()
      render(
        <ResourceCreateWizard
          kind={kind}
          open
          onOpenChange={vi.fn()}
          onStartConversation={vi.fn()}
          onSubmit={vi.fn()}
        />
      )

      expect(screen.getByRole('button', { name: MANUAL })).toBeEnabled()
      expect(screen.queryByRole('button', { name: BASIC })).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: AUTO })).toBeDisabled()

      await describePurpose(user)
      await user.click(screen.getByRole('button', { name: 'fill model' }))
      expect(screen.getByRole('button', { name: AUTO })).toBeDisabled()

      await user.clear(screen.getByRole('textbox', { name: 'draft description' }))
      await user.type(screen.getByRole('textbox', { name: 'draft name' }), 'PR Reviewer')
      expect(screen.getByRole('button', { name: AUTO })).toBeEnabled()
    }
  )

  it.each([['assistant', '💬']] as const)('starts a new %s with the %s avatar', (kind, avatar) => {
    render(
      <ResourceCreateWizard kind={kind} open onOpenChange={vi.fn()} onStartConversation={vi.fn()} onSubmit={vi.fn()} />
    )

    expect(screen.getByTestId('draft-avatar')).toHaveTextContent(avatar)
  })

  it.each([['assistant', '']] as const)(
    'prefills the %s prompt from the purpose on Manual create only for Agents',
    async (kind, prompt) => {
      const user = userEvent.setup()
      render(
        <ResourceCreateWizard
          kind={kind}
          open
          onOpenChange={vi.fn()}
          onStartConversation={vi.fn()}
          onSubmit={vi.fn()}
        />
      )

      await describePurpose(user)
      await user.click(screen.getByRole('button', { name: MANUAL }))

      expect(screen.getByTestId('draft-prompt').textContent).toBe(prompt)
    }
  )

  it('keeps a name the user typed and an avatar they picked over the generated ones', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()
    autoConfigure.generate.mockResolvedValue(generated)
    render(
      <ResourceCreateWizard
        kind="assistant"
        open
        onOpenChange={vi.fn()}
        onStartConversation={vi.fn()}
        onSubmit={onSubmit}
      />
    )

    await user.type(screen.getByRole('textbox', { name: 'draft name' }), 'My Reviewer')
    await user.click(screen.getByRole('button', { name: 'pick avatar' }))
    await describeEntry(user)
    await user.click(screen.getByRole('button', { name: 'fill model' }))
    await user.click(screen.getByRole('button', { name: AUTO }))

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ name: 'My Reviewer', avatar: '🦊' }))
  })

  it('asks for a default model instead of generating when none is set', async () => {
    const user = userEvent.setup()
    modelHook.defaultModel = undefined
    render(
      <ResourceCreateWizard
        kind="assistant"
        open
        onOpenChange={vi.fn()}
        onStartConversation={vi.fn()}
        onSubmit={vi.fn()}
      />
    )

    await describeEntry(user)
    await user.click(screen.getByRole('button', { name: 'fill model' }))
    await user.click(screen.getByRole('button', { name: AUTO }))

    expect(await screen.findByRole('alert')).toHaveTextContent('library.config.prompt.no_default_model')
    expect(autoConfigure.generate).not.toHaveBeenCalled()
  })

  it('keeps what the user entered when the generated create fails, so Manual create adds no hidden tools', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn().mockRejectedValueOnce(new Error('Network down')).mockResolvedValue(undefined)
    autoConfigure.generate.mockResolvedValue({ ...generated, enableWebSearch: true })
    render(
      <ResourceCreateWizard
        kind="assistant"
        open
        onOpenChange={vi.fn()}
        onStartConversation={vi.fn()}
        onSubmit={onSubmit}
      />
    )

    await describeEntry(user)
    await user.click(screen.getByRole('button', { name: 'fill model' }))
    await user.click(screen.getByRole('button', { name: AUTO }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Network down')
    expect(screen.getByRole('textbox', { name: 'draft name' })).toHaveValue('PR Reviewer')
    expect(screen.getByRole('textbox', { name: 'draft description' })).toHaveValue('Review my GitHub PRs')

    await user.click(screen.getByRole('button', { name: MANUAL }))
    await user.click(screen.getByRole('button', { name: 'fill name' }))
    await user.click(screen.getByRole('button', { name: NEXT }))
    await user.click(screen.getByRole('button', { name: CREATE }))

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(2))
    expect(onSubmit).toHaveBeenLastCalledWith(
      expect.objectContaining({
        name: 'My Resource',
        description: 'Review my GitHub PRs',
        prompt: '',
        mcpServerIds: [],
        enableWebSearch: false
      })
    )
  })

  it('lets the user cancel while generating and abandons the request', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()
    let signal: AbortSignal | undefined
    let finishGenerate: (value: unknown) => void = () => {}
    autoConfigure.generate.mockImplementation((input) => {
      signal = input.signal
      return new Promise((resolve) => (finishGenerate = resolve))
    })
    render(<ActivityHostWithSubmit onSubmit={onSubmit} />)

    await describeEntry(user)
    await user.click(screen.getByRole('button', { name: 'fill model' }))
    await user.click(screen.getByRole('button', { name: AUTO }))
    expect(screen.getByRole('heading', { name: 'library.config.dialogs.create.result.working_title' })).toBeVisible()
    expect(screen.queryByRole('button', { name: MANUAL })).not.toBeInTheDocument()
    fireEvent.click(dialogCloseButton())
    await user.click(screen.getByRole('button', { name: 'common.discard_changes' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(signal?.aborted).toBe(true)
    // A reply that still arrives after the cancel must not create anything.
    await act(async () => finishGenerate(generated))
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('keeps web search enabled when creating an Assistant from generated settings', async () => {
    const user = userEvent.setup()
    autoConfigure.generate.mockResolvedValue({ ...generated, enableWebSearch: true, mcpServerIds: [] })
    const onSubmit = vi.fn().mockResolvedValue('assistant-1')
    render(<ResultHost kind="assistant" onSubmit={onSubmit} />)

    await describeEntry(user)
    await user.click(screen.getByRole('button', { name: 'fill model' }))
    await user.click(screen.getByRole('button', { name: AUTO }))

    expect(
      await screen.findByRole('heading', { name: 'library.config.dialogs.create.result.assistant_title' })
    ).toBeVisible()
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ enableWebSearch: true }))
    expect(summaryValue(MCP_ROW)).toHaveTextContent(`${RESULT}.empty.not_added`)
    expect(screen.queryByText(PERMISSION_ROW)).not.toBeInTheDocument()
    expect(screen.queryByText(SKILLS_ROW)).not.toBeInTheDocument()
  })
})

describe('ResourceCreateWizard result page', () => {
  async function createManually(user: ReturnType<typeof userEvent.setup>) {
    await user.type(screen.getByRole('textbox', { name: 'draft description' }), 'Review my GitHub PRs')
    await user.click(screen.getByRole('button', { name: 'fill basic' }))
    await user.click(screen.getByRole('button', { name: MANUAL }))
    await walkToLastStep(user)
    await user.click(screen.getByRole('button', { name: CREATE }))
  }

  it('says what an empty manual Assistant lacks in its own words', async () => {
    const user = userEvent.setup()
    render(<ResultHost kind="assistant" onSubmit={vi.fn().mockResolvedValue('assistant-1')} />)

    await createManually(user)

    expect(
      await screen.findByRole('heading', { name: 'library.config.dialogs.create.result.assistant_title' })
    ).toBeVisible()
    expect(summaryValue(PROMPT)).toHaveTextContent(`${RESULT}.prompt_empty`)
    expect(summaryValue(MCP_ROW)).toHaveTextContent(`${RESULT}.empty.not_added`)
  })

  it('closes and runs the start action with the created ID, then reopens on a fresh entry', async () => {
    const user = userEvent.setup()
    const onStartConversation = vi.fn()
    render(
      <ResultHost
        kind="assistant"
        onSubmit={vi.fn().mockResolvedValue('assistant-1')}
        onStartConversation={onStartConversation}
      />
    )
    await createManually(user)

    await user.click(await screen.findByRole('button', { name: START }))

    expect(onStartConversation).toHaveBeenCalledExactlyOnceWith('assistant-1')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await user.click(screen.getByRole('button', { name: 'reopen wizard' }))
    expect(screen.getByRole('heading', { name: 'library.config.dialogs.create.assistant_title' })).toBeVisible()
    expect(screen.getByRole('button', { name: MANUAL })).toBeVisible()
  })
})

describe('ResourceCreateWizard uploaded avatar', () => {
  const request = () => vi.mocked(window.api.ipcApi.request)
  const avatarImage = () => screen.queryByRole('img', { name: 'common.avatar' })

  beforeEach(() => {
    request().mockReset().mockResolvedValue({ ok: true, data: undefined })
  })

  it('keeps the result page with the emoji and says so when the image cannot be saved', async () => {
    request().mockRejectedValue(new Error('disk full'))
    const user = userEvent.setup()
    render(<ResultHost kind="assistant" onSubmit={vi.fn().mockResolvedValue('assistant-1')} />)

    await user.click(screen.getByRole('button', { name: 'upload avatar' }))
    await user.click(screen.getByRole('button', { name: 'fill basic' }))
    await user.click(screen.getByRole('button', { name: MANUAL }))
    await walkToLastStep(user)
    await user.click(screen.getByRole('button', { name: CREATE }))

    await screen.findByRole('heading', { name: 'library.config.dialogs.create.result.assistant_title' })
    expect(request()).toHaveBeenCalledWith(
      'assistant.set_avatar',
      expect.objectContaining({ assistantId: 'assistant-1' })
    )
    expect(toast.error).toHaveBeenCalledWith(
      expect.stringContaining('library.config.dialogs.create.avatar_save_failed')
    )
    expect(avatarImage()).not.toBeInTheDocument()
    expect(screen.getByText('💬')).toBeVisible()
  })
})

function ResultHost({
  kind,
  onSubmit,
  onStartConversation = vi.fn()
}: Pick<ComponentProps<typeof ResourceCreateWizard>, 'kind' | 'onSubmit'> & {
  onStartConversation?: (id: string) => void
}) {
  const [open, setOpen] = useState(true)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        reopen wizard
      </button>
      <ResourceCreateWizard
        kind={kind}
        open={open}
        onOpenChange={setOpen}
        onSubmit={onSubmit}
        onStartConversation={onStartConversation}
      />
    </>
  )
}

function ActivityHostWithSubmit({ onSubmit }: Pick<ComponentProps<typeof ResourceCreateWizard>, 'onSubmit'>) {
  const [open, setOpen] = useState(true)
  return (
    <ResourceCreateWizard
      kind="assistant"
      open={open}
      onOpenChange={setOpen}
      onStartConversation={vi.fn()}
      onSubmit={onSubmit}
    />
  )
}
