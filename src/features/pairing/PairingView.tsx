import { useState, type FormEvent } from "react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { Icon } from "@/components/ui/Icon";
import { RemoteApiError } from "@/lib/remote-api";
import type { PairingConfig } from "@/types/remote";

interface PairingViewProps {
  onConnect: (config: PairingConfig) => Promise<void>;
}

function pairingErrorMessage(error: unknown): string {
  if (error instanceof RemoteApiError) {
    if (error.status === 401) {
      return "Shekinah rejected this token. Copy the current token from Remote Control → Show Pairing Token.";
    }
    if (error.code === "unsupported_api_version") {
      return "This Shekinah version is not supported by the remote. Update Shekinah and try again.";
    }
    if (error.code === "invalid_url") {
      return error.message;
    }
    if (error.code === "network_error" || error.code === "request_timeout") {
      return "Could not reach Shekinah. Check the address, start LAN Server, and connect both devices to the same Wi-Fi.";
    }
    return error.message;
  }
  return error instanceof Error ? error.message : "Could not connect to Shekinah.";
}

export function PairingView({ onConnect }: PairingViewProps) {
  const [showToken, setShowToken] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [url, setUrl] = useState("");
  const [token, setToken] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (connecting || !url.trim() || !token.trim()) return;

    setConnecting(true);
    setError(null);
    try {
      await onConnect({ url: url.trim(), token: token.trim() });
    } catch (connectionError) {
      setError(pairingErrorMessage(connectionError));
    } finally {
      setConnecting(false);
    }
  };

  return (
    <main className="pairing-page">
      <div className="pairing-glow" />
      <header className="pairing-header">
        <BrandLogo />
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
            <input
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              placeholder="http://192.168.1.20:47922"
              autoComplete="url"
              inputMode="url"
              aria-invalid={error ? true : undefined}
            />
            <small>Use a private IPv4 address shown by Start LAN Server.</small>
          </label>

          <label>
            <span>Pairing token</span>
            <div className="input-action">
              <input
                type={showToken ? "text" : "password"}
                value={token}
                onChange={(event) => setToken(event.target.value)}
                autoComplete="off"
                aria-invalid={error ? true : undefined}
              />
              <button
                type="button"
                onClick={() => setShowToken((visible) => !visible)}
                aria-label={showToken ? "Hide token" : "Show token"}
              >
                <Icon name={showToken ? "eye-off" : "eye"} />
              </button>
            </div>
          </label>

          {error && (
            <div className="pairing-error" role="alert">
              {error}
            </div>
          )}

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
            In Shekinah, go to <b>Remote Control → Start LAN Server</b>, then{" "}
            <b>Show Pairing Token</b>.
          </p>
        </div>
      </section>

      <footer className="pairing-footer">
        <span className="status-dot" /> Credentials stay in memory for this session
      </footer>
    </main>
  );
}
