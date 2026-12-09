import { useEffect, useRef } from "react";
import { Toast } from "@/components/ui/Toast";
import { registerHardwareBackHandler } from "@/lib/capacitor";
import { CueGrid } from "./CueGrid";
import { MobileBottomNav } from "./MobileBottomNav";
import { OutputDrawer } from "./OutputControls";
import { ProgramMonitor } from "./ProgramMonitor";
import { RemoteHeader } from "./RemoteHeader";
import { ServiceOrderPanel } from "./ServiceOrderPanel";
import { TransportBar } from "./TransportBar";
import { useRemoteController } from "./use-remote-controller";
import type { PairingConfig, RemoteApiState } from "@/types/remote";

interface RemoteDashboardProps {
  config: PairingConfig;
  initialState: RemoteApiState;
  onDisconnect: () => void;
}

export function RemoteDashboard({ config, initialState, onDisconnect }: RemoteDashboardProps) {
  const {
    state,
    serverState,
    connectionStatus,
    pendingCommand,
    liveCue,
    nextCue,
    previousCue,
    selectedCueId,
    selectItem,
    selectCue,
    navigateCue,
    takeLive,
    setOutputMode,
    clearText,
    setDrawerOpen,
    setMobilePanel,
  } = useRemoteController(config, initialState);

  const selectedServiceItem = serverState.service_order.find(
    (item) => item.id === serverState.selected_item_id,
  );
  const liveServiceItem = serverState.service_order.find((item) => item.is_live);
  const selectedCue = serverState.selected_item_cues.find((cue) => cue.id === selectedCueId);
  const activeTitle =
    selectedServiceItem?.title ??
    (serverState.project_open ? "No item selected" : "No project open");
  const commandsPending = pendingCommand !== null || !serverState.project_open;

  const backHandlerRef = useRef<() => boolean>(() => false);
  backHandlerRef.current = () => {
    if (state.drawerOpen) {
      setDrawerOpen(false);
      return true;
    }
    if (state.mobilePanel === "order") {
      setMobilePanel("program");
      return true;
    }
    return false;
  };

  useEffect(() => {
    let cleanup = () => {};
    void registerHardwareBackHandler(() => backHandlerRef.current()).then((dispose) => {
      cleanup = dispose;
    });

    return () => {
      cleanup();
    };
  }, []);

  return (
    <main className="dashboard">
      <RemoteHeader
        revision={state.revision}
        locked={state.locked}
        connectionStatus={connectionStatus}
        projectTitle={serverState.project_title}
        projectOpen={serverState.project_open}
        onOpenOutput={() => setDrawerOpen(true)}
      />

      <div className={`workspace show-${state.mobilePanel}`}>
        <ServiceOrderPanel
          items={serverState.service_order}
          projectTitle={serverState.project_title}
          projectOpen={serverState.project_open}
          selectedId={serverState.selected_item_id}
          cueCount={serverState.selected_item_cues.length}
          commandsPending={commandsPending}
          onSelect={selectItem}
        />

        <div className="center-column">
          <ProgramMonitor
            liveCue={liveCue}
            nextCueLabel={nextCue.label}
            itemTitle={liveServiceItem?.title ?? activeTitle}
            mode={state.mode}
          />

          <CueGrid
            title={activeTitle}
            cues={serverState.selected_item_cues}
            selectedCueId={selectedCueId || null}
            liveCueId={serverState.live_cue?.cue_id ?? null}
            programMode={serverState.program_mode}
            disabled={!serverState.project_open || pendingCommand !== null}
            onSelect={selectCue}
          />

          <TransportBar
            previousLabel={previousCue.label}
            selectedLabel={selectedCue?.label ?? "No cue selected"}
            nextLabel={nextCue.label}
            canPrevious={state.liveCue > 0}
            canTakeLive={Boolean(serverState.project_open && selectedServiceItem && selectedCue)}
            canNext={state.liveCue < serverState.selected_item_cues.length - 1}
            commandsPending={commandsPending}
            onPrevious={() => navigateCue(-1)}
            onTakeLive={takeLive}
            onNext={() => navigateCue(1)}
          />
        </div>
      </div>

      <MobileBottomNav
        activePanel={state.mobilePanel}
        drawerOpen={state.drawerOpen}
        onSelectPanel={setMobilePanel}
        onOpenOutput={() => setDrawerOpen(true)}
      />

      <OutputDrawer
        open={state.drawerOpen}
        mode={state.mode}
        locked={state.locked}
        projectOpen={serverState.project_open}
        pending={pendingCommand !== null}
        onModeChange={(mode) => setOutputMode(mode, true)}
        onClearText={clearText}
        onDisconnect={onDisconnect}
        onClose={() => setDrawerOpen(false)}
      />

      <Toast message={state.toast} revision={state.revision} />
    </main>
  );
}
