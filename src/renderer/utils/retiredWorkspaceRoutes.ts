const retiredWorkspaceRoutes = [
  '/app/agents',
  '/app/knowledge',
  '/settings/device-connections',
  '/settings/file-processing',
  '/settings/ocr',
  '/app/browser',
  '/app/code',
  '/app/mini-app',
  '/app/notes',
  '/app/release-notes',
  '/app/scheduled-tasks',
  '/settings/browser',
  '/settings/computer-use',
  '/settings/local-agents',
  '/settings/scheduled-tasks',
  '/settings/skills',
  '/settings/subscription',
  '/settings/usage',
  '/app/translate',
  '/settings/channels',
  '/settings/quick-assistant',
  '/settings/selection-assistant',
  '/settings/screenshot'
]

export function isRetiredWorkspaceRoute(path: string): boolean {
  return retiredWorkspaceRoutes.some((route) => path === route || path.startsWith(`${route}/`))
}
