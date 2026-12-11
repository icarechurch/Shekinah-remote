export interface LocalNetworkPermissionResult {
  granted: boolean;
}

export async function requireLocalNetworkPermission(
  isNativeAndroid: boolean,
  requestPermission: () => Promise<LocalNetworkPermissionResult>,
): Promise<void> {
  if (!isNativeAndroid) return;

  const { granted } = await requestPermission();
  if (!granted) {
    throw new Error(
      "Allow Shekinah Remote to access nearby devices in Android Settings, then try pairing again.",
    );
  }
}
