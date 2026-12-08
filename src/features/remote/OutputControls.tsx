import { useState } from 'react'
import { Icon } from '@/components/ui/Icon'
import type { OutputMode } from '@/types/remote'

interface OutputControlsProps {
  mode: OutputMode
  locked: boolean
  onModeChange: (mode: OutputMode) => void
  onToggleLock: () => void
  onDisconnect: () => void
  onClose: () => void
}

export function OutputControls({
  mode,
  locked,
  onModeChange,
  onToggleLock,
  onDisconnect,
  onClose,
}: OutputControlsProps) {
  const [confirmBlackout, setConfirmBlackout] = useState(false)

  return (
    <aside className="output-panel panel">
      <div className="output-mobile-heading">
        <div>
          <p className="eyebrow">OUTPUT CONTROLS</p>
          <h2>Output safety</h2>
        </div>
        <div className="output-panel-actions">
          <button
            className="icon-button"
            onClick={onToggleLock}
            title={locked ? 'Unlock output controls' : 'Lock output controls'}
            aria-label={locked ? 'Unlock output controls' : 'Lock output controls'}
          >
            <Icon name={locked ? 'lock' : 'unlock'} />
          </button>
          <button className="icon-button" onClick={onClose} aria-label="Close output controls">
            <Icon name="x" />
          </button>
        </div>
      </div>

      <div className={`safety-status ${locked ? 'locked' : ''}`}>
        <span className="safety-icon">
          <Icon name={locked ? 'lock' : 'unlock'} />
        </span>
        <span>
          <small>OUTPUT SAFETY</small>
          <strong>{locked ? 'Locked' : 'Unlocked'}</strong>
        </span>
        <i />
      </div>

      <div className="output-copy">
        <p className="eyebrow">OUTPUT CONTROLS</p>
        <h2>Control what the audience sees</h2>
      </div>

      <div className="output-actions">
        <button
          className={mode === 'Clear' ? 'active' : ''}
          onClick={() => !locked && onModeChange(mode === 'Clear' ? 'Cue' : 'Clear')}
          disabled={locked}
        >
          <span>
            <Icon name="slash" />
          </span>
          <b>Clear screen</b>
          <small>Hide all output</small>
        </button>

        <button onClick={() => !locked && onModeChange('Clear')} disabled={locked}>
          <span>
            <Icon name="layers" />
          </span>
          <b>Clear text layer</b>
          <small>Keep background</small>
        </button>

        {!confirmBlackout ? (
          <button
            className={`blackout ${mode === 'Black' ? 'active' : ''}`}
            onClick={() => !locked && setConfirmBlackout(true)}
            disabled={locked}
          >
            <span>
              <Icon name="power" />
            </span>
            <b>{mode === 'Black' ? 'Restore output' : 'Blackout'}</b>
            <small>{mode === 'Black' ? 'Return to program' : 'Cut all output'}</small>
          </button>
        ) : (
          <div className="confirm-blackout">
            <strong>Confirm blackout?</strong>
            <small>This immediately cuts the main output.</small>
            <div>
              <button onClick={() => setConfirmBlackout(false)}>Cancel</button>
              <button
                onClick={() => {
                  onModeChange(mode === 'Black' ? 'Cue' : 'Black')
                  setConfirmBlackout(false)
                }}
              >
                Confirm
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="safety-footer">
        <p className="safety-note">
          <Icon name="shield" size={15} /> Commands are authorized by Shekinah.
        </p>
        <button className="reconnect" onClick={onDisconnect}>
          <Icon name="refresh" size={14} /> <span>Reconnect</span>
        </button>
      </div>
    </aside>
  )
}

interface OutputDrawerProps extends OutputControlsProps {
  open: boolean
}

export function OutputDrawer({ open, ...controlsProps }: OutputDrawerProps) {
  if (!open) return null

  return (
    <div className="drawer-backdrop" onClick={controlsProps.onClose}>
      <div className="drawer" onClick={(event) => event.stopPropagation()}>
        <OutputControls {...controlsProps} />
      </div>
    </div>
  )
}
