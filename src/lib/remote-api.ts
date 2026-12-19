import type {
  PairingConfig,
  RemoteApiHealth,
  RemoteApiState,
  RemoteCommand,
  RemoteCue,
  RemoteLiveCue,
  RemoteProgramPreview,
  RemoteServiceOrderItem,
} from "../types/remote";

const API_VERSION = 1;
const DEFAULT_REQUEST_TIMEOUT_MS = 5_000;

export class RemoteApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "RemoteApiError";
    this.status = status;
    this.code = code;
  }
}

export interface RemoteApiClient {
  checkHealth(baseUrl: string, signal?: AbortSignal): Promise<RemoteApiHealth>;
  fetchState(config: PairingConfig, signal?: AbortSignal): Promise<RemoteApiState>;
  sendCommand(
    config: PairingConfig,
    command: RemoteCommand,
    expectedRevision: number,
    signal?: AbortSignal,
  ): Promise<RemoteApiState>;
}

export interface RemotePreviewClient {
  fetchProgramPreview(config: PairingConfig, signal?: AbortSignal): Promise<RemoteProgramPreview>;
}

export interface VerifiedRemoteSession {
  config: PairingConfig;
  initialState: RemoteApiState;
}

export function preferRemoteSnapshot(
  current: RemoteApiState,
  next: RemoteApiState,
): RemoteApiState {
  return next.revision >= current.revision ? next : current;
}

export async function executeRemoteCommand(
  client: RemoteApiClient,
  config: PairingConfig,
  command: RemoteCommand,
  currentState: RemoteApiState,
  signal?: AbortSignal,
): Promise<{ state: RemoteApiState; conflict: boolean; message: string | null }> {
  try {
    const state = await client.sendCommand(config, command, currentState.revision, signal);
    return { state, conflict: false, message: null };
  } catch (error) {
    if (!(error instanceof RemoteApiError) || error.status !== 409) throw error;
    try {
      const refreshed = await client.fetchState(config, signal);
      return {
        state: preferRemoteSnapshot(currentState, refreshed),
        conflict: true,
        message: error.message,
      };
    } catch {
      return { state: currentState, conflict: true, message: error.message };
    }
  }
}

export async function verifyRemoteConnection(
  client: RemoteApiClient,
  config: PairingConfig,
): Promise<VerifiedRemoteSession> {
  const normalizedConfig = {
    url: normalizeBaseUrl(config.url),
    token: config.token.trim(),
  };
  if (!normalizedConfig.token) {
    throw new RemoteApiError(0, "invalid_token", "Enter the pairing token shown in Shekinah");
  }

  const health = await client.checkHealth(normalizedConfig.url);
  if (!health.ok) {
    throw new RemoteApiError(502, "invalid_health", "Shekinah returned an invalid health response");
  }
  if (health.service.trim().toLowerCase() !== "shekinah") {
    throw new RemoteApiError(502, "invalid_service", "That address did not respond as Shekinah");
  }
  if (health.api_version !== API_VERSION) {
    throw new RemoteApiError(
      0,
      "unsupported_api_version",
      `Unsupported Shekinah API version: ${String(health.api_version)}`,
    );
  }
  const initialState = await client.fetchState(normalizedConfig);
  return { config: normalizedConfig, initialState };
}

type FetchFunction = typeof fetch;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requiredString(value: unknown, field: string): string {
  if (typeof value !== "string") {
    throw new RemoteApiError(502, "invalid_response", `Shekinah response has an invalid ${field}`);
  }
  return value;
}

function requiredNumber(value: unknown, field: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new RemoteApiError(502, "invalid_response", `Shekinah response has an invalid ${field}`);
  }
  return value;
}

function requiredBoolean(value: unknown, field: string): boolean {
  if (typeof value !== "boolean") {
    throw new RemoteApiError(502, "invalid_response", `Shekinah response has an invalid ${field}`);
  }
  return value;
}

function nullableString(value: unknown, field: string): string | null {
  if (value === null) return null;
  return requiredString(value, field);
}

function parseContentKind(value: unknown): RemoteServiceOrderItem["content_kind"] {
  if (value === "song" || value === "sermon" || value === "media") return value;
  throw new RemoteApiError(
    502,
    "invalid_response",
    "Shekinah response has an invalid content_kind",
  );
}

function parseCue(value: unknown): RemoteCue {
  if (!isRecord(value)) {
    throw new RemoteApiError(502, "invalid_response", "Shekinah response contains an invalid cue");
  }
  return {
    id: requiredString(value.id, "cue id"),
    label: requiredString(value.label, "cue label"),
    summary: requiredString(value.summary, "cue summary"),
    number: requiredNumber(value.number, "cue number"),
  };
}

function parseLiveCue(value: unknown): RemoteLiveCue | null {
  if (value === null) return null;
  if (!isRecord(value)) {
    throw new RemoteApiError(
      502,
      "invalid_response",
      "Shekinah response contains an invalid live cue",
    );
  }
  return {
    content_kind: parseContentKind(value.content_kind),
    content_id: requiredString(value.content_id, "live content id"),
    cue_id: requiredString(value.cue_id, "live cue id"),
    label: requiredString(value.label, "live cue label"),
    summary: requiredString(value.summary, "live cue summary"),
    number: requiredNumber(value.number, "live cue number"),
  };
}

function parseServiceOrderItem(value: unknown): RemoteServiceOrderItem {
  if (!isRecord(value)) {
    throw new RemoteApiError(
      502,
      "invalid_response",
      "Shekinah response contains an invalid service item",
    );
  }
  return {
    id: requiredString(value.id, "service item id"),
    title: requiredString(value.title, "service item title"),
    content_kind: parseContentKind(value.content_kind),
    content_id: requiredString(value.content_id, "service content id"),
    slide_count: requiredNumber(value.slide_count, "slide count"),
    is_live: requiredBoolean(value.is_live, "is_live"),
  };
}

function parseRemoteState(value: unknown): RemoteApiState {
  if (!isRecord(value)) {
    throw new RemoteApiError(502, "invalid_response", "Shekinah response has no state snapshot");
  }
  if (!Array.isArray(value.service_order) || !Array.isArray(value.selected_item_cues)) {
    throw new RemoteApiError(
      502,
      "invalid_response",
      "Shekinah response has invalid cue or service data",
    );
  }
  const programMode = value.program_mode;
  if (programMode !== "cue" && programMode !== "clear" && programMode !== "black") {
    throw new RemoteApiError(
      502,
      "invalid_response",
      "Shekinah response has an invalid program_mode",
    );
  }
  return {
    revision: requiredNumber(value.revision, "revision"),
    program_preview_revision:
      value.program_preview_revision === undefined
        ? 0
        : requiredNumber(value.program_preview_revision, "program_preview_revision"),
    project_open: requiredBoolean(value.project_open, "project_open"),
    project_title: requiredString(value.project_title, "project_title"),
    active_playlist_id: nullableString(value.active_playlist_id, "active_playlist_id"),
    service_order: value.service_order.map(parseServiceOrderItem),
    selected_item_id: nullableString(value.selected_item_id, "selected_item_id"),
    selected_item_cues: value.selected_item_cues.map(parseCue),
    program_mode: programMode,
    live_cue: parseLiveCue(value.live_cue),
    show_background: requiredBoolean(value.show_background, "show_background"),
    show_text: requiredBoolean(value.show_text, "show_text"),
    output_safety_locked: requiredBoolean(value.output_safety_locked, "output_safety_locked"),
  };
}

function apiErrorFromBody(body: unknown, status: number): RemoteApiError {
  if (isRecord(body) && isRecord(body.error)) {
    const code = typeof body.error.code === "string" ? body.error.code : "http_error";
    const message =
      typeof body.error.message === "string"
        ? body.error.message
        : `Shekinah returned HTTP ${status}`;
    return new RemoteApiError(status, code, message);
  }
  return new RemoteApiError(status, "http_error", `Shekinah returned HTTP ${status}`);
}

function assertApiEnvelope(body: unknown, status: number): Record<string, unknown> {
  if (!isRecord(body)) {
    throw new RemoteApiError(status, "invalid_response", "Shekinah returned an invalid response");
  }
  if (body.ok !== true) {
    throw apiErrorFromBody(body, status);
  }
  if (body.api_version !== API_VERSION) {
    throw new RemoteApiError(
      status,
      "unsupported_api_version",
      `Unsupported Shekinah API version: ${String(body.api_version)}`,
    );
  }
  return body;
}

export function normalizeBaseUrl(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) throw new RemoteApiError(0, "invalid_url", "Enter a Shekinah server URL");

  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    throw new RemoteApiError(0, "invalid_url", "Enter a valid Shekinah server URL");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new RemoteApiError(0, "invalid_url", "Shekinah server URLs must use HTTP or HTTPS");
  }
  if (
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    (url.pathname !== "/" && url.pathname !== "")
  ) {
    throw new RemoteApiError(
      0,
      "invalid_url",
      "Enter the Shekinah server origin without a path or credentials",
    );
  }
  return url.origin;
}

export function createHttpRemoteApiClient(
  fetchFunction: FetchFunction = fetch,
  timeoutMs = DEFAULT_REQUEST_TIMEOUT_MS,
): RemoteApiClient & RemotePreviewClient {
  async function requestJson(
    url: string,
    init: RequestInit,
    externalSignal?: AbortSignal,
  ): Promise<Record<string, unknown>> {
    const controller = new AbortController();
    let didTimeout = false;
    const timeoutId = setTimeout(() => {
      didTimeout = true;
      controller.abort();
    }, timeoutMs);
    const abortFromCaller = () => controller.abort();
    externalSignal?.addEventListener("abort", abortFromCaller, { once: true });

    try {
      const response = await fetchFunction(url, { ...init, signal: controller.signal });
      let body: unknown;
      try {
        body = await response.json();
      } catch {
        throw new RemoteApiError(
          response.status,
          "invalid_response",
          "Shekinah returned invalid JSON",
        );
      }
      if (!response.ok) throw apiErrorFromBody(body, response.status);
      return assertApiEnvelope(body, response.status);
    } catch (error) {
      if (error instanceof RemoteApiError) throw error;
      if (didTimeout) {
        throw new RemoteApiError(
          0,
          "request_timeout",
          "Shekinah did not respond before the request timed out",
        );
      }
      if (externalSignal?.aborted) throw error;
      throw new RemoteApiError(0, "network_error", "Could not reach the Shekinah server");
    } finally {
      clearTimeout(timeoutId);
      externalSignal?.removeEventListener("abort", abortFromCaller);
    }
  }

  async function requestProgramPreview(
    url: string,
    token: string,
    externalSignal?: AbortSignal,
  ): Promise<RemoteProgramPreview> {
    const controller = new AbortController();
    let didTimeout = false;
    const timeoutId = setTimeout(() => {
      didTimeout = true;
      controller.abort();
    }, timeoutMs);
    const abortFromCaller = () => controller.abort();
    externalSignal?.addEventListener("abort", abortFromCaller, { once: true });

    try {
      const response = await fetchFunction(url, {
        method: "GET",
        headers: { Authorization: `Bearer ${token}` },
        signal: controller.signal,
      });
      if (!response.ok) {
        let body: unknown;
        try {
          body = await response.json();
        } catch {
          throw new RemoteApiError(
            response.status,
            "invalid_response",
            "Shekinah returned invalid JSON",
          );
        }
        throw apiErrorFromBody(body, response.status);
      }

      const mediaType = response.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
      if (mediaType !== "image/png") {
        throw new RemoteApiError(502, "invalid_response", "Shekinah preview is not a PNG image");
      }
      const revisionHeader = response.headers.get("x-program-preview-revision");
      if (!revisionHeader || !/^\d+$/.test(revisionHeader)) {
        throw new RemoteApiError(
          502,
          "invalid_response",
          "Shekinah preview has an invalid program revision",
        );
      }
      const revision = Number(revisionHeader);
      if (!Number.isSafeInteger(revision)) {
        throw new RemoteApiError(
          502,
          "invalid_response",
          "Shekinah preview has an invalid program revision",
        );
      }
      const image = await response.blob();
      if (image.size === 0) {
        throw new RemoteApiError(502, "invalid_response", "Shekinah returned an empty preview image");
      }
      return { revision, image };
    } catch (error) {
      if (error instanceof RemoteApiError) throw error;
      if (didTimeout) {
        throw new RemoteApiError(
          0,
          "request_timeout",
          "Shekinah did not respond before the request timed out",
        );
      }
      if (externalSignal?.aborted) throw error;
      throw new RemoteApiError(0, "network_error", "Could not reach the Shekinah server");
    } finally {
      clearTimeout(timeoutId);
      externalSignal?.removeEventListener("abort", abortFromCaller);
    }
  }

  return {
    async checkHealth(baseUrl, signal) {
      const normalizedBaseUrl = normalizeBaseUrl(baseUrl);
      const body = await requestJson(
        `${normalizedBaseUrl}/api/v1/health`,
        { method: "GET" },
        signal,
      );
      return {
        ok: true,
        api_version: API_VERSION,
        service: requiredString(body.service, "service"),
        authenticated: requiredBoolean(body.authenticated, "authenticated"),
      };
    },
    async fetchState(config, signal) {
      const normalizedBaseUrl = normalizeBaseUrl(config.url);
      const body = await requestJson(
        `${normalizedBaseUrl}/api/v1/state`,
        { method: "GET", headers: { Authorization: `Bearer ${config.token}` } },
        signal,
      );
      return parseRemoteState(body.state);
    },
    async fetchProgramPreview(config, signal) {
      const normalizedBaseUrl = normalizeBaseUrl(config.url);
      return requestProgramPreview(
        `${normalizedBaseUrl}/api/v1/preview`,
        config.token,
        signal,
      );
    },
    async sendCommand(config, command, expectedRevision, signal) {
      const normalizedBaseUrl = normalizeBaseUrl(config.url);
      const body = await requestJson(
        `${normalizedBaseUrl}/api/v1/commands`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${config.token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ ...command, expected_revision: expectedRevision }),
        },
        signal,
      );
      return parseRemoteState(body.state);
    },
  };
}
