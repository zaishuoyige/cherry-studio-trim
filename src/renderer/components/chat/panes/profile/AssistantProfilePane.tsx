import { MessageSquare } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { requestComposerPrefill } from '@renderer/components/composer/variants/shared/useComposerPrefill'
import { AssistantAvatarPicker } from '@renderer/components/resourceCatalog/dialogs/components/AssistantAvatarPicker'
import { useDataChange, useQuery } from '@renderer/data/hooks/useDataApi'
import { useAssistant } from '@renderer/hooks/useAssistant'
import type { Assistant } from '@shared/data/types/assistant'

import { AssistantOutputs } from './ProfileOutputs'
import { ProfilePaneFrame } from './ProfilePaneFrame'
import { ProfilePaneHeader, ProfilePaneTabs, ProfileStartersSection } from './ProfilePaneParts'
import { AssistantProfileSettings } from './ProfilePaneSettings'
import { AssistantTopicsPage, ProfileStatTiles, RecentTopicsSection } from './ProfilePaneStats'
import { useProfileStarters } from './useProfileStarters'

/** Profile of the conversation's Assistant: who it is, its activity, and a few settings. */
export function AssistantProfilePane({
  assistantId,
  activeTopicId,
  onOpenTopic
}: {
  assistantId: string
  /** The conversation's topic, marked in the recent topics. */
  activeTopicId?: string
  onOpenTopic?: (topicId: string) => void
}) {
  const { t } = useTranslation()
  const [topicsOpen, setTopicsOpen] = useState(false)
  const onShowAllTopics = () => setTopicsOpen(true)
  const { assistant } = useAssistant(assistantId)

  if (!assistant) return <ProfilePaneFrame />
  if (topicsOpen) {
    return (
      <AssistantTopicsPage
        assistantId={assistant.id}
        activeTopicId={activeTopicId}
        onOpenTopic={onOpenTopic}
        onBack={() => setTopicsOpen(false)}
      />
    )
  }

  return (
    <ProfilePaneFrame>
      <ProfilePaneHeader
        avatar={
          <AssistantAvatarPicker
            assistantId={assistant.id}
            emoji={assistant.emoji}
            avatarSrc={assistant.avatarSrc}
            ariaLabel={t('library.config.dialogs.create.avatar_aria')}
            portalContainer={null}
            size="lg"
          />
        }
        name={assistant.name}
        description={assistant.description}
      />
      <ProfilePaneTabs
        activity={
          <>
            <AssistantUsage
              assistantId={assistant.id}
              activeTopicId={activeTopicId}
              onOpenTopic={onOpenTopic}
              onShowAllTopics={onShowAllTopics}
            />
            <TryAskingSection assistant={assistant} topicId={activeTopicId} />
            <AssistantProfileSettings assistant={assistant} />
          </>
        }
        outputs={<AssistantOutputs assistantId={assistant.id} />}
      />
    </ProfilePaneFrame>
  )
}

/** Opening questions generated from who the Assistant is; left out when they cannot be generated. */
function TryAskingSection({ assistant, topicId }: { assistant: Assistant; topicId?: string }) {
  const { t } = useTranslation()
  const starters = useProfileStarters({
    ownerId: assistant.id,
    mode: 'assistant',
    identity: { name: assistant.name, description: assistant.description, prompt: assistant.prompt },
    enabled: !!topicId
  })
  if (!topicId || starters.hidden || starters.status === 'unavailable') return null

  return (
    <ProfileStartersSection
      title={t('chat.profile_pane.try_asking.title')}
      hideLabel={t('chat.profile_pane.try_asking.hide')}
      loading={starters.status === 'loading'}
      cards={starters.items.map((item, index) => ({
        key: String(index),
        icon: <MessageSquare className="size-4 text-muted-foreground" />,
        title: item.title,
        hint: item.hint,
        onClick: () => requestComposerPrefill(topicId, item.prompt)
      }))}
      onHide={starters.hide}
    />
  )
}

function AssistantUsage({
  assistantId,
  activeTopicId,
  onOpenTopic,
  onShowAllTopics
}: {
  assistantId: string
  activeTopicId?: string
  onOpenTopic?: (topicId: string) => void
  onShowAllTopics?: () => void
}) {
  const { t } = useTranslation()
  const { data: stats, refetch } = useQuery('/assistants/:id/stats', { params: { id: assistantId } })
  useDataChange('/topics', () => void refetch())
  useDataChange('/ai-usage-records', () => void refetch())
  if (!stats) return null

  return (
    <>
      <ProfileStatTiles
        stats={[
          { label: t('chat.profile_pane.stats.topics'), value: stats.topicCount },
          { label: t('chat.profile_pane.stats.messages'), value: stats.messageCount },
          { label: t('chat.profile_pane.stats.recent_tokens'), value: stats.recentTokens }
        ]}
      />
      <RecentTopicsSection
        topics={stats.recentTopics}
        activeTopicId={activeTopicId}
        onOpenTopic={onOpenTopic}
        onShowAll={onShowAllTopics}
      />
    </>
  )
}
