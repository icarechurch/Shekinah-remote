import { useState } from "react";
import { Icon } from "@/components/ui/Icon";

interface OutputControlsProps {
  programMode: "cue" | "clear" | "black";
  locked: boolean;
  projectOpen: boolean;
  showText: boolean;
  canRestore: boolean;
  pending: boolean;
  onClearScreen: () => void;
  onClearText: () => void;
  onBlackout: () => void;
  onRestore: () => void;
  onDisconnect: () => void;
  onClose: () => void;
}

export function OutputControls({
  programMode,
  locked,
  projectOpen,
  showText,
  canRestore,
  pending,
  onClearScreen,
  onClearText,
  onBlackout,
  onRestore,
  onDisconnect,
  onClose,
}: OutputControlsProps) {
  const [confirmBlackout, setConfirmBlackout] = useState(false);

  return (
    <aside className="output-panel panel">
      <div className="output-mobile-heading">
        <div>
          <p className="eyebrow">OUTPUT CONTROLS</p>
          <h2>Output safety</h2>
        </div>
        <div className="output-panel-actions">
          <button className="icon-button" onClick={onClose} aria-label="Close output controls">
            <Icon name="x" />
          </button>
        </div>
      </div>

      <div className={`safety-status ${locked ? "locked" : ""}`}>
        <span className="safety-icon">
          <Icon name={locked ? "lock" : "unlock"} />
        </span>
        <span>
          <small>OUTPUT SAFETY · SHEKINAH</small>
          <strong>{locked ? "Locked" : "Unlocked"}</strong>
        </span>
        <i />
      </div>

      <div className="output-copy">
        <p className="eyebrow">OUTPUT CONTROLS</p>
        <h2>Control what the audience sees</h2>
      </div>

      <div className="output-actions">
        <button
          className={programMode === "clear" ? "active" : ""}
          onClick={onClearScreen}
          disabled={!projectOpen || locked || pending || programMode === "clear"}
        >
          <span>
            <Icon name="slash" />
          </span>
          <b>Clear screen</b>
          <small>Hide all output</small>
        </button>

        <button onClick={onClearText} disabled={!projectOpen || locked || pending || !showText}>
          <span>
            <Icon name="layers" />
          </span>
          <b>Clear text layer</b>
          <small>{showText ? "Keep background" : "Text is already hidden"}</small>
        </button>

        {!confirmBlackout ? (
          <button
            className={`blackout ${programMode === "black" ? "active" : ""}`}
            onClick={() => setConfirmBlackout(true)}
            disabled={!projectOpen || locked || pending || programMode === "black"}
          >
            <span>
              <Icon name="power" />
            </span>
            <b>{programMode === "black" ? "Blackout active" : "Blackout"}</b>
            <small>Cut all output</small>
          </button>
        ) : (
          <div className="confirm-blackout">
            <strong>Confirm blackout?</strong>
            <small>This immediately cuts the main output.</small>
            <div>
              <button onClick={() => setConfirmBlackout(false)} disabled={pending}>
                Cancel
              </button>
              <button
                disabled={!projectOpen || locked || pending}
                onClick={() => {
                  onBlackout();
                  setConfirmBlackout(false);
                }}
              >
                Confirm
              </button>
            </div>
          </div>
        )}

        {programMode !== "cue" && (
          <button
            className="restore"
            onClick={onRestore}
            disabled={!projectOpen || pending || !canRestore}
          >
            <span>
              <Icon name="refresh" />
            </span>
            <b>Restore output</b>
            <small>{canRestore ? "Take the current live cue again" : "No current live cue"}</small>
          </button>
        )}
      </div>

      <div className="safety-footer">
        <p className="safety-note">
          <Icon name="shield" size={15} /> Output safety is read only and managed in Shekinah.
        </p>
        <button className="reconnect" onClick={onDisconnect}>
          <Icon name="refresh" size={14} /> <span>Reconnect</span>
        </button>
      </div>
    </aside>
  );
}

interface OutputDrawerProps extends OutputControlsProps {
  open: boolean;
}

export function OutputDrawer({ open, ...controlsProps }: OutputDrawerProps) {
  if (!open) return null;

  return (
    <div className="drawer-backdrop" onClick={controlsProps.onClose}>
      <div className="drawer" onClick={(event) => event.stopPropagation()}>
        <OutputControls {...controlsProps} />
      </div>
    </div>
  );
}
