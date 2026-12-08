import { Icon } from '@/components/ui/Icon'

interface TransportBarProps {
  previousLabel: string
  selectedLabel: string
  nextLabel: string
  canPrevious: boolean
  canNext: boolean
  onPrevious: () => void
  onTakeLive: () => void
  onNext: () => void
}

export function TransportBar({
  previousLabel,
  selectedLabel,
  nextLabel,
  canPrevious,
  canNext,
  onPrevious,
  onTakeLive,
  onNext,
}: TransportBarProps) {
  return (
    <div className="navigation">
      <button onClick={onPrevious} disabled={!canPrevious}>
        <Icon name="arrow-left" />
        <span>
          <small>PREVIOUS</small>
          {previousLabel}
        </span>
      </button>

      <button className="take-live" onClick={onTakeLive}>
        <Icon name="bolt" />
        <span>
          <small>TAKE LIVE</small>
          {selectedLabel}
        </span>
      </button>

      <button onClick={onNext} disabled={!canNext}>
        <span>
          <small>NEXT</small>
          {nextLabel}
        </span>
        <Icon name="arrow-right" />
      </button>
    </div>
  )
}
