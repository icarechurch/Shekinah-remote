# Shekinah Remote LAN Connection Design

## Goal

Connect the Shekinah Remote application to a running Shekinah desktop instance from a phone or tablet on the same Wi-Fi network. The remote must display authoritative presentation state and send the supported operator commands through Shekinah's existing authenticated HTTP API.

## Current behavior

The desktop application already provides `/api/v1/health`, `/api/v1/state`, and `/api/v1/commands`, with bearer-token authentication, revision checks, CORS, and command responses containing a fresh snapshot. It binds to `127.0.0.1`, so other devices cannot reach it. The API snapshot does not include cue-card summaries, and the command set does not include changing the output safety lock.

The remote currently uses mock pairing, mock service and cue data, and local-only command state. Its pairing flow does not verify the desktop API before marking the session connected.

## Approaches considered

1. **Consume the current API without changing Shekinah.** This is the smallest change, but a phone cannot reach the localhost-only listener, and the remote cannot render actual cue cards or control the safety lock.
2. **Complete the LAN API contract and connect the current remote UI.** This keeps the current HTTP architecture, supports the intended Wi-Fi use, and makes displayed and commanded state authoritative. This is the selected approach.
3. **Add QR pairing, TLS, and event streaming.** These add setup and infrastructure beyond what is needed to establish the first working LAN connection, so they are deferred.

## Design

### Desktop API

- Start the existing opt-in server on loopback plus discovered private IPv4 addresses, so local development and another device on the same LAN can connect without binding to public or unrelated interfaces. Keep the existing port and per-start random bearer token.
- Show the listening LAN base URLs in the pairing dialog together with the token. Do not silently enable the server at application startup.
- Extend `/api/v1/state` with cue metadata needed by the current remote UI: cue ID, label, summary, and ordinal for the selected service item; include display metadata for the current live cue. Do not expose asset paths or other filesystem data.
- Add an authenticated `set_output_safety_locked` command with a boolean `locked` value. Preserve `expected_revision`, existing authorization, and the current rules that reject clear/blackout operations when locked.
- Update the API documentation and server tests for LAN binding, cue metadata, and the new command.

### Remote client

- Pairing calls the public health endpoint, validates API version, then fetches authenticated state. Navigate to the control surface only after both succeed.
- Keep the base URL and bearer token in memory for the active app session. Do not persist the token in browser storage or place it in a URL.
- Replace mock project, service-order, cue, and output values with values mapped from the API snapshot. Keep only view preferences and the locally selected cue as client-side state.
- Send each mutation with the latest `expected_revision`. Replace state from successful command responses. On `409`, fetch the latest state and show a recoverable stale-state message. Surface authentication failures and network/server errors with a way to reconnect.
- Poll `/api/v1/state` every two seconds while connected and fetch state after accepted commands. Do not add WebSocket or event-stream infrastructure.
- Keep the existing visual layout and adapt its output controls to the actual desktop commands and output state.

## Security and network boundaries

The server remains opt-in and bearer-token protected. It binds only to loopback and discovered private IPv4 addresses; it does not bind to public interfaces. The token is generated per server start and held only in remote memory. No internet listener, account system, TLS setup, QR pairing, or filesystem operations are added. Existing CORS behavior remains necessary for the browser and Capacitor client.

## Acceptance criteria

1. Shekinah can start and stop the remote server, and its pairing dialog shows each listening private IPv4 address plus the current token.
2. The remote rejects an unreachable server, wrong token, or unsupported API version without entering a false connected state.
3. A valid pair displays the real project, service order, selected cues, live cue, output mode, and safety-lock state.
4. Selecting an item, taking the selected cue live, navigating, clearing output, blacking out, restoring the live cue, and setting the safety lock affect Shekinah and are reflected in the remote.
5. A second operator's state changes appear through polling. Stale commands refresh state, and disconnect/authentication errors remain visible and recoverable.
6. Existing desktop behavior and all required CI quality gates remain enabled.

## Verification

- Remote: `npm run typecheck` and `npm run build`.
- Desktop: the existing Windows UCRT64 debug and release application builds and test suites, plus the architecture/source-quality lane where available.
- Manual integration: start Shekinah's server, pair a separate device on the same Wi-Fi, confirm live state updates, exercise the controls, then stop the server and confirm the remote reports disconnection.
