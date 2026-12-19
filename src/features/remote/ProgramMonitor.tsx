import { Icon } from "@/components/ui/Icon";
import type { ProgramPreviewFrame } from "./use-program-preview";
import type { RemoteLiveCue } from "@/types/remote";

interface ProgramMonitorProps {
  liveCue: RemoteLiveCue | null;
  nextCueLabel: string;
  programMode: "cue" | "clear" | "black";
  showBackground: boolean;
  showText: boolean;
  programPreview: ProgramPreviewFrame | null;
}

export function ProgramMonitor({
  liveCue,
  nextCueLabel,
  programMode,
  showBackground,
  showText,
  programPreview,
}: ProgramMonitorProps) {
  const modeLabel = programMode.toUpperCase();

  return (
    <>
      <section className={`program-card mode-${programMode}`}>
        <div className="program-top">
          <span className="program-label">
            <i /> PROGRAM · {modeLabel}
          </span>
          <span className="output-label">
            <Icon name="monitor" size={15} /> MAIN OUTPUT · {showBackground ? "BG ON" : "BG OFF"} ·{" "}
            {showText ? "TEXT ON" : "TEXT OFF"}
          </span>
        </div>
        <div className={`program-screen ${programPreview ? "has-preview" : ""}`}>
          {programPreview ? (
            <img
              className="program-frame-image"
              src={programPreview.src}
              alt="Current Shekinah program preview"
            />
          ) : (
            <div className="screen-state" role="status">
              <Icon name="monitor" size={30} />
              <strong>Waiting for Shekinah preview</strong>
            </div>
          )}
        </div>
      </section>

      <div className="now-row">
        <div>
          <p className="eyebrow">NOW LIVE</p>
          <strong>{liveCue?.label ?? "No cue live"}</strong>
        </div>
        <div>
          <p className="eyebrow">UP NEXT</p>
          <strong>{nextCueLabel}</strong>
        </div>
      </div>
    </>
  );
}
