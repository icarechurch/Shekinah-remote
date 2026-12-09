import type { RemoteCue } from "@/types/remote";

interface CueGridProps {
  title: string;
  cues: readonly RemoteCue[];
  selectedCueId: string | null;
  liveCueId: string | null;
  programMode: "cue" | "clear" | "black";
  disabled: boolean;
  onSelect: (id: string) => void;
}

export function CueGrid({
  title,
  cues,
  selectedCueId,
  liveCueId,
  programMode,
  disabled,
  onSelect,
}: CueGridProps) {
  const selectedIndex = cues.findIndex((cue) => cue.id === selectedCueId);

  return (
    <div className="cue-section">
      <div className="section-heading">
        <div>
          <p className="eyebrow">CUES</p>
          <h2>{title}</h2>
        </div>
        <span>
          {selectedIndex >= 0 ? selectedIndex + 1 : 0} OF {cues.length}
        </span>
      </div>

      <div className="cue-grid">
        {cues.map((cue) => {
          const isSelected = cue.id === selectedCueId;
          const isLive = cue.id === liveCueId && programMode === "cue";
          return (
            <button
              key={cue.id}
              className={`${isSelected ? "selected" : ""} ${isLive ? "live" : ""}`}
              disabled={disabled}
              onClick={() => onSelect(cue.id)}
            >
              <span>
                {cue.number}. {cue.label}
              </span>
              <small>{cue.summary}</small>
              {isLive && <b>LIVE</b>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
