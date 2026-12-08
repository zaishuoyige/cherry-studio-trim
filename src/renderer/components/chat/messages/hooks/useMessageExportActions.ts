import { useCallback, useMemo } from 'react'

import type { MessageListActions } from '@renderer/components/chat/messages/types'
import { useNotesSettings } from '@renderer/hooks/useNotesSettings'
import { ipcApi } from '@renderer/ipc'
import { chooseImageExportMode } from '@renderer/services/imageExportModeChooser'
import type { ExportMessages, MessageExportTarget, MessageExportView } from '@renderer/types/messageExport'

type MessageExportActions = Pick<
  MessageListActions,
  'saveTextFile' | 'saveImage' | 'saveToKnowledge' | 'exportMessageAsMarkdown' | 'exportToNotes' | 'exportToWord'
>

interface MessageExportActionParams {
  topicName?: string
}

export function useMessageExportActions({
  topicName
}: MessageExportActionParams): MessageExportActions & { exportMessages: ExportMessages } {
  const { notesPath } = useNotesSettings()

  const exportContent = useCallback(
    async (messages: MessageExportView[], target: MessageExportTarget, title?: string) => {
      const { exportMessagesToTarget } = await import('@renderer/services/ExportService')
      return exportMessagesToTarget(messages, target, {
        title,
        chooseImageMode: chooseImageExportMode
      })
    },
    []
  )

  const exportMessages = useCallback<ExportMessages>(
    (messages, target) => exportContent(messages, target, topicName?.trim() || undefined),
    [exportContent, topicName]
  )

  const saveTextFile = useCallback((fileName: string, content: string) => {
    return window.api.file.save(fileName, content)
  }, [])

  const saveImage = useCallback((fileName: string, dataUrl: string) => {
    return window.api.file.saveImage(fileName, dataUrl)
  }, [])

  const exportToWord = useCallback(async (markdown: string, title: string) => {
    await ipcApi.request('export.word.from_markdown', { markdown, fileName: title })
  }, [])

  const saveToKnowledge = useCallback(async (message: MessageExportView) => {
    const { default: SaveToKnowledgePopup } = await import('@renderer/components/SaveToKnowledgePopup')
    void SaveToKnowledgePopup.showForMessage(message)
  }, [])

  const exportMessageAsMarkdown = useCallback(
    async (message: MessageExportView, includeReasoning?: boolean) => {
      await exportContent([message], includeReasoning ? 'markdown-reason' : 'markdown')
    },
    [exportContent]
  )

  const exportToNotes = useCallback(
    async (message: MessageExportView) => {
      const { exportMessageToNotes, getMessageTitle, messageToMarkdown } =
        await import('@renderer/services/ExportService')
      const title = await getMessageTitle(message)
      const markdown = await messageToMarkdown(message)
      return exportMessageToNotes(title, markdown, notesPath)
    },
    [notesPath]
  )

  return useMemo(
    () => ({
      saveTextFile,
      saveImage,
      saveToKnowledge,
      exportMessageAsMarkdown,
      exportMessages,
      exportToNotes,
      exportToWord
    }),
    [exportMessageAsMarkdown, exportMessages, exportToNotes, exportToWord, saveImage, saveTextFile, saveToKnowledge]
  )
}
