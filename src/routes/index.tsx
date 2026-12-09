import { useEffect } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { PairingView } from "@/features/pairing/PairingView";
import { usePairingSession } from "@/features/pairing/session-context";

export const Route = createFileRoute("/")({
  component: PairingRoute,
});

function PairingRoute() {
  const navigate = useNavigate();
  const { connected, connect } = usePairingSession();

  useEffect(() => {
    if (connected) {
      void navigate({ to: "/remote", replace: true });
    }
  }, [connected, navigate]);

  return (
    <PairingView
      onConnect={async (nextConfig) => {
        await connect(nextConfig);
      }}
    />
  );
}
