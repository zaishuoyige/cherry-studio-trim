import { createFileRoute, redirect } from '@tanstack/react-router'

import SettingsPage from '@renderer/pages/settings/SettingsPage'
import { isRetiredWorkspaceRoute } from '@renderer/utils/retiredWorkspaceRoutes'

// 布局路由：SettingsPage 作为布局组件，使用 Outlet 渲染子路由
export const Route = createFileRoute('/settings')({
  beforeLoad: ({ location }) => {
    if (isRetiredWorkspaceRoute(location.pathname)) throw redirect({ to: '/settings/profile', replace: true })
  },
  component: SettingsPage
})
