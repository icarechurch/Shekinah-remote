import { useEffect, useState } from "react";
import { createHttpRemoteApiClient } from "@/lib/remote-api";
import { matchesProgramPreviewRevision } from "@/lib/remote-view";
import type { PairingConfig, RemoteProgramPreview } from "@/types/remote";

const remoteApiClient = createHttpRemoteApiClient();

export interface ProgramPreviewFrame {
  src: string;
  revision: number;
}

export function useProgramPreview(
  config: PairingConfig,
  statePreviewRevision: number,
): ProgramPreviewFrame | null {
  const [latestFrame, setLatestFrame] = useState<RemoteProgramPreview | null>(null);
  const [frameView, setFrameView] = useState<ProgramPreviewFrame | null>(null);

  useEffect(() => {
    if (!latestFrame) {
      setFrameView(null);
      return;
    }

    const src = URL.createObjectURL(latestFrame.image);
    setFrameView({ src, revision: latestFrame.revision });
    return () => URL.revokeObjectURL(src);
  }, [latestFrame]);

  useEffect(() => {
    let active = true;
    let timer = 0;
    let inFlight = false;
    let requestAbort: AbortController | null = null;

    const poll = async () => {
      if (inFlight) return;
      inFlight = true;
      requestAbort = new AbortController();
      try {
        const next = await remoteApiClient.fetchProgramPreview(config, requestAbort.signal);
        if (active && matchesProgramPreviewRevision(next.revision, statePreviewRevision)) {
          setLatestFrame(next);
        }
      } catch {
        // The state poll owns connection errors; the preview can retry independently.
      } finally {
        inFlight = false;
        if (active) timer = window.setTimeout(() => void poll(), 1000);
      }
    };

    void poll();
    return () => {
      active = false;
      window.clearTimeout(timer);
      requestAbort?.abort();
    };
  }, [config, statePreviewRevision]);

  return matchesProgramPreviewRevision(frameView?.revision ?? null, statePreviewRevision)
    ? frameView
    : null;
}
