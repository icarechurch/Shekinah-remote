import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { triggerHaptic, type HapticKind } from "@/lib/capacitor";
import { createHttpRemoteApiClient, preferRemoteSnapshot, RemoteApiError } from "@/lib/remote-api";
import type {
  Cue,
  MobilePanel,
  OutputMode,
  PairingConfig,
  RemoteApiState,
  RemoteCommand,
  RemoteCue,
  RemoteLiveCue,
  RemoteSessionState,
  ServiceItem,
} from "@/types/remote";

const remoteApiClient = createHttpRemoteApiClient();
const EMPTY_CUE: Cue = { id: "", label: "No cue", lines: ["", ""] };

function modeFromSnapshot(snapshot: RemoteApiState): OutputMode {
  if (snapshot.program_mode === "black") return "Black";
  if (snapshot.program_mode === "clear") return "Clear";
  return "Cue";
}

function cueFromApi(cue: RemoteCue | RemoteLiveCue | null): Cue {
  if (!cue) return EMPTY_CUE;
  const [firstLine = "", ...remainingLines] = cue.summary.split(/\r?\n/);
  return {
    id: "id" in cue ? cue.id : cue.cue_id,
    label: cue.label,
    lines: [firstLine, remainingLines.join(" ")],
  };
}

function serviceItemFromApi(item: RemoteApiState["service_order"][number]): ServiceItem {
  return {
    id: item.id,
    title: item.title,
    kind: item.content_kind.toUpperCase() as ServiceItem["kind"],
    slides: item.slide_count,
  };
}

function initialCueId(snapshot: RemoteApiState): string {
  const selectedItem = snapshot.service_order.find((item) => item.id === snapshot.selected_item_id);
  const liveCueId =
    selectedItem && snapshot.live_cue?.content_id === selectedItem.content_id
      ? snapshot.live_cue.cue_id
      : undefined;
  return liveCueId ?? snapshot.selected_item_cues[0]?.id ?? "";
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Could not reach the Shekinah server";
}

export function useRemoteController(config: PairingConfig, initialState: RemoteApiState) {
  const [serverState, setServerState] = useState(initialState);
  const [selectedCueId, setSelectedCueId] = useState(() => initialCueId(initialState));
  const [connectionStatus, setConnectionStatus] = useState<"connected" | "reconnecting" | "error">(
    "connected",
  );
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [toast, setToast] = useState("");
  const [drawerOpen, setDrawerOpenState] = useState(false);
  const [mobilePanel, setMobilePanelState] = useState<MobilePanel>("program");
  const commandInFlight = useRef(false);
  const commandAbort = useRef<AbortController | null>(null);

  useEffect(() => {
    let active = true;
    let timer = 0;
    let pollAbort: AbortController | null = null;

    const poll = async () => {
      pollAbort = new AbortController();
      try {
        const next = await remoteApiClient.fetchState(config, pollAbort.signal);
        if (active) {
          setServerState((current) => preferRemoteSnapshot(current, next));
          setConnectionStatus("connected");
          setConnectionError(null);
        }
      } catch (error) {
        if (active && !pollAbort.signal.aborted) {
          setConnectionStatus(
            error instanceof RemoteApiError && error.status === 401 ? "error" : "reconnecting",
          );
          setConnectionError(errorMessage(error));
        }
      } finally {
        if (active) timer = window.setTimeout(() => void poll(), 2000);
      }
    };

    timer = window.setTimeout(() => void poll(), 2000);
    return () => {
      active = false;
      window.clearTimeout(timer);
      pollAbort?.abort();
    };
  }, [config]);

  useEffect(() => () => commandAbort.current?.abort(), []);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(""), 2800);
    return () => window.clearTimeout(id);
  }, [toast]);

  useEffect(() => {
    if (serverState.selected_item_cues.some((cue) => cue.id === selectedCueId)) return;
    setSelectedCueId(initialCueId(serverState));
  }, [selectedCueId, serverState]);

  const serviceItems = useMemo(
    () => serverState.service_order.map(serviceItemFromApi),
    [serverState],
  );
  const selectedServiceItem = serviceItems.find((item) => item.id === serverState.selected_item_id);
  const cues = useMemo(() => serverState.selected_item_cues.map(cueFromApi), [serverState]);
  const selectedCueIndex = Math.max(
    0,
    cues.findIndex((cue) => cue.id === selectedCueId),
  );
  const selectedCueData = cues.find((cue) => cue.id === selectedCueId) ?? EMPTY_CUE;
  const liveCue = cueFromApi(serverState.live_cue);
  const liveCueIndex = serverState.selected_item_cues.findIndex(
    (cue) => cue.id === serverState.live_cue?.cue_id,
  );
  const navigationIndex = liveCueIndex >= 0 ? liveCueIndex : selectedCueIndex;
  const nextCue = cues[Math.min(navigationIndex + 1, cues.length - 1)] ?? EMPTY_CUE;
  const previousCue = cues[Math.max(navigationIndex - 1, 0)] ?? EMPTY_CUE;
  const liveItem = serverState.service_order.find((item) => item.is_live)?.id ?? "";
  const mode = modeFromSnapshot(serverState);

  const state: RemoteSessionState = {
    selectedItem: serverState.selected_item_id ?? "",
    liveItem,
    selectedCue: selectedCueIndex,
    liveCue: Math.max(0, liveCueIndex),
    mode,
    locked: serverState.output_safety_locked,
    revision: serverState.revision,
    toast,
    drawerOpen,
    mobilePanel,
  };

  const dispatchCommand = useCallback(
    async (command: RemoteCommand, message: string, haptic: HapticKind = "light") => {
      if (commandInFlight.current) return;
      commandInFlight.current = true;
      const abort = new AbortController();
      commandAbort.current = abort;
      void triggerHaptic(haptic);
      try {
        const next = await remoteApiClient.sendCommand(
          config,
          command,
          serverState.revision,
          abort.signal,
        );
        setServerState((current) => preferRemoteSnapshot(current, next));
        setConnectionStatus("connected");
        setConnectionError(null);
        setToast(message);
      } catch (error) {
        if (error instanceof RemoteApiError && error.status === 409) {
          try {
            const refreshed = await remoteApiClient.fetchState(config);
            setServerState((current) => preferRemoteSnapshot(current, refreshed));
          } catch {
            // Retain the last known snapshot; polling will retry.
          }
          setToast("Shekinah changed. State refreshed; try the command again.");
        } else {
          const message = errorMessage(error);
          setConnectionError(message);
          if (error instanceof RemoteApiError && error.status === 401) {
            setConnectionStatus("error");
          }
          setToast(message);
        }
      } finally {
        commandInFlight.current = false;
        commandAbort.current = null;
      }
    },
    [config, serverState.revision],
  );

  const selectItem = useCallback(
    (id: string) => {
      void dispatchCommand(
        { type: "select_service_item", service_order_item_id: id },
        "Service item selected",
      );
    },
    [dispatchCommand],
  );

  const selectCue = useCallback(
    (index: number) => {
      void triggerHaptic("light");
      const cue = serverState.selected_item_cues[index];
      if (cue) setSelectedCueId(cue.id);
    },
    [serverState.selected_item_cues],
  );

  const navigateCue = useCallback(
    (direction: -1 | 1) => {
      void dispatchCommand(
        { type: direction > 0 ? "next" : "previous" },
        `${direction > 0 ? "Next" : "Previous"} cue taken live`,
      );
    },
    [dispatchCommand],
  );

  const takeLive = useCallback(() => {
    if (!selectedServiceItem || !selectedCueData.id) return;
    void dispatchCommand(
      {
        type: "take_live",
        service_order_item_id: selectedServiceItem.id,
        cue_id: selectedCueData.id,
      },
      `${selectedCueData.label} taken live`,
      "medium",
    );
  }, [dispatchCommand, selectedCueData, selectedServiceItem]);

  const setOutputMode = useCallback(
    (nextMode: OutputMode, closeDrawer = false) => {
      if (closeDrawer) setDrawerOpenState(false);
      if (nextMode === "Clear") {
        void dispatchCommand({ type: "clear_screen" }, "Screen cleared");
      } else if (nextMode === "Black") {
        void dispatchCommand({ type: "blackout" }, "Blackout command sent", "warning");
      } else if (serverState.live_cue) {
        const item = serverState.service_order.find(
          (serviceItem) => serviceItem.content_id === serverState.live_cue?.content_id,
        );
        if (item) {
          void dispatchCommand(
            {
              type: "take_live",
              service_order_item_id: item.id,
              cue_id: serverState.live_cue.cue_id,
            },
            "Output restored",
          );
        }
      }
    },
    [dispatchCommand, serverState],
  );

  const clearText = useCallback(() => {
    void dispatchCommand({ type: "clear_text_layer" }, "Text layer cleared");
  }, [dispatchCommand]);
  const setDrawerOpen = useCallback((open: boolean) => setDrawerOpenState(open), []);
  const setMobilePanel = useCallback((panel: MobilePanel) => {
    setMobilePanelState(panel);
    setDrawerOpenState(false);
  }, []);

  return {
    state,
    serverState,
    connectionStatus,
    connectionError,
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
  };
}
