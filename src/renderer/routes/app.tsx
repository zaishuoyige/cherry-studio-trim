import { createFileRoute, Outlet, redirect } from '@tanstack/react-router'

import { isRetiredWorkspaceRoute } from '@renderer/utils/retiredWorkspaceRoutes'

export const Route = createFileRoute('/app')({
  beforeLoad: ({ location }) => {
    if (isRetiredWorkspaceRoute(location.pathname)) throw redirect({ to: '/app/chat', replace: true })
  },
  component: () => <Outlet />
})
