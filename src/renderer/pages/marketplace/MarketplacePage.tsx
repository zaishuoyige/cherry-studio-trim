import { getRouteApi, useNavigate } from '@tanstack/react-router'
import { Settings2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button, ScrollArea } from '@cherrystudio/ui'
import { ResourceCatalogSearchInput } from '@renderer/components/resourceCatalog/ResourceCatalogSearchInput'
import { useBuiltinMcpCatalog } from '@renderer/hooks/useBuiltinMcpCatalog'
import { openSettingsTab } from '@renderer/services/mainWindowNavigation'

import { MarketplaceMcp } from './MarketplaceMcp'

const marketplaceRoute = getRouteApi('/app/marketplace')

export default function MarketplacePage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { mcpView, mcpProvider } = marketplaceRoute.useSearch()
  const [query, setQuery] = useState('')
  const catalog = useBuiltinMcpCatalog()
  const moreMcpSources = mcpView === 'sources' || Boolean(mcpProvider)

  return (
    <div className="@container flex h-full min-h-0 flex-col bg-background px-4 pt-4" data-testid="marketplace-page">
      <ResourceCatalogSearchInput
        value={query}
        onValueChange={setQuery}
        placeholder={t('marketplace.search_placeholder')}
        aria-label={t('marketplace.search_placeholder')}
        className="shrink-0 [&_input]:h-10 [&_input]:rounded-xl"
      />
      <div className="flex shrink-0 items-center gap-2 py-3">
        <Button
          size="sm"
          variant={moreMcpSources ? 'ghost' : 'default'}
          className="shrink-0 rounded-full focus-visible:underline"
          aria-pressed={!moreMcpSources}
          style={moreMcpSources ? undefined : { backgroundColor: 'var(--primary)' }}
          onClick={() => void navigate({ to: '/app/marketplace', search: { mcpView: 'curated' }, replace: true })}>
          {t('marketplace.curated')}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className={'shrink-0 rounded-full ' + (moreMcpSources ? 'bg-accent' : '')}
          aria-pressed={moreMcpSources}
          onClick={() => void navigate({ to: '/app/marketplace', search: { mcpView: 'sources' }, replace: true })}>
          {t('marketplace.more_sources')}
        </Button>
        <Button size="sm" variant="ghost" className="ml-auto" onClick={() => openSettingsTab('/settings/mcp/servers')}>
          <Settings2 className="size-4" />
          {t('marketplace.manage_mcp')}
        </Button>
      </div>
      <ScrollArea key={String(moreMcpSources)} className="min-h-0 flex-1" contentProps={{ className: 'pb-4' }}>
        <MarketplaceMcp
          catalog={catalog}
          query={query}
          moreSources={moreMcpSources}
          providerKey={mcpProvider}
          onProviderChange={(providerKey) =>
            void navigate({
              to: '/app/marketplace',
              search: { mcpView: 'sources', mcpProvider: providerKey },
              replace: true
            })
          }
          active
        />
      </ScrollArea>
    </div>
  )
}
