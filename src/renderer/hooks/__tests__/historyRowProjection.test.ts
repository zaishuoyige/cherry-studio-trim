import { mockDataApiService } from '@test-mocks/renderer/DataApiService'
import { act, renderHook, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'

import { createSWRTestWrapper } from '@renderer/data/hooks/__tests__/testUtils'

import { useTopicMessages } from '../useTopicMessages'

vi.unmock('@data/hooks/useDataApi')
vi.unmock('@data/hooks/useCache')
vi.unmock('@data/CacheService')

it('preserves a later edit when an older read of the same reply finishes last', async () => {
  const { Wrapper } = createSWRTestWrapper()
  const row = (text: string) => ({
    id: 'reply',
    topicId: 'topic',
    role: 'assistant',
    status: 'success',
    data: { parts: [{ type: 'text', text }] }
  })
  mockDataApiService.get.mockResolvedValueOnce({ items: [{ message: row('baseline') }], activeNodeId: 'reply' })
  const hook = renderHook(() => useTopicMessages('topic'), { wrapper: Wrapper })
  await waitFor(() => expect(hook.result.current.replyHistory.lookup('reply').kind).toBe('row'))
  const older = Promise.withResolvers<ReturnType<typeof row>>()
  mockDataApiService.get.mockReturnValueOnce(older.promise).mockResolvedValueOnce(row('edited'))
  const stale = hook.result.current.replyHistory.refreshRow('reply')
  await act(() => hook.result.current.replyHistory.refreshRow('reply'))
  await act(async () => {
    older.resolve(row('original'))
    await stale
  })
  expect(hook.result.current.uiMessages[0].parts).toEqual(row('edited').data.parts)
})
