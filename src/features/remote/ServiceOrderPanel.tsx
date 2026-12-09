import { Icon } from "@/components/ui/Icon";
import type { RemoteServiceOrderItem } from "@/types/remote";

interface ServiceOrderPanelProps {
  items: readonly RemoteServiceOrderItem[];
  projectTitle: string;
  projectOpen: boolean;
  selectedId: string | null;
  cueCount: number;
  commandsPending: boolean;
  onSelect: (id: string) => void;
}

export function ServiceOrderPanel({
  items,
  projectTitle,
  projectOpen,
  selectedId,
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
          <h2>{projectOpen ? projectTitle : "No project open"}</h2>
        </div>
        <span className="count">{items.length}</span>
      </div>

      <div className="service-list">
        {items.map((item, index) => {
          const isLive = item.is_live;
          const isSelected = item.id === selectedId;
          return (
            <button
              key={item.id}
              className={`service-item ${isSelected ? "selected" : ""} ${isLive ? "live" : ""}`}
              disabled={!projectOpen || commandsPending}
              onClick={() => onSelect(item.id)}
            >
              <span className="item-number">{String(index + 1).padStart(2, "0")}</span>
              <span className="item-copy">
                <span className="item-title">{item.title}</span>
                <span className="item-meta">
                  {item.content_kind.toUpperCase()} <i /> {item.slide_count} SLIDES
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
        <strong>{activeTitle ?? (projectOpen ? "No item selected" : "No project open")}</strong>
        <small>{cueCount} cues available</small>
      </div>
    </aside>
  );
}
