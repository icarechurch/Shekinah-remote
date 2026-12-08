import { App } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics'
import { SplashScreen } from '@capacitor/splash-screen'
import { StatusBar, Style } from '@capacitor/status-bar'

export type HapticKind = 'light' | 'medium' | 'warning'

/** Returns true when running inside a Capacitor native iOS or Android container. */
export function isNativePlatform(): boolean {
  return typeof window !== 'undefined' && Capacitor.isNativePlatform()
}

export function getPlatformName(): string {
  return Capacitor.getPlatform()
}

/**
 * Configures native status bar, dismisses splash screen, and optionally handles
 * Android hardware back-button events while running inside Capacitor.
 */
export async function initCapacitorShell(onHardwareBack?: () => boolean): Promise<() => void> {
  if (!isNativePlatform()) {
    return () => {}
  }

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

  if (!onHardwareBack) {
    return () => {}
  }

  const listener = await App.addListener('backButton', ({ canGoBack }) => {
    const handled = onHardwareBack()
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
