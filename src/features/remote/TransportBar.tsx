import { Icon } from "@/components/ui/Icon";

interface TransportBarProps {
  previousLabel: string;
  selectedLabel: string;
  nextLabel: string;
  canPrevious: boolean;
  canTakeLive: boolean;
  canNext: boolean;
  commandsPending: boolean;
  onPrevious: () => void;
  onTakeLive: () => void;
  onNext: () => void;
}

export function TransportBar({
  previousLabel,
  selectedLabel,
  nextLabel,
  canPrevious,
  canTakeLive,
  canNext,
  commandsPending,
  onPrevious,
  onTakeLive,
  onNext,
}: TransportBarProps) {
  return (
    <div className="navigation">
      <button onClick={onPrevious} disabled={!canPrevious || commandsPending}>
        <Icon name="arrow-left" />
        <span>
          <small>PREVIOUS</small>
          {previousLabel}
        </span>
      </button>

      <button className="take-live" onClick={onTakeLive} disabled={!canTakeLive || commandsPending}>
        <Icon name="bolt" />
        <span>
          <small>TAKE LIVE</small>
          {selectedLabel}
        </span>
      </button>

      <button onClick={onNext} disabled={!canNext || commandsPending}>
        <span>
          <small>NEXT</small>
          {nextLabel}
        </span>
        <Icon name="arrow-right" />
      </button>
    </div>
  );
}
