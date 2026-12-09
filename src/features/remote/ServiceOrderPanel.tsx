import { Icon } from "@/components/ui/Icon";
import { MOCK_SERVICE_NAME } from "@/data/mock-service";
import type { ServiceItem } from "@/types/remote";

interface ServiceOrderPanelProps {
  items: readonly ServiceItem[];
  selectedId: string;
  liveId: string;
  cueCount: number;
  commandsPending: boolean;
  onSelect: (id: string) => void;
}

export function ServiceOrderPanel({
  items,
  selectedId,
  liveId,
  cueCount,
  commandsPending,
  onSelect,
}: ServiceOrderPanelProps) {
  const activeTitle = items.find((item) => item.id === selectedId)?.title;

  return (
    <aside className="service-panel panel">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">SERVICE ORDER</p>
          <h2>{MOCK_SERVICE_NAME}</h2>
        </div>
        <span className="count">{items.length}</span>
      </div>

      <div className="service-list">
        {items.map((item, index) => {
          const isLive = item.id === liveId;
          const isSelected = item.id === selectedId;
          return (
            <button
              key={item.id}
              className={`service-item ${isSelected ? "selected" : ""} ${isLive ? "live" : ""}`}
              disabled={commandsPending}
              onClick={() => onSelect(item.id)}
            >
              <span className="item-number">{String(index + 1).padStart(2, "0")}</span>
              <span className="item-copy">
                <span className="item-title">{item.title}</span>
                <span className="item-meta">
                  {item.kind} <i /> {item.slides} SLIDES
                </span>
              </span>
              {isLive ? (
                <span className="live-tag">
                  <span /> LIVE
                </span>
              ) : isSelected ? (
                <Icon name="chevron" />
              ) : null}
            </button>
          );
        })}
      </div>

      <div className="active-context">
        <span>
          <Icon name="layers" size={16} /> ACTIVE ITEM
        </span>
        <strong>{activeTitle}</strong>
        <small>{cueCount} cues available</small>
      </div>
    </aside>
  );
}
