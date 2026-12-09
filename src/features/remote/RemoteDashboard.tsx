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
    connectionStatus,
    pendingCommand,
    serviceItems,
    cues,
    selectedServiceItem,
    liveCue,
    nextCue,
    previousCue,
    selectedCueData,
    selectItem,
    selectCue,
    navigateCue,
    takeLive,
    setOutputMode,
    clearText,
    setDrawerOpen,
    setMobilePanel,
  } = useRemoteController(config, initialState);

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

  const activeTitle = selectedServiceItem?.title ?? "Goodness of God";

  return (
    <main className="dashboard">
      <RemoteHeader
        revision={state.revision}
        locked={state.locked}
        connectionStatus={connectionStatus}
        onOpenOutput={() => setDrawerOpen(true)}
      />

      <div className={`workspace show-${state.mobilePanel}`}>
        <ServiceOrderPanel
          items={serviceItems}
          selectedId={state.selectedItem}
          liveId={state.liveItem}
          cueCount={cues.length}
          commandsPending={pendingCommand !== null}
          onSelect={selectItem}
        />

        <div className="center-column">
          <ProgramMonitor
            liveCue={liveCue}
            nextCueLabel={nextCue.label}
            itemTitle={activeTitle}
            mode={state.mode}
          />

          <CueGrid
            title={activeTitle}
            cues={cues}
            selectedIndex={state.selectedCue}
            liveIndex={state.liveCue}
            mode={state.mode}
            onSelect={selectCue}
          />

          <TransportBar
            previousLabel={previousCue.label}
            selectedLabel={selectedCueData.label}
            nextLabel={nextCue.label}
            canPrevious={state.liveCue > 0}
            canNext={state.liveCue < cues.length - 1}
            commandsPending={pendingCommand !== null}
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
