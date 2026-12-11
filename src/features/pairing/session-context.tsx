import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { ensureAndroidLocalNetworkAccess, triggerHaptic } from "@/lib/capacitor";
import {
  createHttpRemoteApiClient,
  verifyRemoteConnection,
  type VerifiedRemoteSession,
} from "@/lib/remote-api";
import type { PairingConfig, RemoteApiState } from "@/types/remote";

interface PairingSessionContextValue {
  connected: boolean;
  session: VerifiedRemoteSession | null;
  connect: (config: PairingConfig) => Promise<RemoteApiState>;
  disconnect: () => void;
}

const PairingSessionContext = createContext<PairingSessionContextValue | null>(null);
const remoteApiClient = createHttpRemoteApiClient();

export function PairingSessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<VerifiedRemoteSession | null>(null);
  const connected = session !== null;

  const connect = useCallback(async (config: PairingConfig) => {
    await ensureAndroidLocalNetworkAccess();
    const verified = await verifyRemoteConnection(remoteApiClient, config);
    setSession(verified);
    void triggerHaptic("medium");
    return verified.initialState;
  }, []);

  const disconnect = useCallback(() => {
    setSession(null);
    void triggerHaptic("light");
  }, []);

  return (
    <PairingSessionContext.Provider value={{ connected, session, connect, disconnect }}>
      {children}
    </PairingSessionContext.Provider>
  );
}

export function usePairingSession(): PairingSessionContextValue {
  const context = useContext(PairingSessionContext);
  if (!context) {
    throw new Error("usePairingSession must be used within a PairingSessionProvider");
  }
  return context;
}
