import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { DEFAULT_PAIRING_CONFIG } from '@/data/mock-service'
import { triggerHaptic } from '@/lib/capacitor'
import type { PairingConfig } from '@/types/remote'

const SESSION_STORAGE_KEY = 'shekinah_remote_session'

interface PairingSessionContextValue {
  hydrated: boolean
  connected: boolean
  config: PairingConfig
  connect: (config: PairingConfig) => void
  disconnect: () => void
}

const PairingSessionContext = createContext<PairingSessionContextValue | null>(null)

export function PairingSessionProvider({ children }: { children: ReactNode }) {
  const [hydrated, setHydrated] = useState(false)
  const [connected, setConnected] = useState(false)
  const [config, setConfig] = useState<PairingConfig>(DEFAULT_PAIRING_CONFIG)

  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(SESSION_STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<{ connected: boolean; config: PairingConfig }>
        if (parsed.config?.url && parsed.config?.token) {
          setConfig(parsed.config)
        }
        if (parsed.connected) {
          setConnected(true)
        }
      }
    } catch {
      // Ignore malformed or unavailable sessionStorage.
    } finally {
      setHydrated(true)
    }
  }, [])

  const connect = useCallback((nextConfig: PairingConfig) => {
    setConfig(nextConfig)
    setConnected(true)
    void triggerHaptic('medium')
    try {
      window.sessionStorage.setItem(
        SESSION_STORAGE_KEY,
        JSON.stringify({ connected: true, config: nextConfig }),
      )
    } catch {
      // Ignore storage quota errors.
    }
  }, [])

  const disconnect = useCallback(() => {
    setConnected(false)
    void triggerHaptic('light')
    try {
      window.sessionStorage.removeItem(SESSION_STORAGE_KEY)
    } catch {
      // Ignore storage errors.
    }
  }, [])

  return (
    <PairingSessionContext.Provider value={{ hydrated, connected, config, connect, disconnect }}>
      {children}
    </PairingSessionContext.Provider>
  )
}

export function usePairingSession(): PairingSessionContextValue {
  const context = useContext(PairingSessionContext)
  if (!context) {
    throw new Error('usePairingSession must be used within a PairingSessionProvider')
  }
  return context
}
