import type { Cue, OutputMode } from '@/types/remote'

interface CueGridProps {
  title: string
  cues: readonly Cue[]
  selectedIndex: number
  liveIndex: number
  mode: OutputMode
  onSelect: (index: number) => void
}

export function CueGrid({
  title,
  cues,
  selectedIndex,
  liveIndex,
  mode,
  onSelect,
}: CueGridProps) {
  return (
    <div className="cue-section">
      <div className="section-heading">
        <div>
          <p className="eyebrow">CUES</p>
          <h2>{title}</h2>
        </div>
        <span>
          {selectedIndex + 1} OF {cues.length}
        </span>
      </div>

      <div className="cue-grid">
        {cues.map((cue, index) => {
          const isSelected = index === selectedIndex
          const isLive = index === liveIndex && mode === 'Cue'
          return (
            <button
              key={cue.id}
              className={`${isSelected ? 'selected' : ''} ${isLive ? 'live' : ''}`}
              onClick={() => onSelect(index)}
            >
              <span>{cue.label}</span>
              <small>
                {cue.lines[0]}
                <br />
                {cue.lines[1]}
              </small>
              {isLive && <b>LIVE</b>}
            </button>
          )
        })}
      </div>
    </div>
  )
}
