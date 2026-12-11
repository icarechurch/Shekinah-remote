import { App } from '@capacitor/app'
import { Capacitor, registerPlugin } from '@capacitor/core'
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics'
import { SplashScreen } from '@capacitor/splash-screen'
import { StatusBar, Style } from '@capacitor/status-bar'
import { requireLocalNetworkPermission } from './local-network-permission'

export type HapticKind = 'light' | 'medium' | 'warning'

/** Returns true when running inside a Capacitor native iOS or Android container. */
export function isNativePlatform(): boolean {
  return typeof window !== 'undefined' && Capacitor.isNativePlatform()
}

export function getPlatformName(): string {
  return Capacitor.getPlatform()
}

interface LocalNetworkPermissionPlugin {
  request(): Promise<{ granted: boolean }>
}

const LocalNetworkPermission = registerPlugin<LocalNetworkPermissionPlugin>('LocalNetworkPermission')

export async function ensureAndroidLocalNetworkAccess(): Promise<void> {
  const isNativeAndroid = isNativePlatform() && getPlatformName() === 'android'
  await requireLocalNetworkPermission(isNativeAndroid, () => LocalNetworkPermission.request())
}

/** Configures native status bar and dismisses the Capacitor splash screen once mounted. */
export async function initCapacitorShell(): Promise<void> {
  if (!isNativePlatform()) return

  try {
    await StatusBar.setStyle({ style: Style.Dark })
    if (getPlatformName() === 'android') {
      await StatusBar.setBackgroundColor({ color: '#090c0d' })
    }
  } catch {
    // Ignore status bar errors on platforms/webviews without native support.
  }

  try {
    await SplashScreen.hide()
  } catch {
    // Ignore if splash screen was already hidden.
  }
}

/** Subscribes to Android hardware back-button events while running in Capacitor. */
export async function registerHardwareBackHandler(onBack: () => boolean): Promise<() => void> {
  if (!isNativePlatform()) {
    return () => {}
  }

  const listener = await App.addListener('backButton', ({ canGoBack }) => {
    const handled = onBack()
    if (!handled && !canGoBack) {
      void App.exitApp()
    }
  })

  return () => {
    void listener.remove()
  }
}

/** Triggers subtle native tactile feedback for operator actions. */
export async function triggerHaptic(kind: HapticKind): Promise<void> {
  if (!isNativePlatform()) return

  try {
    if (kind === 'warning') {
      await Haptics.notification({ type: NotificationType.Warning })
      return
    }
    await Haptics.impact({
      style: kind === 'medium' ? ImpactStyle.Medium : ImpactStyle.Light,
    })
  } catch {
    // Ignore haptic failures on unsupported devices.
  }
}
