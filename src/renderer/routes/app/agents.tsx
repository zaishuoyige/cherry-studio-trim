import { createFileRoute } from '@tanstack/react-router'

import { parseAgentRouteSearch } from '@renderer/pages/agents/routeSearch'

export const Route = createFileRoute('/app/agents')({
  validateSearch: (search) => parseAgentRouteSearch(search),
  search: {
    middlewares: [
      ({ search, next }) => {
        const destination = next(search)
        if (!destination.agentId || destination.intent) return destination

        const normalized = { ...destination }
        delete normalized.sessionId
        return normalized
      }
    ]
  }
})
