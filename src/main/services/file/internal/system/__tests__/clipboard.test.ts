import { pathToFileURL } from 'node:url'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { AbsoluteFilePath } from '@shared/types/file'

const { write } = vi.hoisted(() => ({ write: vi.fn() }))
vi.mock('electron', () => ({
  clipboard: { write },
  ClipboardItem: class {
    constructor(readonly data: Record<string, string>) {}
  }
}))

import { writeFileToClipboard } from '../clipboard'

describe('writeFileToClipboard', () => {
  beforeEach(() => vi.resetAllMocks())
  it.each([
    ['/tmp/plain.txt', pathToFileURL('/tmp/plain.txt').href],
    ['/tmp/a # % 你好.txt', pathToFileURL('/tmp/a # % 你好.txt').href],
    ['/tmp/line\nbreak.txt', pathToFileURL('/tmp/line\nbreak.txt').href],
    ['/tmp/folder', pathToFileURL('/tmp/folder').href]
  ])('writes a single URI for %s', async (filePath, expected) => {
    await writeFileToClipboard(filePath as AbsoluteFilePath)
    expect(write).toHaveBeenCalledTimes(1)
    expect(write.mock.calls[0][0]).toHaveLength(1)
    expect(write.mock.calls[0][0][0].data).toEqual({ 'text/uri-list': expected })
  })
  it('propagates clipboard failures', async () => {
    write.mockRejectedValueOnce(new Error('clipboard failed'))
    await expect(writeFileToClipboard('/tmp/a' as AbsoluteFilePath)).rejects.toThrow('clipboard failed')
  })
})
