import { BrandLogo } from "@/components/ui/BrandLogo";
import { Icon } from "@/components/ui/Icon";
import { MOCK_PROJECT_TITLE } from "@/data/mock-service";

interface RemoteHeaderProps {
  revision: number;
  locked: boolean;
  connectionStatus: "connected" | "reconnecting" | "error";
  onOpenOutput: () => void;
}

export function RemoteHeader({
  revision,
  locked,
  connectionStatus,
  onOpenOutput,
}: RemoteHeaderProps) {
  const statusLabel =
    connectionStatus === "error" ? "CONNECTION ERROR" : connectionStatus.toUpperCase();

  return (
    <header className="mobile-status">
      <div className="mobile-brand">
        <BrandLogo compact />
      </div>
      <div className="mobile-project">
        <span>
          <i /> {statusLabel} <b>·</b> REV {revision}
        </span>
        <strong>{MOCK_PROJECT_TITLE}</strong>
      </div>
      <button
        onClick={onOpenOutput}
        className={locked ? "locked" : ""}
        aria-label="Open output controls"
      >
        <Icon name={locked ? "lock" : "shield"} />
        <small>{locked ? "LOCKED" : "SAFE"}</small>
      </button>
    </header>
  );
}
