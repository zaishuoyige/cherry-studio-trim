import { MockCacheUtils } from '@test-mocks/renderer/CacheService'
import { renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useAutoBackupEvents } from '../useAutoBackupEvents'

const request = vi.fn()

beforeEach(() => {
  MockCacheUtils.resetMocks()
  request.mockReset()
  request.mockImplementation((route: string) =>
    Promise.resolve(route === 'backup.get_auto_sync_state' ? { pendingNotifications: [] } : undefined)
  )
  const on = vi.fn(() => {
    return () => {}
  })
  ;(window as unknown as { api: unknown }).api = { ipcApi: { request, on } }
})

describe('useAutoBackupEvents', () => {
  it('loads pending notifications once per mount, not on every render', () => {
    const { rerender } = renderHook(() => useAutoBackupEvents())
    rerender()
    rerender()

    const snapshotLoads = request.mock.calls.filter(([route]) => route === 'backup.get_auto_sync_state')
    expect(snapshotLoads).toHaveLength(1)
  })
})
