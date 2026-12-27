import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, expect, it, vi } from 'vitest'

import { SidebarIcon } from '@renderer/components/app/sidebarIcons'
import { type Tab, TabIdContext, TabsContext } from '@renderer/hooks/tab'
import { HomeTabRuntime } from '@renderer/pages/home/components/HomeTabRuntime'

import { TabIcon } from '../TabIcon'

vi.unmock('@cherrystudio/ui')

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it('uses the same glyph for the gateway tab and Launchpad tile', () => {
  const tab: Tab = { id: 'gateway', type: 'route', url: '/app/api-gateway', title: 'Unified Gateway' }
  const tabIcon = render(<TabIcon tab={tab} size={16} />)
  const tileIcon = render(<SidebarIcon icon="api_gateway" size={36} />)

  // Compare the decorative glyphs because a chat fallback has the same tab label.
  const tilePath = tileIcon.container.querySelector('svg path')?.getAttribute('d')
  expect(tilePath).toBeTruthy()
  expect(tabIcon.container.querySelector('svg path')).toHaveAttribute('d', tilePath)
})

// Catches a chat tab showing a broken image instead of the assistant's saved emoji.
it('shows the saved assistant emoji when the chat tab avatar fails to load', () => {
  function ChatTab() {
    const [tabs, setTabs] = useState<Tab[]>([{ id: 'chat', type: 'route', url: '/app/chat', title: 'Chat' }])
    const updateTab = (id: string, updates: Partial<Tab>) =>
      setTabs((prev) => prev.map((tab) => (tab.id === id ? { ...tab, ...updates } : tab)))
    return (
      <TabsContext value={{ tabs, updateTab } as never}>
        <TabIdContext value="chat">
          <HomeTabRuntime
            title="Topic"
            emoji="🦊"
            icon="file:///missing-avatar.png"
            preserveVisuals={false}
            activeTopicSource="query"
          />
        </TabIdContext>
        <TabIcon tab={tabs[0]} size={16} />
      </TabsContext>
    )
  }
  render(<ChatTab />)
  fireEvent.error(screen.getByRole('presentation'))
  expect(screen.queryByRole('presentation')).not.toBeInTheDocument()
  expect(screen.getAllByText('🦊').length).toBeGreaterThan(0)
})
