import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { triggerHaptic, type HapticKind } from "@/lib/capacitor";
import { findLiveCueIndex, findLiveServiceItem, resolveSelectedCueId } from "@/lib/remote-view";
import {
  createHttpRemoteApiClient,
  executeRemoteCommand,
  preferRemoteSnapshot,
  RemoteApiError,
} from "@/lib/remote-api";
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
  return resolveSelectedCueId(
    snapshot.selected_item_cues,
    null,
    snapshot.live_cue,
    selectedItem?.content_id ?? null,
  );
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
  const [commandError, setCommandError] = useState<string | null>(null);
  const [pendingCommand, setPendingCommand] = useState<RemoteCommand["type"] | null>(null);
  const [toast, setToast] = useState("");
  const [drawerOpen, setDrawerOpenState] = useState(false);
  const [mobilePanel, setMobilePanelState] = useState<MobilePanel>("program");
  const commandInFlight = useRef(false);
  const commandAbort = useRef<AbortController | null>(null);
  const authenticationInvalid = useRef(false);
  const retryPoll = useRef<(() => void) | null>(null);

  useEffect(() => {
    let active = true;
    let timer = 0;
    let pollAbort: AbortController | null = null;
    let inFlight = false;

    const poll = async () => {
      if (inFlight) return;
      inFlight = true;
      pollAbort = new AbortController();
      try {
        const next = await remoteApiClient.fetchState(config, pollAbort.signal);
        if (active) {
          setServerState((current) => preferRemoteSnapshot(current, next));
          if (!authenticationInvalid.current) {
            setConnectionStatus("connected");
            setConnectionError(null);
          }
        }
      } catch (error) {
        if (active && !pollAbort.signal.aborted) {
          if (error instanceof RemoteApiError && error.status === 401) {
            authenticationInvalid.current = true;
          }
          setConnectionStatus(
            error instanceof RemoteApiError && error.status === 401 ? "error" : "reconnecting",
          );
          setConnectionError(errorMessage(error));
        }
      } finally {
        inFlight = false;
        if (active) timer = window.setTimeout(() => void poll(), 2000);
      }
    };

    retryPoll.current = () => {
      if (inFlight) return;
      window.clearTimeout(timer);
      void poll();
    };
    timer = window.setTimeout(() => void poll(), 2000);
    return () => {
      active = false;
      retryPoll.current = null;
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
    const selectedItem = serverState.service_order.find(
      (item) => item.id === serverState.selected_item_id,
    );
    const resolvedId = resolveSelectedCueId(
      serverState.selected_item_cues,
      selectedCueId,
      serverState.live_cue,
      selectedItem?.content_id ?? null,
    );
    if (resolvedId !== selectedCueId) setSelectedCueId(resolvedId);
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
  const selectedItemContentId = serverState.service_order.find(
    (item) => item.id === serverState.selected_item_id,
  )?.content_id;
  const liveCueIndex = findLiveCueIndex(
    serverState.selected_item_cues,
    serverState.live_cue,
    selectedItemContentId ?? null,
  );
  const nextCue = liveCueIndex >= 0 ? (cues[liveCueIndex + 1] ?? EMPTY_CUE) : EMPTY_CUE;
  const previousCue = liveCueIndex > 0 ? (cues[liveCueIndex - 1] ?? EMPTY_CUE) : EMPTY_CUE;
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
      setPendingCommand(command.type);
      setCommandError(null);
      void triggerHaptic(haptic);
      try {
        const result = await executeRemoteCommand(
          remoteApiClient,
          config,
          command,
          serverState,
          abort.signal,
        );
        setServerState((current) => preferRemoteSnapshot(current, result.state));
        if (result.conflict) {
          const message = result.message ?? "Shekinah changed. State refreshed; try again.";
          setCommandError(message);
          setToast(message);
        } else {
          if (!authenticationInvalid.current) setConnectionStatus("connected");
          setConnectionError(null);
          setCommandError(null);
          setToast(message);
        }
      } catch (error) {
        const message = errorMessage(error);
        setCommandError(message);
        if (error instanceof RemoteApiError && error.status === 401) {
          authenticationInvalid.current = true;
          setConnectionStatus("error");
        }
        setToast(message);
      } finally {
        commandInFlight.current = false;
        commandAbort.current = null;
        setPendingCommand(null);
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
    (id: string) => {
      void triggerHaptic("light");
      if (serverState.selected_item_cues.some((cue) => cue.id === id)) setSelectedCueId(id);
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

  const clearScreen = useCallback(() => {
    void dispatchCommand({ type: "clear_screen" }, "Screen cleared");
  }, [dispatchCommand]);
  const clearText = useCallback(() => {
    void dispatchCommand({ type: "clear_text_layer" }, "Text layer cleared");
  }, [dispatchCommand]);
  const blackout = useCallback(() => {
    void dispatchCommand({ type: "blackout" }, "Blackout command sent", "warning");
  }, [dispatchCommand]);
  const restoreOutput = useCallback(() => {
    const item = findLiveServiceItem(serverState.service_order, serverState.live_cue);
    if (!item || !serverState.live_cue) return;
    void dispatchCommand(
      { type: "take_live", service_order_item_id: item.id, cue_id: serverState.live_cue.cue_id },
      "Output restored",
    );
  }, [dispatchCommand, serverState.live_cue, serverState.service_order]);
  const setDrawerOpen = useCallback((open: boolean) => setDrawerOpenState(open), []);
  const retryConnection = useCallback(() => retryPoll.current?.(), []);
  const setMobilePanel = useCallback((panel: MobilePanel) => {
    setMobilePanelState(panel);
    setDrawerOpenState(false);
  }, []);

  return {
    state,
    serverState,
    connectionStatus,
    connectionError,
    commandError,
    pendingCommand,
    serviceItems,
    cues,
    selectedServiceItem,
    liveCue,
    nextCue,
    previousCue,
    selectedCueData,
    selectedCueId,
    selectItem,
    selectCue,
    navigateCue,
    takeLive,
    clearScreen,
    clearText,
    blackout,
    restoreOutput,
    clearCommandError: () => setCommandError(null),
    retryConnection,
    setDrawerOpen,
    setMobilePanel,
  };
}
