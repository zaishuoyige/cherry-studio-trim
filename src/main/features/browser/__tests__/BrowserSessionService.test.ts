import { EventEmitter } from 'node:events'

import { app } from 'electron'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { BaseService } from '@main/core/lifecycle'

import { BrowserSessionService } from '../BrowserSessionService'
import { createGuest } from './guestFixture'

let events: EventEmitter
let service: BrowserSessionService
beforeEach(async () => {
  events = new EventEmitter()
  vi.spyOn(app, 'on').mockImplementation((event, listener) => {
    events.on(event, listener)
    return app
  })
  vi.spyOn(app, 'removeListener').mockImplementation((event, listener) => {
    events.removeListener(event, listener)
    return app
  })
  vi.useFakeTimers()
  BaseService.resetInstances()
  service = new BrowserSessionService()
  await service._doInit()
})
afterEach(async () => {
  await service._doStop()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('Browser session ownership', () => {
  it('releases a borrowed debugger only after the last consumer and never closes the page', async () => {
    const { guest, mock } = createGuest()
    const session = await service.acquire(guest, 'annotation', { ownership: 'borrowed' })
    expect(await service.acquire(guest, 'another', { ownership: 'borrowed' })).toBe(session)
    await session.send('Runtime.enable')
    service.release(guest, 'annotation')
    expect(session.isAvailable()).toBe(true)
    await vi.advanceTimersByTimeAsync(10 * 60_000)
    expect(service.get(guest.id)).toBe(session)
    await expect(service.acquire(guest, 'mcp', { ownership: 'managed', close: mock.close })).rejects.toThrow(
      'not_allowed'
    )
    service.release(guest, 'another')
    expect(service.get(guest.id)).toBeUndefined()
    expect(mock.debugger.isAttached()).toBe(false)
    expect(mock.isDestroyed()).toBe(false)
  })

  it('evicts the oldest temporary managed tab without counting borrowed pages', async () => {
    const managed = Array.from({ length: 5 }, (_, i) => createGuest(i + 1))
    for (let i = 0; i < 12; i++) await service.acquire(createGuest(100 + i).guest, 'owner', { ownership: 'borrowed' })
    for (const { guest, mock } of managed) {
      await service.acquire(guest, 'owner', { ownership: 'managed', close: mock.close })
      await vi.advanceTimersByTimeAsync(10)
    }
    expect(managed[0].mock.isDestroyed()).toBe(true)
    expect(managed.slice(1).every(({ mock }) => !mock.isDestroyed())).toBe(true)
    expect(service.get(100)).toBeDefined()
  })

  it('rejects acquisitions when the global budget contains only deliverables', async () => {
    for (let i = 0; i < 8; i++) {
      const { guest, mock } = createGuest(i)
      const session = await service.acquire(guest, `owner-${i}`, { ownership: 'managed', close: mock.close })
      session.retention = 'deliverable'
    }
    const { guest, mock } = createGuest(9)
    await expect(service.acquire(guest, 'new', { ownership: 'managed', close: mock.close })).rejects.toThrow(
      'budget_exceeded'
    )
    expect(Array.from({ length: 8 }, (_, i) => service.get(i))).not.toContain(undefined)
  })

  it('rejects a reentrant acquisition during shutdown', async () => {
    const first = createGuest(1)
    const second = createGuest(2)
    let rejected: Promise<unknown> | undefined
    await service.acquire(first.guest, 'owner', {
      ownership: 'managed',
      close: () => {
        rejected = expect(service.acquire(second.guest, 'owner', { ownership: 'borrowed' })).rejects.toMatchObject({
          code: 'debugger_unavailable'
        })
        first.mock.close()
      }
    })
    await service._doStop()
    await rejected
    expect(service.get(2)).toBeUndefined()
    expect(second.mock.listenerCount('destroyed')).toBe(0)
  })
})
