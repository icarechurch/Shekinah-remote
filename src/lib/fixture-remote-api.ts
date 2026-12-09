import type {
  PairingConfig,
  RemoteApiHealth,
  RemoteApiState,
  RemoteCommand,
} from "../types/remote.ts";
import type { RemoteApiClient } from "./remote-api.ts";
import { RemoteApiError } from "./remote-api.ts";

const FIXTURE_HEALTH: RemoteApiHealth = {
  ok: true,
  api_version: 1,
  service: "shekinah",
  authenticated: false,
};

function copyState(state: RemoteApiState): RemoteApiState {
  return {
    ...state,
    service_order: state.service_order.map((item) => ({ ...item })),
    selected_item_cues: state.selected_item_cues.map((cue) => ({ ...cue })),
    live_cue: state.live_cue ? { ...state.live_cue } : null,
  };
}

function rejectedCommand(message: string): never {
  throw new RemoteApiError(422, "command_rejected", message);
}

function takeFixtureCue(state: RemoteApiState, serviceOrderItemId: string, cueId: string): void {
  const item = state.service_order.find((serviceItem) => serviceItem.id === serviceOrderItemId);
  const cue = state.selected_item_cues.find((selectedCue) => selectedCue.id === cueId);
  if (!item || !cue) rejectedCommand("The fixture does not contain that service item and cue");

  state.selected_item_id = item.id;
  state.live_cue = {
    content_kind: item.content_kind,
    content_id: item.content_id,
    cue_id: cue.id,
    label: cue.label,
    summary: cue.summary,
    number: cue.number,
  };
  state.program_mode = "cue";
  state.show_background = true;
  state.show_text = true;
}

function moveFixtureCue(state: RemoteApiState, direction: -1 | 1): void {
  if (!state.live_cue) rejectedCommand("No fixture cue is live");
  const liveIndex = state.selected_item_cues.findIndex((cue) => cue.id === state.live_cue?.cue_id);
  const cue = state.selected_item_cues[liveIndex + direction];
  if (!cue) rejectedCommand("There are no more fixture cues in that direction");
  const item = state.service_order.find(
    (serviceItem) =>
      serviceItem.content_id === state.live_cue?.content_id &&
      serviceItem.content_kind === state.live_cue.content_kind,
  );
  if (!item) rejectedCommand("The fixture does not contain the live service item");
  takeFixtureCue(state, item.id, cue.id);
}

function applyFixtureCommand(state: RemoteApiState, command: RemoteCommand): void {
  switch (command.type) {
    case "select_service_item": {
      const item = state.service_order.find(
        (serviceItem) => serviceItem.id === command.service_order_item_id,
      );
      if (!item) rejectedCommand("The fixture does not contain that service item");
      state.selected_item_id = item.id;
      return;
    }
    case "take_live":
      takeFixtureCue(state, command.service_order_item_id, command.cue_id);
      return;
    case "previous":
      moveFixtureCue(state, -1);
      return;
    case "next":
      moveFixtureCue(state, 1);
      return;
    case "clear_screen":
      if (state.output_safety_locked) rejectedCommand("Output safety lock prevents clear screen");
      state.program_mode = "clear";
      state.show_background = false;
      return;
    case "clear_text_layer":
      if (state.output_safety_locked)
        rejectedCommand("Output safety lock prevents clear text layer");
      state.show_text = false;
      if (state.program_mode === "cue" && !state.show_background) state.program_mode = "clear";
      return;
    case "blackout":
      if (state.output_safety_locked) rejectedCommand("Output safety lock prevents blackout");
      state.program_mode = "black";
      state.live_cue = null;
      return;
  }
}

export function createFixtureRemoteApiClient(initialState: RemoteApiState): RemoteApiClient {
  let state = copyState(initialState);

  return {
    async checkHealth(_baseUrl, _signal): Promise<RemoteApiHealth> {
      return { ...FIXTURE_HEALTH };
    },
    async fetchState(_config: PairingConfig, _signal): Promise<RemoteApiState> {
      return copyState(state);
    },
    async sendCommand(
      _config: PairingConfig,
      command: RemoteCommand,
      expectedRevision: number,
      _signal,
    ): Promise<RemoteApiState> {
      if (expectedRevision !== state.revision) {
        throw new RemoteApiError(409, "stale_revision", "Remote state is stale");
      }
      const next = copyState(state);
      applyFixtureCommand(next, command);
      next.revision += 1;
      state = next;
      return copyState(state);
    },
  };
}
