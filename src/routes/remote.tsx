import { useEffect } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { usePairingSession } from "@/features/pairing/session-context";
import { RemoteDashboard } from "@/features/remote/RemoteDashboard";

export const Route = createFileRoute("/remote")({
  component: RemoteRoute,
});

function RemoteRoute() {
  const navigate = useNavigate();
  const { connected, session, disconnect } = usePairingSession();

  useEffect(() => {
    if (!connected) {
      void navigate({ to: "/", replace: true });
    }
  }, [connected, navigate]);

  if (!connected || !session) {
    return null;
  }

  return (
    <RemoteDashboard
      config={session.config}
      initialState={session.initialState}
      onDisconnect={() => {
        disconnect();
        void navigate({ to: "/", replace: true });
      }}
    />
  );
}
