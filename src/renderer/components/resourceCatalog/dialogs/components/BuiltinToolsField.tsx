import { Wrench } from 'lucide-react'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

import { CLAUDE_TOOL_CATEGORIES, type ClaudeToolCategory } from '@shared/ai/claudecode/toolRegistry'
import type { AgentType } from '@shared/data/types/agent'

import { getAgentBuiltinTools } from './builtinTools'
import { CapabilityRow } from './CapabilityList'

const CATEGORY_LABEL_KEYS: Record<ClaudeToolCategory, string> = {
  file: 'library.config.agent.section.tools.category.file',
  shell: 'library.config.agent.section.tools.category.shell',
  search: 'library.config.agent.section.tools.category.search',
  context: 'library.config.agent.section.tools.category.context',
  orchestration: 'library.config.agent.section.tools.category.orchestration',
  media: 'library.config.agent.section.tools.category.media'
}
const CATEGORY_LABEL_FALLBACKS: Record<ClaudeToolCategory, string> = {
  file: 'File',
  shell: 'Shell',
  search: 'Search',
  context: 'Context',
  orchestration: 'Orchestration',
  media: 'Media'
}

const toolIcon = <Wrench size={13} strokeWidth={1.5} className="text-muted-foreground" />

/**
 * Built-in tools of an Agent runtime, edited as the opt-out `disabledTools` set (empty = all on):
 * browser control and computer use first, then the runtime's tools grouped by category.
 * Approval is governed by the permission mode, not here.
 */
export function BuiltinToolsField({
  agentType,
  disabledTools,
  onDisabledToolsChange,
  hasKnowledgeScope
}: {
  agentType: AgentType
  disabledTools: readonly string[]
  onDisabledToolsChange: (disabledTools: string[]) => void
  /** The kb_* tools are only injected once a knowledge base is bound, so they are hidden until then. */
  hasKnowledgeScope: boolean
}) {
  const { t } = useTranslation()
  const disabled = useMemo(() => new Set(disabledTools), [disabledTools])
  const setEnabled = (id: string, enabled: boolean) =>
    onDisabledToolsChange(enabled ? disabledTools.filter((name) => name !== id) : [...disabledTools, id])

  const sections = useMemo(() => {
    const tools = getAgentBuiltinTools(agentType, hasKnowledgeScope)
    return CLAUDE_TOOL_CATEGORIES.map((category) => ({
      category,
      label: t(CATEGORY_LABEL_KEYS[category], CATEGORY_LABEL_FALLBACKS[category]),
      items: tools
        .filter((tool) => tool.category === category)
        .map((tool) => ({
          id: tool.id,
          name: t(tool.labelKey, tool.labelFallback ?? tool.id),
          description: t(tool.descriptionKey, tool.descriptionFallback ?? ''),
          icon: toolIcon
        }))
    })).filter((section) => section.items.length > 0)
  }, [agentType, hasKnowledgeScope, t])

  return (
    <div className="flex min-w-0 flex-col gap-5">
      {sections.map((section) => (
        <div key={section.category} className="flex min-w-0 flex-col gap-2">
          <span className="font-medium text-muted-foreground text-xs">{section.label}</span>
          <div className="flex min-w-0 flex-col gap-1.5">
            {section.items.map((item) => (
              <CapabilityRow
                key={item.id}
                item={item}
                checked={!disabled.has(item.id)}
                onToggle={(enabled) => setEnabled(item.id, enabled)}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
