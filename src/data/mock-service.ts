import type { Cue, PairingConfig, RemoteSessionState, ServiceItem } from '@/types/remote'

export const MOCK_PROJECT_TITLE = 'Sunday Morning — Dec 9'
export const MOCK_SERVICE_NAME = 'Sunday Worship'
export const MOCK_CONNECT_DELAY_MS = 850

export const DEFAULT_PAIRING_CONFIG: PairingConfig = {
  url: 'http://127.0.0.1:47922',
  token: 'sk_live_92e7bcd8486f',
}

export const MOCK_SERVICE_ITEMS: readonly ServiceItem[] = [
  { id: 'item-1', title: 'Welcome & Announcements', kind: 'PRESENTATION', slides: 4 },
  { id: 'item-2', title: 'Goodness of God', kind: 'SONG', slides: 7 },
  { id: 'item-3', title: 'Scripture Reading', kind: 'BIBLE', slides: 3 },
  { id: 'item-4', title: 'Living Hope', kind: 'SONG', slides: 6 },
  { id: 'item-5', title: 'Sunday Message', kind: 'PRESENTATION', slides: 18 },
]

export const MOCK_CUES: readonly Cue[] = [
  { id: 'cue-1', label: 'Verse 1', lines: ['I love You, Lord', 'Oh, Your mercy never fails me'] },
  {
    id: 'cue-2',
    label: 'Chorus',
    lines: ['All my life You have been faithful', 'All my life You have been so, so good'],
  },
  { id: 'cue-3', label: 'Verse 2', lines: ['I love Your voice', 'You have led me through the fire'] },
  {
    id: 'cue-4',
    label: 'Bridge',
    lines: ['Your goodness is running after', 'It’s running after me'],
  },
]

export const INITIAL_REMOTE_STATE: RemoteSessionState = {
  selectedItem: 'item-2',
  liveItem: 'item-2',
  selectedCue: 2,
  liveCue: 1,
  mode: 'Cue',
  locked: false,
  revision: 128,
  toast: 'Connected — state synchronized',
  drawerOpen: false,
  mobilePanel: 'program',
}
