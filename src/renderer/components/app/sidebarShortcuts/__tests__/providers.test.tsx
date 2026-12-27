import { MockDataApiUtils } from '@test-mocks/renderer/DataApiService'
import { mockPreferenceService } from '@test-mocks/renderer/PreferenceService'
import { render } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { SidebarIcon } from '@renderer/components/app/sidebarIcons'
import { dataApiService } from '@renderer/data/DataApiService'
import { preferenceService } from '@renderer/data/PreferenceService'
// @vitest-environment jsdom
import type { SidebarShortcutTarget } from '@shared/data/preference/preferenceTypes'

import { createSidebarShortcutTarget } from '../../../../utils/sidebar'
import { CORE_SIDEBAR_SHORTCUT_PROVIDERS } from '../providers'
import type { SidebarActivationGateway } from '../types'

const mocks = { dataGet: vi.mocked(dataApiService.get), preferenceGet: vi.mocked(preferenceService.get) }
vi.mock('@renderer/i18n/resolver', () => ({
  default: { t: (key: string) => key, on: vi.fn(), off: vi.fn() }
}))
function provider(id: string) {
  const result = CORE_SIDEBAR_SHORTCUT_PROVIDERS.find((candidate) => candidate.id === id)
  if (!result) throw new Error(`Missing provider ${id}`)
  return result
}

describe('core sidebar shortcut providers', () => {
  const openWorkspace = vi.fn()
  const gateway: SidebarActivationGateway = { openWorkspace }

  beforeEach(() => {
    MockDataApiUtils.resetMocks()
    mockPreferenceService._resetMockState()
    vi.clearAllMocks()
    mocks.preferenceGet.mockResolvedValue('openai')
    mocks.dataGet.mockResolvedValue({ topic: null })
  })

  it.each([
    ['core.app', 'files', 'workspace', '/app/files'],
    ['core.app', 'api_gateway', 'workspace', '/app/api-gateway'],
    ['core.assistant', 'assistant/one', 'workspace', '/app/chat?assistantId=assistant%2Fone'],
    ['core.topic', 'topic/one', 'workspace', '/app/chat?topicId=topic%2Fone'],
    [
      'core.file-entry',
      '018f47d2-e657-7b4c-a7c1-8b52cbb9d114',
      'workspace',
      '/app/files?entryId=018f47d2-e657-7b4c-a7c1-8b52cbb9d114'
    ]
  ])('reveals %s resources through the activation gateway', async (providerId, resourceId, _kind, expectedUrl) => {
    const target = createSidebarShortcutTarget(providerId, resourceId)

    await provider(providerId).activate(target, gateway)

    expect(openWorkspace).toHaveBeenCalledWith(expect.objectContaining({ url: expectedUrl }))
  })

  it('keeps the active gateway glyph unclipped at the requested sidebar size', () => {
    const { container } = render(<SidebarIcon icon="api_gateway" active size={16} />)
    const icon = container.querySelector('svg')!
    expect(icon).toHaveAttribute('width', '16')
    expect(icon).toHaveAttribute('height', '16')
    expect(icon).toHaveAttribute('viewBox', '0 0 640 640')
  })

  it('resolves the gateway shortcut label and active route', async () => {
    const app = provider('core.app')
    const target = createSidebarShortcutTarget('core.app', 'api_gateway')
    expect(app.validate(target)).toBe(true)
    const resolved = await app.resolveMany([target])
    expect([...resolved.values()][0]?.label).toBe('code.api_gateway.title')
    expect(app.isActive?.(target, { url: '/app/api-gateway' })).toBe(true)
  })

  it.each(CORE_SIDEBAR_SHORTCUT_PROVIDERS)('rejects unknown activations for $id', (shortcutProvider) => {
    const target: SidebarShortcutTarget = createSidebarShortcutTarget(shortcutProvider.id, 'resource', 'run')

    expect(shortcutProvider.validate(target)).toBe(false)
  })

  it('resolves core.assistant to a stable conversation before opening', async () => {
    mocks.dataGet.mockImplementation(async (path, options) => {
      const owner = options?.query as Record<string, string> | undefined
      return {
        topic: {
          id:
            path === '/topics/latest' && owner?.assistantId === 'owner-1'
              ? 'conversation-1'
              : 'other-owner-conversation'
        }
      } as never
    })
    await provider('core.assistant').activate(createSidebarShortcutTarget('core.assistant', 'owner-1'), gateway)
    expect(openWorkspace).toHaveBeenCalledWith(
      expect.objectContaining({
        url: '/app/chat?topicId=conversation-1',
        conversation: { conversationType: 'assistant', conversationId: 'conversation-1' }
      })
    )
  })

  it('does not navigate when core.assistant entry resolution fails', async () => {
    mocks.dataGet.mockRejectedValue(new Error('offline'))
    await expect(
      provider('core.assistant').activate(createSidebarShortcutTarget('core.assistant', 'owner-1'), gateway)
    ).rejects.toThrow('offline')
    expect(openWorkspace).not.toHaveBeenCalled()
  })

  it('highlights core.assistant by the current conversation owner after redirect', () => {
    const target = createSidebarShortcutTarget('core.assistant', 'owner-1')
    expect(
      provider('core.assistant').isActive?.(target, { url: '/app/chat?topicId=topic-1', assistantId: 'owner-1' })
    ).toBe(true)
    expect(
      provider('core.assistant').isActive?.(target, { url: '/app/chat?topicId=topic-1', assistantId: 'other-owner' })
    ).toBe(false)
  })

  it.each([
    'core.skill',
    'core.mcp-server',
    'core.provider',
    'core.agent',
    'core.agent-session',
    'core.knowledge-base',
    'core.mini-app',
    'core.code-cli',
    'core.local-agent'
  ])('does not register %s', (providerId) => {
    expect(CORE_SIDEBAR_SHORTCUT_PROVIDERS.some((candidate) => candidate.id === providerId)).toBe(false)
  })

  it('batch-resolves only requested topics through one exact-id query', async () => {
    mocks.dataGet.mockResolvedValue({
      items: [
        { id: 'topic-2', name: 'Second' },
        { id: 'topic-1', name: '' }
      ]
    })
    const targets = [
      createSidebarShortcutTarget('core.topic', 'topic-1'),
      createSidebarShortcutTarget('core.topic', 'topic-2')
    ]

    const result = await provider('core.topic').resolveMany(targets)

    expect(mocks.dataGet).toHaveBeenCalledWith('/topics', {
      query: { ids: ['topic-1', 'topic-2'], limit: 2 }
    })
    expect([...result.values()].map((item) => item.label)).toEqual(['Second', 'chat.conversation.new'])
  })

  it('batch-resolves requested core.file-entry resources by exact ids', async () => {
    const resourceIds = ['018f47d2-e657-7b4c-a7c1-8b52cbb9d114', '018f47d2-e657-7b4c-a7c1-8b52cbb9d115']
    mocks.dataGet.mockResolvedValue({
      items: [
        { id: '018f47d2-e657-7b4c-a7c1-8b52cbb9d115', name: 'notes', ext: 'md' },
        { id: '018f47d2-e657-7b4c-a7c1-8b52cbb9d114', name: 'README', ext: null }
      ]
    })
    const targets = resourceIds.map((id) => createSidebarShortcutTarget('core.file-entry', id))

    const result = await provider('core.file-entry').resolveMany(targets)

    expect(mocks.dataGet).toHaveBeenCalledWith('/files/entries', {
      query: { ids: resourceIds, limit: resourceIds.length }
    })
    expect([...result.values()].map((item) => item.label)).toEqual(['notes.md', 'README'])
  })

  it('rejects non-UUID file locators', () => {
    expect(provider('core.file-entry').validate(createSidebarShortcutTarget('core.file-entry', 'not-a-uuid'))).toBe(
      false
    )
  })

  it.each([
    ['core.topic', 'topic-1', '/app/chat?topicId=topic-1'],
    [
      'core.file-entry',
      '018f47d2-e657-7b4c-a7c1-8b52cbb9d114',
      '/app/files?entryId=018f47d2-e657-7b4c-a7c1-8b52cbb9d114'
    ]
  ])('matches the active reveal route for %s', (providerId, resourceId, url) => {
    const shortcutProvider = provider(providerId)

    expect(shortcutProvider.isActive?.(createSidebarShortcutTarget(providerId, resourceId), { url })).toBe(true)
  })
})
