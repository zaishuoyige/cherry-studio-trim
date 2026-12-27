import { MockMainPreferenceServiceUtils } from '@test-mocks/main/PreferenceService'
import { beforeEach, describe, expect, it } from 'vitest'

import { isLoopbackAddress, screenLanRequest } from '../lanGuard'

/** A minimal request-like carrying an injected peer address, as srvx exposes via `.ip`. */
const requestFrom = (method: string, ip: string | undefined, headers?: Record<string, string>): Request =>
  ({ method, ip, headers: new Headers(headers) }) as unknown as Request

describe('isLoopbackAddress', () => {
  it('accepts every loopback form the Node stack can present', () => {
    for (const address of ['127.0.0.1', '127.5.5.5', '::1', '::ffff:127.0.0.1']) {
      expect(isLoopbackAddress(address)).toBe(true)
    }
  })

  it('treats a missing address as loopback (in-process handle, no socket)', () => {
    expect(isLoopbackAddress(undefined)).toBe(true)
  })

  it('rejects LAN and mapped-LAN addresses', () => {
    for (const address of ['192.168.1.8', '10.0.0.5', '::ffff:192.168.1.8', 'fd00::2', '2001:db8::2']) {
      expect(isLoopbackAddress(address)).toBe(false)
    }
  })
})

describe('screenLanRequest', () => {
  beforeEach(() => {
    MockMainPreferenceServiceUtils.resetMocks()
    MockMainPreferenceServiceUtils.setPreferenceValue('feature.api_gateway.enabled', true)
    MockMainPreferenceServiceUtils.setPreferenceValue('feature.api_gateway.lan_http_enabled', false)
  })

  it('lets a loopback caller through', () => {
    expect(screenLanRequest(requestFrom('POST', '127.0.0.1'), '/v1/chat/completions')).toBeUndefined()
  })

  it.each(['192.168.1.8', 'fd00::2', '2001:db8::2'])(
    'blocks non-loopback HTTP callers from %s when LAN HTTP is disabled',
    (address) => {
      expect(screenLanRequest(requestFrom('POST', address), '/v1/chat/completions')).toEqual({
        error: expect.stringContaining('not reachable over the LAN')
      })
    }
  )

  it.each(['192.168.1.8', 'fd00::2', '2001:db8::2'])(
    'lets %s reach model API endpoints when LAN HTTP is enabled while blocking non-model routes',
    (address) => {
      MockMainPreferenceServiceUtils.setPreferenceValue('feature.api_gateway.lan_http_enabled', true)
      expect(screenLanRequest(requestFrom('POST', address), '/v1/chat/completions')).toBeUndefined()
      expect(screenLanRequest(requestFrom('GET', address), '/v1/models')).toBeUndefined()
      expect(screenLanRequest(requestFrom('GET', address), '/v1/mcps/x/mcp')).toEqual({
        error: expect.stringContaining('not reachable over the LAN')
      })
    }
  )

  it.each(['192.168.1.8', 'fd00::2'])(
    'blocks non-loopback callers from %s when the gateway is disabled while keeping loopback open',
    (address) => {
      MockMainPreferenceServiceUtils.setPreferenceValue('feature.api_gateway.enabled', false)
      MockMainPreferenceServiceUtils.setPreferenceValue('feature.api_gateway.lan_http_enabled', true)
      expect(screenLanRequest(requestFrom('POST', address), '/v1/chat/completions')).toEqual({
        error: 'Forbidden: LAN access is disabled'
      })
      expect(screenLanRequest(requestFrom('GET', '127.0.0.1'), '/health')).toBeUndefined()
      expect(screenLanRequest(requestFrom('GET', '::1'), '/health')).toBeUndefined()
    }
  )
})
