export type ServiceItemKind = "PRESENTATION" | "SONG" | "BIBLE" | "SERMON" | "MEDIA";

export interface ServiceItem {
  id: string;
  title: string;
  kind: ServiceItemKind;
  slides: number;
}

export interface Cue {
  id: string;
  label: string;
  lines: readonly [string, string];
}

export type OutputMode = "Cue" | "Clear" | "Black";

export type MobilePanel = "order" | "program";

export interface PairingConfig {
  url: string;
  token: string;
}

export interface RemoteCue {
  id: string;
  label: string;
  summary: string;
  number: number;
}

export interface RemoteLiveCue {
  content_kind: "song" | "sermon" | "media";
  content_id: string;
  cue_id: string;
  label: string;
  summary: string;
  number: number;
}

export interface RemoteServiceOrderItem {
  id: string;
  title: string;
  content_kind: "song" | "sermon" | "media";
  content_id: string;
  slide_count: number;
  is_live: boolean;
}

export interface RemoteApiState {
  revision: number;
  project_open: boolean;
  project_title: string;
  active_playlist_id: string | null;
  service_order: RemoteServiceOrderItem[];
  selected_item_id: string | null;
  selected_item_cues: RemoteCue[];
  program_mode: "cue" | "clear" | "black";
  live_cue: RemoteLiveCue | null;
  show_background: boolean;
  show_text: boolean;
  output_safety_locked: boolean;
}

export interface RemoteApiHealth {
  ok: boolean;
  api_version: number;
  service: string;
  authenticated: boolean;
}

export type RemoteCommand =
  | { type: "select_service_item"; service_order_item_id: string }
  | { type: "take_live"; service_order_item_id: string; cue_id: string }
  | { type: "previous" | "next" | "clear_screen" | "clear_text_layer" | "blackout" };

export interface RemoteSessionState {
  selectedItem: string;
  liveItem: string;
  selectedCue: number;
  liveCue: number;
  mode: OutputMode;
  locked: boolean;
  revision: number;
  toast: string;
  drawerOpen: boolean;
  mobilePanel: MobilePanel;
}
