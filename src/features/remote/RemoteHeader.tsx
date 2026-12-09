import { BrandLogo } from "@/components/ui/BrandLogo";
import { Icon } from "@/components/ui/Icon";

interface RemoteHeaderProps {
  revision: number;
  locked: boolean;
  connectionStatus: "connected" | "reconnecting" | "error";
  projectTitle: string;
  projectOpen: boolean;
  onOpenOutput: () => void;
}

export function RemoteHeader({
  revision,
  locked,
  connectionStatus,
  projectTitle,
  projectOpen,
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
        <span className={`connection-status status-${connectionStatus}`}>
          <i /> {statusLabel} <b>·</b> REV {revision}
        </span>
        <strong>{projectOpen ? projectTitle : "No project open"}</strong>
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
