import { useEffect } from 'react'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { PairingView } from '@/features/pairing/PairingView'
import { usePairingSession } from '@/features/pairing/session-context'

export const Route = createFileRoute('/')({
  component: PairingRoute,
})

function PairingRoute() {
  const navigate = useNavigate()
  const { hydrated, connected, config, connect } = usePairingSession()

  useEffect(() => {
    if (hydrated && connected) {
      void navigate({ to: '/remote', replace: true })
    }
  }, [connected, hydrated, navigate])

  return (
    <PairingView
      initialConfig={config}
      onConnect={(nextConfig) => {
        connect(nextConfig)
        void navigate({ to: '/remote' })
      }}
    />
  )
}
