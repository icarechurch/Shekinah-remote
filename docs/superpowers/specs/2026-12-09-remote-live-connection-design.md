# Shekinah Remote LAN Connection Design

## Goal

Connect the Shekinah Remote application to a running Shekinah desktop instance from a phone or tablet on the same Wi-Fi network. The remote must display authoritative presentation state and send the supported operator commands through Shekinah's existing authenticated HTTP API.

## Current behavior

The desktop application already provides `/api/v1/health`, `/api/v1/state`, and `/api/v1/commands`, with bearer-token authentication, revision checks, CORS, and command responses containing a fresh snapshot. It binds to `127.0.0.1`, so other devices cannot reach it. The API snapshot does not include cue-card summaries. The output safety lock is owned by Shekinah and is reported as read-only state; the remote must not offer a separate lock toggle.

The remote currently uses mock pairing, mock service and cue data, and local-only command state. Its pairing flow does not verify the desktop API before marking the session connected.

## Approaches considered

1. **Consume the current API without changing Shekinah.** This is the smallest change, but a phone cannot reach the localhost-only listener, and the remote cannot render actual cue cards or control the safety lock.
2. **Complete the LAN API contract and connect the current remote UI.** This keeps the current HTTP architecture, supports the intended Wi-Fi use, and makes displayed and commanded state authoritative. This is the selected approach.
3. **Add QR pairing, TLS, and event streaming.** These add setup and infrastructure beyond what is needed to establish the first working LAN connection, so they are deferred.

## Design

### Desktop API

- Keep the existing opt-in **Start Local Server** action bound to loopback as the default. Add a separate **Start LAN Server** action that listens on loopback plus discovered private IPv4 addresses on active Wi-Fi or Ethernet interfaces, so another device on the same LAN can connect. Exclude other interface types and public addresses. Keep the existing port and per-start random bearer token.
- Show usable addresses for the selected listener mode in the pairing dialog together with the token. Omit loopback from LAN pairing URLs. Do not silently enable the server at application startup or change the local-only default.
- Extend `/api/v1/state` with cue metadata needed by the current remote UI: cue ID, label, summary, and ordinal for the selected service item; include display metadata for the current live cue. Do not expose asset paths or other filesystem data.
- Expose the Program Status monitor as an authenticated `GET /api/v1/preview` PNG. Return a `program_preview_revision` in state and an `X-Program-Preview-Revision` response header so the client can match an image to the authoritative snapshot. Keep video frame refreshes on the same content revision.
- Keep `output_safety_locked` read-only in the API. The remote displays the authoritative value, disables protected actions while locked, and reports server rejections; only Shekinah's existing local controls can change the lock.
- Update the API documentation and server tests for LAN binding and cue metadata while preserving existing authorization, revision, and lock rejection behavior.

### Remote client

- Pairing calls the public health endpoint, validates the Shekinah service identity and API version, then fetches authenticated state. Navigate to the control surface only after all checks succeed.
- Keep the base URL and bearer token in memory for the active app session. Do not persist the token in browser storage or place it in a URL.
- Use a typed `RemoteApiClient` interface with an HTTP adapter and fixture adapter. Keep UI components independent of `fetch`.
- Replace mock project, service-order, cue, and output values with values mapped from the API snapshot. Keep only view preferences and the locally selected cue as client-side state.
- Send each mutation with the latest `expected_revision`. Replace state from successful command responses. On `409`, fetch the latest state and show a recoverable stale-state message. Surface authentication failures and network/server errors with a way to reconnect.
- Poll `/api/v1/state` every two seconds while connected and fetch state after accepted commands. Ignore poll results older than the current revision. Do not add WebSocket or event-stream infrastructure.
- Fetch `/api/v1/preview` with the pairing token every second. Display the PNG only when its preview revision matches state, and use the desktop's rendered frame so slide text, backgrounds, and output modes are not reconstructed from cue summaries.
- Keep the existing visual layout and adapt its output controls to the actual desktop commands and read-only output state.

## Security and network boundaries

The server remains opt-in and bearer-token protected. Local mode remains the default and binds only to loopback. LAN mode adds private IPv4 addresses from active Wi-Fi or Ethernet interfaces and excludes other interface types and public addresses. The LAN pairing dialog omits the loopback listener. The token is generated per server start and held only in remote memory. No internet listener, account system, TLS setup, QR pairing, or filesystem operations are added. Existing CORS behavior remains necessary for the browser and Capacitor client.

## Acceptance criteria

1. Shekinah can start and stop the remote server, and its pairing dialog shows each listening private IPv4 address plus the current token.
2. The remote rejects an unreachable server, wrong token, non-Shekinah service, or unsupported API version without entering a false connected state or sending the bearer token to a mismatched service.
3. A valid pair displays the real project, service order, selected cues, live cue, output mode, and safety-lock state.
4. Selecting an item, taking the selected cue live, navigating, clearing output, blacking out, and restoring the live cue affect Shekinah and are reflected in the remote; the remote displays the Shekinah-owned safety lock without changing it.
5. A second operator's state changes appear through polling. Stale commands refresh state, and disconnect/authentication errors remain visible and recoverable.
6. The program monitor on the remote displays the same rendered slide and output mode as Shekinah's Program Status preview; frames from another program revision are never shown.
7. Existing desktop behavior and all required CI quality gates remain enabled.

## Verification

- Remote: `npm run typecheck` and `npm run build`.
- Desktop: the existing Windows UCRT64 debug and release application builds and test suites, plus the architecture/source-quality lane where available.
- Manual integration: start Shekinah's server, pair a separate device on the same Wi-Fi, confirm live state updates, exercise the controls, then stop the server and confirm the remote reports disconnection.
