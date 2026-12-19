import { useEffect, useState } from "react";
import { createHttpRemoteApiClient } from "@/lib/remote-api";
import { matchesProgramPreviewRevision } from "@/lib/remote-view";
import type { PairingConfig, RemoteProgramPreview } from "@/types/remote";

const remoteApiClient = createHttpRemoteApiClient();

export interface ProgramPreviewFrame {
  src: string;
  revision: number;
}

interface StoredProgramPreviewFrame extends ProgramPreviewFrame {
  pairingConfig: PairingConfig;
}

interface FetchedProgramPreview {
  preview: RemoteProgramPreview;
  pairingConfig: PairingConfig;
}

export function useProgramPreview(
  config: PairingConfig,
  statePreviewRevision: number,
): ProgramPreviewFrame | null {
  const [latestFrame, setLatestFrame] = useState<FetchedProgramPreview | null>(null);
  const [frameView, setFrameView] = useState<StoredProgramPreviewFrame | null>(null);

  useEffect(() => {
    if (!latestFrame || latestFrame.pairingConfig !== config) {
      setFrameView(null);
      return;
    }

    const src = URL.createObjectURL(latestFrame.preview.image);
    setFrameView({ src, revision: latestFrame.preview.revision, pairingConfig: config });
    return () => URL.revokeObjectURL(src);
  }, [config, latestFrame]);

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
          setLatestFrame({ preview: next, pairingConfig: config });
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

  if (
    frameView?.pairingConfig !== config ||
    !matchesProgramPreviewRevision(frameView?.revision ?? null, statePreviewRevision)
  ) {
    return null;
  }
  return { src: frameView.src, revision: frameView.revision };
}
