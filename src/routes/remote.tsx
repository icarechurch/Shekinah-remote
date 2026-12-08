import { useEffect } from 'react'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { usePairingSession } from '@/features/pairing/session-context'
import { RemoteDashboard } from '@/features/remote/RemoteDashboard'

export const Route = createFileRoute('/remote')({
  component: RemoteRoute,
})

function RemoteRoute() {
  const navigate = useNavigate()
  const { hydrated, connected, disconnect } = usePairingSession()

  useEffect(() => {
    if (hydrated && !connected) {
      void navigate({ to: '/', replace: true })
    }
  }, [connected, hydrated, navigate])

  if (!hydrated || !connected) {
    return null
  }

  return (
    <RemoteDashboard
      onDisconnect={() => {
        disconnect()
        void navigate({ to: '/', replace: true })
      }}
    />
  )
}
