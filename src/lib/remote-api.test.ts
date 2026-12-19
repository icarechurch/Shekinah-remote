import assert from "node:assert/strict";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import type { RemoteApiState } from "../types/remote.ts";
import { createFixtureRemoteApiClient } from "./fixture-remote-api.ts";
import {
  findLiveCueIndex,
  findLiveServiceItem,
  matchesProgramPreviewRevision,
  resolveSelectedCueId,
} from "./remote-view.ts";
import {
  createHttpRemoteApiClient,
  executeRemoteCommand,
  normalizeBaseUrl,
  RemoteApiError,
  verifyRemoteConnection,
  preferRemoteSnapshot,
  type RemoteApiClient,
} from "./remote-api.ts";

const state: RemoteApiState = {
  revision: 8,
  program_preview_revision: 12,
  project_open: true,
  project_title: "Sunday",
  active_playlist_id: "playlist-1",
  service_order: [
    {
      id: "item-1",
      title: "Welcome",
      content_kind: "song",
      content_id: "song-1",
      slide_count: 2,
      is_live: true,
    },
  ],
  selected_item_id: "item-1",
  selected_item_cues: [{ id: "cue-1", label: "Verse", summary: "First line", number: 1 }],
  program_mode: "cue",
  live_cue: {
    content_kind: "song",
    content_id: "song-1",
    cue_id: "cue-1",
    label: "Verse",
    summary: "First line",
    number: 1,
  },
  show_background: true,
  show_text: true,
  output_safety_locked: false,
};

async function withHttpServer(
  handler: (request: IncomingMessage, response: ServerResponse) => void,
  run: (baseUrl: string) => Promise<void>,
) {
  const server = createServer(handler);
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address() as AddressInfo;
  try {
    await run(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
}

function sendJson(response: ServerResponse, status: number, body: unknown) {
  response.writeHead(status, { "content-type": "application/json" });
  response.end(JSON.stringify(body));
}

test("normalizes a root URL and rejects URLs outside the API origin", () => {
  assert.equal(normalizeBaseUrl(" http://192.168.1.20:47922/ "), "http://192.168.1.20:47922");
  assert.throws(() => normalizeBaseUrl("http://user:pass@192.168.1.20:47922"));
  assert.throws(() => normalizeBaseUrl("http://192.168.1.20:47922/other"));
});

test("checks public health without sending an authorization header", async () => {
  const client = createHttpRemoteApiClient();
  await withHttpServer(
    (request, response) => {
      assert.equal(request.url, "/api/v1/health");
      assert.equal(request.headers.authorization, undefined);
      sendJson(response, 200, {
        ok: true,
        api_version: 1,
        service: "shekinah",
        authenticated: false,
      });
    },
    async (baseUrl) => {
      assert.deepEqual(await client.checkHealth(baseUrl), {
        ok: true,
        api_version: 1,
        service: "shekinah",
        authenticated: false,
      });
    },
  );
});

test("fetches state with bearer authorization and parses the snapshot", async () => {
  const client = createHttpRemoteApiClient();
  await withHttpServer(
    (request, response) => {
      assert.equal(request.url, "/api/v1/state");
      assert.equal(request.headers.authorization, "Bearer secret-token");
      sendJson(response, 200, { ok: true, api_version: 1, state });
    },
    async (baseUrl) => {
      assert.deepEqual(await client.fetchState({ url: baseUrl, token: "secret-token" }), state);
    },
  );
});

test("fetches an authenticated PNG of the exact program preview", async () => {
  const client = createHttpRemoteApiClient();
  const expectedBytes = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10]);
  await withHttpServer(
    (request, response) => {
      assert.equal(request.url, "/api/v1/preview");
      assert.equal(request.headers.authorization, "Bearer secret-token");
      response.writeHead(200, {
        "content-type": "image/png",
        "x-program-preview-revision": "12",
      });
      response.end(expectedBytes);
    },
    async (baseUrl) => {
      const preview = await client.fetchProgramPreview({ url: baseUrl, token: "secret-token" });
      assert.equal(preview.revision, 12);
      assert.equal(preview.image.type, "image/png");
      assert.deepEqual(
        [...new Uint8Array(await preview.image.arrayBuffer())],
        [...expectedBytes],
      );
    },
  );
});

test("preserves preview endpoint authentication errors", async () => {
  const client = createHttpRemoteApiClient();
  await withHttpServer(
    (_request, response) =>
      sendJson(response, 401, {
        ok: false,
        api_version: 1,
        error: { code: "unauthorized", message: "A valid remote access token is required" },
      }),
    async (baseUrl) => {
      await assert.rejects(
        client.fetchProgramPreview({ url: baseUrl, token: "wrong-token" }),
        (error: unknown) =>
          error instanceof RemoteApiError &&
          error.status === 401 &&
          error.code === "unauthorized",
      );
    },
  );
});

test("rejects preview responses without a PNG content type or valid revision", async () => {
  const client = createHttpRemoteApiClient();
  for (const headers of [
    { "content-type": "text/plain", "x-program-preview-revision": "12" },
    { "content-type": "image/png", "x-program-preview-revision": "not-a-number" },
  ]) {
    await withHttpServer(
      (_request, response) => {
        response.writeHead(200, headers);
        response.end(Uint8Array.from([1]));
      },
      async (baseUrl) => {
        await assert.rejects(
          client.fetchProgramPreview({ url: baseUrl, token: "secret-token" }),
          (error: unknown) =>
            error instanceof RemoteApiError &&
            error.status === 502 &&
            error.code === "invalid_response",
        );
      },
    );
  }
});

test("accepts a legacy state snapshot without a program preview revision", async () => {
  const client = createHttpRemoteApiClient();
  const legacyState: Record<string, unknown> = { ...state };
  delete legacyState.program_preview_revision;
  await withHttpServer(
    (_request, response) => sendJson(response, 200, { ok: true, api_version: 1, state: legacyState }),
    async (baseUrl) => {
      const parsed = await client.fetchState({ url: baseUrl, token: "secret-token" });
      assert.equal(parsed.program_preview_revision, 0);
    },
  );
});

test("sends a revision-checked command and returns the resulting snapshot", async () => {
  const client = createHttpRemoteApiClient();
  let requestBody = "";
  await withHttpServer(
    (request, response) => {
      assert.equal(request.url, "/api/v1/commands");
      assert.equal(request.headers.authorization, "Bearer secret-token");
      request.setEncoding("utf8");
      request.on("data", (chunk: string) => (requestBody += chunk));
      request.on("end", () => sendJson(response, 200, { ok: true, api_version: 1, state }));
    },
    async (baseUrl) => {
      assert.deepEqual(
        await client.sendCommand(
          { url: baseUrl, token: "secret-token" },
          { type: "next" },
          state.revision,
        ),
        state,
      );
    },
  );
  assert.deepEqual(JSON.parse(requestBody), { type: "next", expected_revision: 8 });
});

test("preserves Shekinah HTTP error codes and messages", async () => {
  const client = createHttpRemoteApiClient();
  await withHttpServer(
    (_request, response) => {
      sendJson(response, 401, {
        ok: false,
        api_version: 1,
        error: { code: "unauthorized", message: "A valid remote access token is required" },
      });
    },
    async (baseUrl) => {
      await assert.rejects(
        client.fetchState({ url: baseUrl, token: "wrong-token" }),
        (error: unknown) => {
          assert.ok(error instanceof RemoteApiError);
          assert.equal(error.status, 401);
          assert.equal(error.code, "unauthorized");
          assert.equal(error.message, "A valid remote access token is required");
          return true;
        },
      );
    },
  );
});

test("aborts requests that exceed the configured timeout", async () => {
  const client = createHttpRemoteApiClient(
    ((_input: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () =>
          reject(new DOMException("Aborted", "AbortError")),
        );
      })) as typeof fetch,
    10,
  );
  await assert.rejects(client.checkHealth("http://127.0.0.1:47922"), (error: unknown) => {
    assert.ok(error instanceof RemoteApiError);
    assert.equal(error.code, "request_timeout");
    assert.equal(error.status, 0);
    return true;
  });
});

test("fixture client implements state and revision-checked command behavior", async () => {
  const client = createFixtureRemoteApiClient(state);
  assert.deepEqual(await client.checkHealth("http://fixture.invalid"), {
    ok: true,
    api_version: 1,
    service: "shekinah",
    authenticated: false,
  });
  assert.deepEqual(
    await client.fetchState({ url: "http://fixture.invalid", token: "fixture" }),
    state,
  );

  const next = await client.sendCommand(
    { url: "http://fixture.invalid", token: "fixture" },
    { type: "select_service_item", service_order_item_id: "item-1" },
    state.revision,
  );
  assert.equal(next.revision, state.revision + 1);

  await assert.rejects(
    client.sendCommand(
      { url: "http://fixture.invalid", token: "fixture" },
      { type: "select_service_item", service_order_item_id: "item-1" },
      state.revision,
    ),
    (error: unknown) => error instanceof RemoteApiError && error.status === 409,
  );
});

test("verifies health and authenticated state before returning a connection", async () => {
  const client: RemoteApiClient = {
    async checkHealth() {
      return { ok: true, api_version: 1, service: "shekinah", authenticated: false };
    },
    async fetchState() {
      return state;
    },
    async sendCommand() {
      return state;
    },
  };
  const session = await verifyRemoteConnection(client, {
    url: " http://192.168.1.20:47922/ ",
    token: " secret-token ",
  });
  assert.deepEqual(session, {
    config: { url: "http://192.168.1.20:47922", token: "secret-token" },
    initialState: state,
  });
});

test("rejects an unsupported API version before requesting state", async () => {
  let stateRequests = 0;
  const client: RemoteApiClient = {
    async checkHealth() {
      return { ok: true, api_version: 2, service: "shekinah", authenticated: false };
    },
    async fetchState() {
      stateRequests += 1;
      return state;
    },
    async sendCommand() {
      return state;
    },
  };
  await assert.rejects(
    verifyRemoteConnection(client, { url: "http://192.168.1.20:47922", token: "secret-token" }),
    (error: unknown) => error instanceof RemoteApiError && error.code === "unsupported_api_version",
  );
  assert.equal(stateRequests, 0);
});

test("rejects a different service before sending the bearer token", async () => {
  let stateRequests = 0;
  const client: RemoteApiClient = {
    async checkHealth() {
      return { ok: true, api_version: 1, service: "another-service", authenticated: false };
    },
    async fetchState() {
      stateRequests += 1;
      return state;
    },
    async sendCommand() {
      return state;
    },
  };
  await assert.rejects(
    verifyRemoteConnection(client, { url: "http://192.168.1.20:47922", token: "secret-token" }),
    (error: unknown) => error instanceof RemoteApiError && error.code === "invalid_service",
  );
  assert.equal(stateRequests, 0);
});

test("keeps authentication failures during pairing actionable", async () => {
  const client: RemoteApiClient = {
    async checkHealth() {
      return { ok: true, api_version: 1, service: "shekinah", authenticated: false };
    },
    async fetchState() {
      throw new RemoteApiError(401, "unauthorized", "A valid remote access token is required");
    },
    async sendCommand() {
      return state;
    },
  };
  await assert.rejects(
    verifyRemoteConnection(client, { url: "http://192.168.1.20:47922", token: "wrong-token" }),
    (error: unknown) => error instanceof RemoteApiError && error.status === 401,
  );
});

test("an older poll response cannot replace a newer snapshot", () => {
  const newer = { ...state, revision: 9 };
  const older = { ...state, revision: 8, project_title: "Old snapshot" };
  assert.equal(preferRemoteSnapshot(newer, older), newer);
  assert.equal(preferRemoteSnapshot(older, newer), newer);
});

test("a stale command refreshes state once without replaying the command", async () => {
  let commandCalls = 0;
  let stateCalls = 0;
  const client: RemoteApiClient = {
    checkHealth: async () => ({
      ok: true,
      api_version: 1,
      service: "Shekinah",
      authenticated: false,
    }),
    fetchState: async () => {
      stateCalls += 1;
      return { ...state, revision: 9, project_title: "Refreshed" };
    },
    sendCommand: async () => {
      commandCalls += 1;
      throw new RemoteApiError(409, "revision_conflict", "Refresh the current state");
    },
  };

  const result = await executeRemoteCommand(
    client,
    { url: "http://192.168.1.20:47922", token: "pairing-token" },
    { type: "next" },
    state,
  );

  assert.equal(commandCalls, 1);
  assert.equal(stateCalls, 1);
  assert.equal(result.conflict, true);
  assert.equal(result.message, "Refresh the current state");
  assert.equal(result.state.revision, 9);
  assert.equal(result.state.project_title, "Refreshed");
});

test("cue selection stays keyed by ID and falls back to the live cue or first cue", () => {
  const cues = [
    { id: "cue-1", label: "Verse", summary: "First line", number: 1 },
    { id: "cue-2", label: "Chorus", summary: "Second line", number: 2 },
  ];
  assert.equal(resolveSelectedCueId(cues, "cue-2", state.live_cue, "song-1"), "cue-2");
  assert.equal(resolveSelectedCueId(cues, "removed", state.live_cue, "song-1"), "cue-1");
  assert.equal(resolveSelectedCueId(cues, "removed", state.live_cue, "different-song"), "cue-1");
});

test("transport cue neighbors only use a live cue from the selected content", () => {
  assert.equal(findLiveCueIndex(state.selected_item_cues, state.live_cue, "song-1"), 0);
  assert.equal(findLiveCueIndex(state.selected_item_cues, state.live_cue, "other-song"), -1);
  assert.equal(findLiveCueIndex(state.selected_item_cues, null, "song-1"), -1);
});

test("restore resolves only a live cue with a matching service-order item", () => {
  assert.equal(findLiveServiceItem(state.service_order, state.live_cue)?.id, "item-1");
  assert.equal(findLiveServiceItem(state.service_order, null), null);
  assert.equal(
    findLiveServiceItem(state.service_order, { ...state.live_cue!, content_id: "missing" }),
    null,
  );
});

test("only displays a program preview whose revision matches state", () => {
  assert.equal(matchesProgramPreviewRevision(12, 12), true);
  assert.equal(matchesProgramPreviewRevision(11, 12), false);
  assert.equal(matchesProgramPreviewRevision(13, 12), false);
  assert.equal(matchesProgramPreviewRevision(null, 12), false);
});

test("protected command rejection keeps the authoritative snapshot and server message", async () => {
  let stateCalls = 0;
  const client: RemoteApiClient = {
    checkHealth: async () => ({
      ok: true,
      api_version: 1,
      service: "Shekinah",
      authenticated: false,
    }),
    fetchState: async () => {
      stateCalls += 1;
      return state;
    },
    sendCommand: async () => {
      throw new RemoteApiError(422, "command_rejected", "Output safety is locked");
    },
  };

  await assert.rejects(
    executeRemoteCommand(
      client,
      { url: "http://192.168.1.20:47922", token: "pairing-token" },
      { type: "blackout" },
      state,
    ),
    (error: unknown) =>
      error instanceof RemoteApiError &&
      error.status === 422 &&
      error.message === "Output safety is locked",
  );
  assert.equal(stateCalls, 0);
});
