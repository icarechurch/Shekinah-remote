import { useEffect, useRef } from "react";
import { Toast } from "@/components/ui/Toast";
import { registerHardwareBackHandler } from "@/lib/capacitor";
import { findLiveServiceItem } from "@/lib/remote-view";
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
    connectionError,
    commandError,
    pendingCommand,
    nextCue,
    previousCue,
    selectedCueId,
    selectItem,
    selectCue,
    navigateCue,
    takeLive,
    clearScreen,
    clearText,
    blackout,
    restoreOutput,
    clearCommandError,
    retryConnection,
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
  const commandsPending =
    pendingCommand !== null || !serverState.project_open || connectionStatus !== "connected";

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
    <main
      className={`dashboard ${connectionStatus !== "connected" || commandError ? "has-alert" : ""}`}
    >
      <RemoteHeader
        revision={serverState.revision}
        locked={serverState.output_safety_locked}
        connectionStatus={connectionStatus}
        projectTitle={serverState.project_title}
        projectOpen={serverState.project_open}
        onOpenOutput={() => setDrawerOpen(true)}
      />

      {(connectionStatus !== "connected" || commandError) && (
        <section className="connection-alert" role="alert">
          <div>
            <strong>
              {connectionStatus === "error"
                ? "Authentication expired"
                : connectionStatus === "reconnecting"
                  ? "Connection interrupted"
                  : "Command needs attention"}
            </strong>
            <p>
              {connectionStatus !== "connected" ? (connectionError ?? commandError) : commandError}
            </p>
          </div>
          <div className="connection-alert-actions">
            {connectionStatus === "error" ? (
              <button className="reconnect" onClick={onDisconnect}>
                Pair again
              </button>
            ) : connectionStatus === "reconnecting" ? (
              <button className="reconnect" onClick={retryConnection}>
                Retry connection
              </button>
            ) : (
              <button onClick={clearCommandError}>Dismiss</button>
            )}
          </div>
        </section>
      )}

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
            liveCue={serverState.live_cue}
            liveItemTitle={liveServiceItem?.title ?? null}
            nextCueLabel={nextCue?.label ?? "Next cue"}
            programMode={serverState.program_mode}
            showBackground={serverState.show_background}
            showText={serverState.show_text}
          />

          <CueGrid
            title={activeTitle}
            cues={serverState.selected_item_cues}
            selectedCueId={selectedCueId || null}
            liveCueId={serverState.live_cue?.cue_id ?? null}
            programMode={serverState.program_mode}
            disabled={commandsPending}
            onSelect={selectCue}
          />

          <TransportBar
            previousLabel={previousCue?.label ?? "Previous cue"}
            selectedLabel={selectedCue?.label ?? "No cue selected"}
            nextLabel={nextCue?.label ?? "Next cue"}
            canPrevious={serverState.project_open}
            canTakeLive={Boolean(serverState.project_open && selectedServiceItem && selectedCue)}
            canNext={serverState.project_open}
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
        programMode={serverState.program_mode}
        locked={serverState.output_safety_locked}
        projectOpen={serverState.project_open}
        showText={serverState.show_text}
        canRestore={Boolean(findLiveServiceItem(serverState.service_order, serverState.live_cue))}
        pending={commandsPending}
        onClearScreen={clearScreen}
        onClearText={clearText}
        onBlackout={blackout}
        onRestore={restoreOutput}
        onDisconnect={onDisconnect}
        onClose={() => setDrawerOpen(false)}
      />

      <Toast message={state.toast} revision={serverState.revision} />
    </main>
  );
}
