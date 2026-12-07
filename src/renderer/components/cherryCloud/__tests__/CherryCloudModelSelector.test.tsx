import { mockUseQuery } from '@test-mocks/renderer/useDataApi'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Fragment, type ReactNode } from 'react'
import { expect, it, vi } from 'vitest'

import type { Model } from '@shared/data/types/model'
import type { Provider } from '@shared/data/types/provider'

import { CherryCloudModelSelector } from '../CherryCloudModelSelector'

vi.unmock('@cherrystudio/ui')
vi.mock('@renderer/components/VirtualList', () => ({
  DynamicVirtualList: ({
    list,
    children
  }: {
    list: { key: string }[]
    children: (item: any, index: number) => ReactNode
  }) => list.map((item, index) => <Fragment key={item.key}>{children(item, index)}</Fragment>)
}))
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => (key === 'settings.subscription.go_to_subscribe' ? 'Subscribe' : key) })
}))

it('offers the configured API model while excluding both CherryAI providers', async () => {
  const providers: Provider[] = ['cherryai', 'cherryai-subscription', 'custom-api'].map((id) => ({
    id,
    name: id,
    apiKeys: [],
    authType: 'api-key',
    reportsActualCost: false,
    settings: {},
    isEnabled: true
  }))
  const models: Model[] = providers.map(({ id }) => ({
    id: `${id}::example`,
    providerId: id,
    name: `Model from ${id}`,
    capabilities: [],
    supportsStreaming: true,
    isEnabled: true,
    isHidden: false
  }))
  mockUseQuery.mockImplementation((path) => ({
    data: path === '/models' ? models : path === '/providers' ? providers : [],
    isLoading: false,
    isRefreshing: false,
    refetch: vi.fn(),
    mutate: vi.fn()
  }))
  const onSelect = vi.fn()

  render(
    <CherryCloudModelSelector
      multiple={false}
      open
      onSelect={onSelect}
      trigger={<button type="button">Models</button>}
    />
  )

  expect(screen.queryByTestId('model-selector-item-cherryai::example')).not.toBeInTheDocument()
  expect(screen.queryByTestId('model-selector-item-cherryai-subscription::example')).not.toBeInTheDocument()
  await userEvent.click(await screen.findByTestId('model-selector-item-custom-api::example'))
  expect(onSelect).toHaveBeenCalledWith(models[2])
})
