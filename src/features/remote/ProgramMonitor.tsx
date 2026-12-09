import { Icon } from "@/components/ui/Icon";
import type { RemoteLiveCue } from "@/types/remote";

interface ProgramMonitorProps {
  liveCue: RemoteLiveCue | null;
  liveItemTitle: string | null;
  nextCueLabel: string;
  programMode: "cue" | "clear" | "black";
  showBackground: boolean;
  showText: boolean;
}

export function ProgramMonitor({
  liveCue,
  liveItemTitle,
  nextCueLabel,
  programMode,
  showBackground,
  showText,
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
        <div className="program-screen">
          {programMode === "cue" && liveCue && showText && (
            <>
              <p>{liveCue.summary}</p>
              <span>
                {liveItemTitle ?? "Live item"} · {liveCue.label}
              </span>
            </>
          )}
          {programMode === "cue" && liveCue && !showText && (
            <div className="screen-state">
              <Icon name="layers" size={30} />
              <strong>Text hidden</strong>
            </div>
          )}
          {programMode === "cue" && !liveCue && (
            <div className="screen-state">
              <Icon name="monitor" size={30} />
              <strong>No cue live</strong>
            </div>
          )}
          {programMode === "clear" && (
            <div className="screen-state">
              <Icon name="slash" size={30} />
              <strong>Screen cleared</strong>
            </div>
          )}
          {programMode === "black" && (
            <div className="screen-state">
              <Icon name="power" size={30} />
              <strong>Output blacked out</strong>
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
