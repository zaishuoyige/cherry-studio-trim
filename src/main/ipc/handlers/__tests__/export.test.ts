import { beforeEach, describe, expect, it, vi } from 'vitest'

const { exportToWordMock } = vi.hoisted(() => ({
  exportToWordMock: vi.fn()
}))

vi.mock('@main/services/ExportService', () => ({
  ExportService: vi.fn(function ExportServiceMock() {
    return { exportToWord: exportToWordMock }
  })
}))

import { exportHandlers } from '../export'

const ctx = { senderId: 'w1' }

beforeEach(() => {
  vi.clearAllMocks()
})

describe('exportHandlers', () => {
  it('to_word delegates the markdown + filename to ExportService', async () => {
    await exportHandlers['export.word.from_markdown']({ markdown: '# hi', fileName: 'doc' }, ctx)
    expect(exportToWordMock).toHaveBeenCalledWith('# hi', 'doc', 'w1')
  })
})
