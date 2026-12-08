import { Icon } from '@/components/ui/Icon'
import type { Cue, OutputMode } from '@/types/remote'

interface ProgramMonitorProps {
  liveCue: Cue
  nextCueLabel: string
  itemTitle: string
  mode: OutputMode
}

export function ProgramMonitor({
  liveCue,
  nextCueLabel,
  itemTitle,
  mode,
}: ProgramMonitorProps) {
  return (
    <>
      <section className={`program-card mode-${mode.toLowerCase()}`}>
        <div className="program-top">
          <span className="program-label">
            <i /> PROGRAM — {mode.toUpperCase()}
          </span>
          <span className="output-label">
            <Icon name="monitor" size={15} /> MAIN OUTPUT
          </span>
        </div>
        <div className="program-screen">
          {mode === 'Cue' && (
            <>
              <p>{liveCue.lines[0]}</p>
              <p>{liveCue.lines[1]}</p>
              <span>
                {itemTitle} · {liveCue.label}
              </span>
            </>
          )}
          {mode === 'Clear' && (
            <div className="screen-state">
              <Icon name="slash" size={30} />
              <strong>Screen cleared</strong>
            </div>
          )}
          {mode === 'Black' && (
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
          <strong>{mode === 'Cue' ? liveCue.label : mode}</strong>
        </div>
        <div>
          <p className="eyebrow">UP NEXT</p>
          <strong>{nextCueLabel}</strong>
        </div>
      </div>
    </>
  )
}
