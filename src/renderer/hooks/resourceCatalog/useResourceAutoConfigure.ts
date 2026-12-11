import { useCallback, useMemo } from 'react'
import { useTranslation } from 'react-i18next'

import { useBuiltinMcpCatalog } from '@renderer/hooks/useBuiltinMcpCatalog'
import { getBuiltInMcpServerDescriptionLabelKey } from '@renderer/i18n/label'
import { fetchGenerate } from '@renderer/utils/aiGeneration'
import {
  type AutoConfigCatalogs,
  type AutoConfigDraft,
  buildAutoConfigInput,
  getFeaturedMcpName,
  parseAutoConfigDraft,
  readAutoConfigProgress,
  RESOURCE_AUTO_CONFIG_SYSTEM_PROMPT,
  toFeaturedMcpId
} from '@renderer/utils/resourceCatalog'
import { isBrowserMcpServer } from '@shared/utils/mcp'

/** What a streaming auto create has produced so far, named for display. */
export type AutoConfigProgressView = {
  prompt: string
  promptDone: boolean
  /** MCP servers and the permission mode (Agent) or web search (Assistant) picked so far. */
  tools: { done: boolean; picks: string[] }
  /** Agent only. */
}

/**
 * Runs the creator skill against what the user actually has installed, plus the featured MCP
 * servers that need no configuration. Generation uses the default model (as prompt polishing
 * does); agent-only models may not serve one-shot text.
 */
export function useResourceAutoConfigure() {
  const { t } = useTranslation()
  const mcpCatalog = useBuiltinMcpCatalog()
  const { mcpServers, featured, isLoading: mcpLoading } = mcpCatalog

  const catalogs = useMemo<AutoConfigCatalogs>(
    () => ({
      mcpServers: [
        ...mcpServers
          .filter((server) => server.isActive && !isBrowserMcpServer(server))
          .map(({ id, name, description }) => ({ id, name, description })),
        ...featured.map((preset) => ({
          id: toFeaturedMcpId(preset.name),
          name: preset.name,
          description: t(getBuiltInMcpServerDescriptionLabelKey(preset.name))
        }))
      ]
    }),
    [featured, mcpServers, t]
  )

  const generate = useCallback(
    async ({
      signal,
      ...request
    }: {
      purpose: string
      name: string
      signal: AbortSignal
      onProgress?: (progress: AutoConfigProgressView) => void
    }): Promise<AutoConfigDraft | null> => {
      const { onProgress, ...input } = request
      const nameOf = (items: { id: string; name: string }[], ids: string[]) =>
        ids.flatMap((id) => items.find((item) => item.id === id)?.name ?? [])
      let streamed = ''
      const text = await fetchGenerate({
        prompt: RESOURCE_AUTO_CONFIG_SYSTEM_PROMPT,
        content: buildAutoConfigInput({ catalogs, ...input }),
        throwOnError: true,
        signal,
        utilityTask: true,
        onTextDelta: onProgress
          ? (delta) => {
              streamed += delta
              const { prompt, promptDone, tools } = readAutoConfigProgress(streamed)
              onProgress({
                prompt,
                promptDone,
                tools: {
                  done: tools.done,
                  picks: [
                    ...nameOf(catalogs.mcpServers, tools.mcpServerIds),
                    ...(tools.enableWebSearch ? [t('library.config.dialogs.create.result.web_search')] : [])
                  ]
                }
              })
            }
          : undefined
      })
      return parseAutoConfigDraft(text, { catalogs })
    },
    [catalogs, t]
  )

  /** Installs the featured servers among `ids` and returns the IDs with their real server IDs; throws on a failed install. */
  const installFeaturedMcpServers = async (ids: string[]): Promise<string[]> => {
    const resolved: string[] = []
    for (const id of ids) {
      const name = getFeaturedMcpName(id)
      const preset = name ? mcpCatalog.presets.find((item) => item.name === name) : undefined
      resolved.push(preset ? (await mcpCatalog.installFeatured(preset)).id : id)
    }
    return resolved
  }

  return { ready: !mcpLoading, generate, installFeaturedMcpServers }
}
