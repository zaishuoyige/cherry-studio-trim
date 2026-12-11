import type React from 'react'

import type { NormalToolResponse } from '@renderer/types/mcpTool'
import { PROVIDER_WEB_SEARCH_TOOL_NAME, WEB_SEARCH_TOOL_NAME } from '@shared/ai/builtinTools'

import MessageMetaTool, { isMetaToolName } from './meta/MessageMetaTool'
import { isGenerateImageToolName } from './painting/generateImageTool'
import { MessageGenerateImageToolTitle } from './painting/MessageGenerateImage'
import { MessageWebSearchToolTitle } from './webSearch/MessageWebSearch'

const builtinToolsPrefix = 'builtin_'
export function chooseTool(toolResponse: NormalToolResponse): React.ReactNode | null {
  const toolName = toolResponse.tool.name
  if (isMetaToolName(toolName)) {
    return <MessageMetaTool toolResponse={toolResponse} />
  }

  if (toolName === WEB_SEARCH_TOOL_NAME || toolName === PROVIDER_WEB_SEARCH_TOOL_NAME) {
    return <MessageWebSearchToolTitle toolResponse={toolResponse} />
  }
  if (isGenerateImageToolName(toolName)) {
    return <MessageGenerateImageToolTitle toolResponse={toolResponse} />
  }
  // Historical `builtin_*` prefix kept for messages already stored in DB.
  if (toolName.startsWith(builtinToolsPrefix)) {
    const suffix = toolName.slice(builtinToolsPrefix.length)
    switch (suffix) {
      case 'web_search':
      case 'web_search_preview':
        return <MessageWebSearchToolTitle toolResponse={toolResponse} />
      default:
        return null
    }
  }

  return null
}
