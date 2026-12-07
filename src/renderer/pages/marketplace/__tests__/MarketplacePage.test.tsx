import { createMemoryHistory, createRootRoute, createRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import i18next from 'i18next'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { Route as MarketplaceRoute } from '@renderer/routes/app/marketplace'

vi.mock('@cherrystudio/ui', async (importOriginal) => importOriginal())
vi.mock('@renderer/hooks/useBuiltinMcpCatalog', () => ({
  useBuiltinMcpCatalog: () => ({ presets: [], mcpServers: [], adding: new Set(), isLoading: false })
}))
beforeEach(async () => {
  await i18next.changeLanguage('en-us')
  vi.stubGlobal('scrollTo', vi.fn())
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  )
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it('shows only MCP and restores its current source from the route', async () => {
  const user = userEvent.setup()
  const root = createRootRoute()
  const marketplace = createRoute({
    getParentRoute: () => root,
    path: '/app/marketplace',
    validateSearch: MarketplaceRoute.options.validateSearch,
    component: MarketplaceRoute.options.component
  })
  const router = createRouter({
    routeTree: root.addChildren([marketplace]),
    history: createMemoryHistory({ initialEntries: ['/app/marketplace?mcpView=sources'] })
  })
  await router.load()
  render(<RouterProvider router={router} />)
  expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: /^Manage MCP$/ })).toBeVisible()
  expect(screen.getByRole('button', { name: 'More sources' })).toHaveAttribute('aria-pressed', 'true')

  await user.click(screen.getByRole('button', { name: 'Picks' }))
  await waitFor(() => expect(router.state.location.search).toEqual({ mcpView: 'curated' }))
  await act(async () => {
    await router.navigate({ to: '/app/marketplace', search: { mcpView: 'sources' } })
  })
  expect(screen.getByRole('button', { name: 'More sources' })).toHaveAttribute('aria-pressed', 'true')
})
