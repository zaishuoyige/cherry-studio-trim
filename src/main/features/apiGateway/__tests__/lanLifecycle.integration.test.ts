import type * as os from 'node:os'

import { MockMainPreferenceServiceUtils } from '@test-mocks/main/PreferenceService'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { BaseService } from '@main/core/lifecycle'
import type { UnifiedPreferenceKeyType } from '@shared/data/preference/preferenceTypes'

const stream = vi.hoisted(() => ({ controller: undefined as ReadableStreamDefaultController<Uint8Array> | undefined }))

vi.mock('@application', async () => {
  const { mockApplicationFactory } = await import('@test-mocks/main/application')
  const { MockMainPreferenceServiceExport } = await import('@test-mocks/main/PreferenceService')
  const preferences = MockMainPreferenceServiceExport.preferenceService
  return mockApplicationFactory({
    PreferenceService: {
      ...preferences,
      getMultiple: (keys: Record<string, UnifiedPreferenceKeyType>) =>
        Object.fromEntries(Object.entries(keys).map(([name, key]) => [name, preferences.get(key)]))
    }
  })
})

vi.mock('node:os', async (importOriginal) => ({
  ...(await importOriginal<typeof os>()),
  networkInterfaces: () => ({ en0: [{ address: '192.168.1.8', family: 'IPv4', internal: false }] })
}))

// Exercise the production routes and access guard on real sockets without invoking AI generation.
vi.mock('../app', async () => {
  const { Elysia } = await import('elysia')
  const { node } = await import('@elysia/node')
  const { screenLanRequest } = await import('../lanGuard')
  return {
    buildApp: () =>
      new Elysia({ adapter: node() })
        .onRequest(({ request, set }) => {
          const failure = screenLanRequest(request, new URL(request.url).pathname)
          if (failure) {
            set.status = 403
            return failure
          }
          return undefined
        })
        .get('/health', () => 'ok')
        .get(
          '/stream',
          () =>
            new Response(
              new ReadableStream<Uint8Array>({
                start(controller) {
                  stream.controller = controller
                  controller.enqueue(new TextEncoder().encode('before'))
                }
              }),
              { headers: { 'content-type': 'text/event-stream' } }
            )
        )
  }
})

import { ApiGatewayService } from '../ApiGatewayService'
import type { ApiGateway } from '../server'

beforeEach(() => {
  BaseService.resetInstances()
  MockMainPreferenceServiceUtils.resetMocks()
  MockMainPreferenceServiceUtils.setMultiplePreferenceValues({
    'feature.api_gateway.enabled': true,
    'feature.api_gateway.host': '127.0.0.1',
    'feature.api_gateway.port': 0,
    'feature.api_gateway.api_key': 'existing-key'
  })
})

describe('shared Gateway listener lifecycle', () => {
  it('preserves a local stream and new local requests when LAN access is toggled', async () => {
    const service = new ApiGatewayService()
    let reader: ReadableStreamDefaultReader<Uint8Array> | undefined
    try {
      await service._doInit()
      const gateway = (service as unknown as { apiGateway: ApiGateway }).apiGateway
      const localPort = gateway.getPort()
      const localOrigin = `http://127.0.0.1:${localPort}`
      const response = await fetch(`${localOrigin}/stream`)
      reader = response.body!.getReader()
      expect(new TextDecoder().decode((await reader.read()).value)).toBe('before')

      await service.setLanHttpEnabled(true)
      expect(gateway.getHost()).toBe('0.0.0.0')
      const lanResponse = await fetch(`${localOrigin}/health`)
      expect(await lanResponse.text()).toBe('ok')

      await service.setLanHttpEnabled(false)
      expect(gateway.getHost()).toBe('127.0.0.1')

      stream.controller!.enqueue(new TextEncoder().encode('after'))
      expect(new TextDecoder().decode((await reader.read()).value)).toBe('after')
      const localResponse = await fetch(`${localOrigin}/health`)
      expect(await localResponse.text()).toBe('ok')
      expect(service.getCurrentConfig()).toMatchObject({ enabled: true, host: '127.0.0.1' })
      await service.setLanHttpEnabled(true)
      expect((service as unknown as { apiGateway: ApiGateway }).apiGateway.getPort()).toBe(localPort)
    } finally {
      await reader?.cancel().catch(() => {})
      await service._doDestroy()
    }
  }, 15_000)

  it('reuses the configured Gateway port after restarting', async () => {
    const service = new ApiGatewayService()
    try {
      await service._doInit()
      const port = (service as unknown as { apiGateway: ApiGateway }).apiGateway.getPort()
      MockMainPreferenceServiceUtils.setPreferenceValue('feature.api_gateway.port', port)
      await service.setLanHttpEnabled(true)
      await service.restart()
      expect((await fetch(`http://127.0.0.1:${port}/health`)).status).toBe(200)
    } finally {
      await service._doDestroy()
    }
  })
})
