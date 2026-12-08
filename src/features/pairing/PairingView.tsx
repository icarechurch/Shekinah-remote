import { useEffect, useRef, useState, type FormEvent } from 'react'
import { BrandLogo } from '@/components/ui/BrandLogo'
import { Icon } from '@/components/ui/Icon'
import { DEFAULT_PAIRING_CONFIG, MOCK_CONNECT_DELAY_MS } from '@/data/mock-service'
import type { PairingConfig } from '@/types/remote'

interface PairingViewProps {
  initialConfig?: PairingConfig
  onConnect: (config: PairingConfig) => void
}

export function PairingView({ initialConfig = DEFAULT_PAIRING_CONFIG, onConnect }: PairingViewProps) {
  const [showToken, setShowToken] = useState(false)
  const [connecting, setConnecting] = useState(false)
  const [url, setUrl] = useState(initialConfig.url)
  const [token, setToken] = useState(initialConfig.token)
  const timerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current)
      }
    }
  }, [])

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (connecting || !url.trim() || !token.trim()) return

    setConnecting(true)
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null
      setConnecting(false)
      onConnect({ url: url.trim(), token: token.trim() })
    }, MOCK_CONNECT_DELAY_MS)
  }

  return (
    <main className="pairing-page">
      <div className="pairing-glow" />
      <header className="pairing-header">
        <BrandLogo />
        <span className="prototype-pill">FRONTEND MOCK</span>
      </header>

      <section className="pairing-card">
        <div className="pairing-icon">
          <Icon name="monitor" size={28} />
        </div>
        <p className="eyebrow">REMOTE OPERATOR</p>
        <h1>Connect to Shekinah</h1>
        <p className="pairing-intro">
          Enter the connection details shown in Shekinah to control your presentation remotely.
        </p>

        <form onSubmit={handleSubmit}>
          <label>
            <span>Shekinah URL</span>
            <input value={url} onChange={(event) => setUrl(event.target.value)} />
            <small>The local address of the presenting computer</small>
          </label>

          <label>
            <span>Pairing token</span>
            <div className="input-action">
              <input
                type={showToken ? 'text' : 'password'}
                value={token}
                onChange={(event) => setToken(event.target.value)}
              />
              <button
                type="button"
                onClick={() => setShowToken((visible) => !visible)}
                aria-label={showToken ? 'Hide token' : 'Show token'}
              >
                <Icon name={showToken ? 'eye-off' : 'eye'} />
              </button>
            </div>
          </label>

          <button className="connect-button" disabled={connecting || !url.trim() || !token.trim()}>
            {connecting ? (
              <>
                <span className="spinner" /> Connecting…
              </>
            ) : (
              <>
                Connect to Shekinah <Icon name="arrow-right" />
              </>
            )}
          </button>
        </form>

        <div className="pairing-help">
          <Icon name="shield" />
          <p>
            <strong>Where do I find this?</strong>
            <br />
            In Shekinah, go to <b>Remote Control → Show Pairing Token</b>.
          </p>
        </div>
      </section>

      <footer className="pairing-footer">
        <span className="status-dot" /> Secure local connection · Mock mode
      </footer>
    </main>
  )
}
