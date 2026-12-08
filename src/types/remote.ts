export type ServiceItemKind = 'PRESENTATION' | 'SONG' | 'BIBLE'

export interface ServiceItem {
  id: string
  title: string
  kind: ServiceItemKind
  slides: number
}

export interface Cue {
  id: string
  label: string
  lines: readonly [string, string]
}

export type OutputMode = 'Cue' | 'Clear' | 'Black'

export type MobilePanel = 'order' | 'program'

export interface PairingConfig {
  url: string
  token: string
}

export interface RemoteSessionState {
  selectedItem: string
  liveItem: string
  selectedCue: number
  liveCue: number
  mode: OutputMode
  locked: boolean
  revision: number
  toast: string
  drawerOpen: boolean
  mobilePanel: MobilePanel
}
