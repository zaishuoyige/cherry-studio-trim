import { createFileRoute, redirect } from '@tanstack/react-router'

export const Route = createFileRoute('/app/browser')({
  beforeLoad: () => {
    throw redirect({ to: '/app/chat', replace: true })
  }
})
