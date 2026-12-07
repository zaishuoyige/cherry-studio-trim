import process from 'node:process'

import { app } from 'electron'

import { loggerService } from '@logger'
import { isDev } from '@main/core/platform'
import { isSelfHardenedSession } from '@main/core/security/selfHardenedSessions'

const logger = loggerService.withContext('ProcessDiagnostics')

/** Set up local error logging and response-header normalization before app readiness. */
export function initProcessDiagnostics(): void {
  installProcessErrorHandlers()
  hardenWebContents()
}

/**
 * In production, observe uncaught exceptions without suppressing Node's
 * default exit, and log unhandled rejections. In dev, leave both unset so
 * errors propagate to the terminal with their full, unswallowed stack traces.
 */
function installProcessErrorHandlers(): void {
  if (isDev) return

  process.on('uncaughtExceptionMonitor', (error) => {
    logger.error('Uncaught Exception:', error)
  })

  process.on('unhandledRejection', (reason, promise) => {
    logger.error(`Unhandled Rejection at: ${promise} reason: ${reason}`)
  })
}

function hardenWebContents(): void {
  app.on('web-contents-created', (_, webContents) => {
    // Electron permits one response-header handler per session. Self-hardened
    // sessions such as mini apps install their own handler.
    if (isSelfHardenedSession(webContents.session)) return
    webContents.session.webRequest.onHeadersReceived((details, callback) => {
      callback({ responseHeaders: filterByteStringResponseHeaders(details.responseHeaders) })
    })
  })
}

function filterByteStringResponseHeaders(headers: Record<string, string[]> | undefined): Record<string, string[]> {
  const filteredHeaders: Record<string, string[]> = {}

  for (const [name, values] of Object.entries(headers ?? {})) {
    const compatibleValues = values.filter((value) => {
      for (let index = 0; index < value.length; index++) {
        if (value.charCodeAt(index) > 0xff) return false
      }
      return true
    })

    if (compatibleValues.length > 0) {
      filteredHeaders[name] = compatibleValues
    }
  }

  return filteredHeaders
}
