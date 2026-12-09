# Shekinah Remote LAN Connection Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Each task is a reviewable commit. Do not edit `src/routeTree.gen.ts`; it has a pre-existing user change.

**Goal:** Connect the Shekinah Remote app to a Shekinah desktop server from another device on the same Wi-Fi and operate the real presentation state.

**Architecture:** Keep the desktop's opt-in, token-authenticated HTTP API. Preserve loopback-only local mode as the default and add an explicit LAN mode using private IPv4 listeners. Extend its snapshot with selected/live cue display metadata, then connect the remote through a typed `RemoteApiClient` boundary, verified pairing, polling, and revision-checked commands. Shekinah remains the sole owner of output-safety lock changes.

**Tech Stack:** C++20, Qt 6 Network/Widgets, Catch2 and CTest in `../Shekinah`; React 19, TypeScript, TanStack Start, Vite, Capacitor in this repository.

Run CMake commands from the `../Shekinah` repository root. Run `npm` and `rg` commands from the `Shekinah-remote` repository root.

## Global Constraints

- Preserve the existing API version, bearer authorization, revision checks, and `409` stale-revision behavior.
- The server remains opt-in. Local mode stays loopback-only and is the default; LAN mode binds loopback plus discovered private IPv4 addresses on active Wi-Fi or Ethernet interfaces.
- Keep pairing credentials in application memory only; never put the token in browser storage or a URL.
- Do not expose asset paths, project file paths, or filesystem operations through the API.
- Keep existing test coverage and CI jobs required; do not skip, focus, or weaken tests.
- Run the smallest affected check after each change, then the full relevant local gates before completion.
- Keep each commit coherent and include its corresponding tests or documentation when they belong to that concern.
- The remote may display `output_safety_locked` and disable protected commands, but it must not add a lock-setting API command or remote toggle.
- UI components consume a typed `RemoteApiClient`; provide HTTP and fixture adapters, and prevent older poll responses from replacing newer revisions.
- Preserve the pre-existing unstaged `src/routeTree.gen.ts` change in this repository.

---

## File map

### Main Shekinah repository (`../Shekinah`)

- `src/remote/include/shekinah/remote/remote_control_server.hpp` — API snapshot/command types and multiple-listener interface.
- `src/remote/remote_control_server.cpp` — JSON serialization, command parsing, private-address discovery, listener lifecycle.
- `src/ui/app/main_window_remote.cpp` — start/stop/pairing UI, real cue snapshot mapping, command execution.
- `src/ui/app/main_window_program_status.cpp` — cache live cue display metadata when presentation state changes.
- `src/ui/app/include/shekinah/ui/main_window.hpp` — live-cue display cache.
- `src/ui/widgets/cue_grid/include/shekinah/ui/cue_grid_widget.hpp` — read-only access to current cue views for the API snapshot.
- `tests/remote/remote_control_server_test.cpp` — API serialization, listener, authentication, revision, and lock-rejection coverage.
- `tests/ui/cue_grid_test.cpp` — read-only cue-view accessor coverage.
- `tests/ui/main_window_test.cpp` — desktop menu behavior coverage.
- `docs/remote-control.md` — API and LAN pairing contract.

### Remote repository (this repository)

- `src/types/remote.ts` — API response, cue, command, connection, and view types.
- `src/lib/remote-api.ts` — URL validation and typed health/state/command requests.
- `src/features/pairing/session-context.tsx` — in-memory connection config and verified initial state.
- `src/features/pairing/PairingView.tsx` — real async pairing and visible failures.
- `src/features/remote/use-remote-controller.ts` — authoritative remote state, polling, and command dispatch.
- `src/features/remote/RemoteDashboard.tsx` — wire API-backed state and handlers into the current layout.
- `src/features/remote/RemoteHeader.tsx`, `ServiceOrderPanel.tsx`, `CueGrid.tsx`, `ProgramMonitor.tsx`, `TransportBar.tsx`, `OutputControls.tsx` — render actual API values and invoke actual commands.
- `src/data/mock-service.ts` — remove once all consumers have moved to API data.
- `src/routes/index.tsx`, `src/routes/remote.tsx` — route only after successful pairing and pass connection data.

## Task 1: Add cue display fields to the desktop API snapshot

**Files:**
- Modify: `../Shekinah/src/remote/include/shekinah/remote/remote_control_server.hpp`
- Modify: `../Shekinah/src/remote/remote_control_server.cpp`
- Test: `../Shekinah/tests/remote/remote_control_server_test.cpp`

**Interfaces:**
- Add `RemoteCue { std::string id, label, summary; int number{0}; }`.
- Add `std::vector<RemoteCue> selected_item_cues` to `RemoteControlSnapshot`.
- Extend `RemoteLiveCue` with `label`, `summary`, and `number`.
- Serialize `selected_item_cues` on every state response and the display fields inside `live_cue`; serialize an empty cue array and `null` live cue when unavailable.

- [ ] Add a server test against the current state endpoint asserting the response contains `selected_item_cues`; this assertion must fail because the key does not exist yet.
- [ ] Build and run the targeted remote lane to verify the new assertions fail before the implementation:

```powershell
cmake --build --preset windows-ucrt64-debug --target shekinah_remote_tests --parallel 2
ctest --test-dir build/windows-ucrt64-debug -R remote --output-on-failure
```

Expected: the remote test reports the missing `selected_item_cues` key.

- [ ] Add the structs/fields to the header and serialize them in `snapshot_json` using these JSON keys:

```json
{
  "selected_item_cues": [{"id":"cue-1","label":"Verse","summary":"First line","number":1}],
  "live_cue": {"content_kind":"song","content_id":"song-1","cue_id":"cue-1","label":"Verse","summary":"First line","number":1}
}
```

- [ ] Extend the test fixture with one selected cue and one live cue and assert all four cue display fields exactly.

- [ ] Rebuild and rerun the targeted remote lane; expected: pass.
- [ ] Commit as `feat(remote): expose cue display metadata`.

## Task 2: Populate real selected and live cue metadata in Shekinah

**Files:**
- Modify: `../Shekinah/src/ui/widgets/cue_grid/include/shekinah/ui/cue_grid_widget.hpp`
- Modify: `../Shekinah/src/ui/app/include/shekinah/ui/main_window.hpp`
- Modify: `../Shekinah/src/ui/app/main_window_remote.cpp`
- Modify: `../Shekinah/src/ui/app/main_window_program_status.cpp`
- Test: `../Shekinah/tests/ui/cue_grid_test.cpp`

**Interfaces:**
- Add `const std::vector<CueView>& cues() const noexcept` to `CueGridWidget`.
- Keep a private, path-free live cue cache in `ShekinahWindow` containing content kind/ID, cue ID, label, summary, and ordinal.
- Snapshot selected cue cards from the current cue grid. Refresh the live cue cache when the live `CueRef` changes and the current grid represents that content; preserve the cached display when only the selected service item changes.

```cpp
const auto& views = operator_page_->cue_grid()->cues();
for (const auto& cue : views) {
    const auto label = cue.footer_label.isEmpty() ? cue.section : cue.footer_label;
    snapshot.selected_item_cues.push_back(
        {cue.id.value, label.toStdString(), cue.summary.toStdString(), cue.number});
}
```

- [ ] Add a cue-grid test that sets one cue and asserts `cues()` returns the same ID, footer label, summary, and ordinal.
- [ ] Run `cmake --build --preset windows-ucrt64-debug --target shekinah_ui_tests shekinah_remote_tests --parallel 2` and `ctest --test-dir build/windows-ucrt64-debug -R "ui|remote" --output-on-failure`; expected: compilation fails because `cues()` is not yet exposed.
- [ ] Expose the existing cue vector as a const reference and map `CueView.id`, `footer_label` (falling back to `section`), `summary`, and `number` into `RemoteCue`. Never map `background_path`.
- [ ] Update the live cue cache from the current `ProgramState.live_cue` only when the cue-grid content matches; use the cached label/summary for later snapshots when another item is selected.
- [ ] Rebuild/rerun the targeted lanes; expected: pass.
- [ ] Commit as `feat(remote): map desktop cue state into snapshots`.

## Task 3: Listen on loopback and supported private LAN interfaces

**Files:**
- Modify: `../Shekinah/src/remote/include/shekinah/remote/remote_control_server.hpp`
- Modify: `../Shekinah/src/remote/remote_control_server.cpp`
- Test: `../Shekinah/tests/remote/remote_control_server_test.cpp`

**Interfaces:**
- Replace the single `RemoteServerOptions.bind_address` with `std::vector<QHostAddress> bind_addresses`, defaulting to `{QHostAddress::LocalHost}` for existing tests and callers.
- Add `RemoteControlServer::recommended_bind_addresses()` returning loopback plus deduplicated private IPv4 addresses from active Wi-Fi or Ethernet interfaces.
- Add and test the interface-type policy so virtual, loopback, and other interface types are excluded from LAN discovery.
- Add `RemoteControlServer::listen_addresses()`; keep `port()` stable across listeners.
- Store one `QTcpServer` per bind address and share socket request handling across them. If any listener fails to bind, close all listeners and report the original error.
- Extend the test request helper with a `QHostAddress` argument defaulting to `QHostAddress::LocalHost`, so the same health assertion can target each listener.

```cpp
struct RemoteServerOptions {
    std::vector<QHostAddress> bind_addresses{QHostAddress::LocalHost};
    quint16 port{47922};
    QString token;
};
```

- [ ] Add a deterministic test that starts on `127.0.0.1` and `127.0.0.2` using one ephemeral port, asserts both addresses are reported, and obtains health JSON through each listener.
- [ ] Update the three existing aggregate initializers in `remote_control_server_test.cpp` to assign `bind_addresses`, `port`, and `token` in the new field order.
- [ ] Build/run `shekinah_remote_tests`; expected: the new listener test fails because only one listener exists.
- [ ] Implement address discovery using `QNetworkInterface::allInterfaces()`, requiring a Wi-Fi or Ethernet interface that is `IsUp` and `IsRunning`, excluding loopback interfaces, and retaining only RFC1918 IPv4 addresses plus loopback. Deduplicate addresses before binding.
- [ ] Create listeners on the same configured port. For port `0`, use the first listener's assigned port for every remaining address.
- [ ] Rebuild/run the targeted remote lane; expected: pass, and `recommended_bind_addresses()` always contains loopback.
- [ ] Commit as `feat(remote): listen on private LAN addresses`.

## Task 4: Add an explicit LAN start action and show its URLs

**Files:**
- Modify: `../Shekinah/src/ui/app/main_window_remote.cpp`

**Interfaces:**
- Preserve **Start Local Server**, which continues to use `{QHostAddress::LocalHost}` by default.
- Add a separate **Start LAN Server** action that passes `RemoteControlServer::recommended_bind_addresses()`.
- Format one base URL per listener as `http://<IPv4>:<port>` and show those URLs plus the token in **Remote Control → Show Pairing Token**. Clearly identify whether the running server is local-only or LAN-enabled.

- [ ] Run `cmake --build --preset windows-ucrt64-debug --target shekinah_ui_tests shekinah_app --parallel 2`; expected: existing menu and application tests pass before the pairing-dialog change.
- [ ] Pass the recommended addresses in `RemoteServerOptions` and build a `QStringList` from `listen_addresses()` for the dialog body. Keep the server opt-in and preserve the existing token generation.
- [ ] Update main-window menu tests to assert both start actions and that local start remains loopback-only by default.
- [ ] Rebuild and run `ctest --test-dir build/windows-ucrt64-debug -R ui --output-on-failure`; expected: pass. Verify each formatted URL and the bearer token are visible during the final manual pairing check.
- [ ] Commit as `feat(ui): add explicit LAN pairing action`.

## Task 5: Publish the completed desktop API contract

**Files:**
- Modify: `../Shekinah/docs/remote-control.md`

- [ ] Document **Start Local Server** (loopback-only and default) and **Start LAN Server** (loopback plus discovered private IPv4) as separate opt-in actions; describe the URLs and token shown for the selected mode.
- [ ] Document `selected_item_cues` and live cue display fields without asset paths.
- [ ] State that `output_safety_locked` is read-only remotely, and retain the current server-side rejection behavior for protected clear/blackout commands.
- [ ] Preserve the existing API version and error shapes.
- [ ] Run `git diff --check` in `../Shekinah`; expected: no whitespace errors.
- [ ] Commit as `docs(remote): document LAN pairing contract`.

## Task 6: Define the TypeScript API model and HTTP client boundary

**Files:**
- Modify: `src/types/remote.ts` (add API types without removing the existing UI types in this commit)
- Create: `src/lib/remote-api.ts`
- Create: `src/lib/remote-api.test.ts`
- Modify: `package.json`

**Interfaces:**
- Define `RemoteApiState`, `RemoteCue`, `RemoteLiveCue`, `RemoteServiceOrderItem`, and the discriminated `RemoteCommand` union matching the C++ JSON contract.
- Define a `RemoteApiClient` interface; export its HTTP implementation plus `normalizeBaseUrl`.
- Keep URL health checks public and require bearer authorization for state and commands.
- Add `expected_revision` in the command request from the supplied current state revision.

```ts
export interface RemoteCue {
  id: string
  label: string
  summary: string
  number: number
}

export interface RemoteLiveCue {
  content_kind: 'song' | 'sermon' | 'media'
  content_id: string
  cue_id: string
  label: string
  summary: string
  number: number
}

export interface RemoteServiceOrderItem {
  id: string
  title: string
  content_kind: 'song' | 'sermon' | 'media'
  content_id: string
  slide_count: number
  is_live: boolean
}

export interface RemoteApiState {
  revision: number
  project_open: boolean
  project_title: string
  active_playlist_id: string | null
  service_order: RemoteServiceOrderItem[]
  selected_item_id: string | null
  selected_item_cues: RemoteCue[]
  program_mode: 'cue' | 'clear' | 'black'
  live_cue: RemoteLiveCue | null
  show_background: boolean
  show_text: boolean
  output_safety_locked: boolean
}

export type RemoteCommand =
  | { type: 'select_service_item'; service_order_item_id: string }
  | { type: 'take_live'; service_order_item_id: string; cue_id: string }
  | { type: 'previous' | 'next' | 'clear_screen' | 'clear_text_layer' | 'blackout' }
```

- [ ] First write Node built-in tests against a local HTTP fixture for health, bearer auth, state parsing, command revision envelopes, HTTP errors, and timeout behavior; run them and confirm they fail because the client does not exist.
- [ ] Add the API types and implement each request with JSON response parsing, bearer authorization only for state/commands, a five-second request timeout, and a typed error carrying HTTP status/code/message. Define an interface that can be implemented without UI dependencies.
- [ ] Add a bounded `npm test` script compatible with Node 22 in `.mise.toml`; run the tests and confirm they pass.
- [ ] Run `npm run typecheck`; expected: existing consumers remain unchanged and typecheck passes.
- [ ] Run `npm run build`; expected: API module compiles.
- [ ] Commit as `feat(remote): add typed Shekinah API client`.

## Task 7: Add a fixture client and API contract tests

**Files:**
- Create: `src/lib/fixture-remote-api.ts`
- Modify: `src/lib/remote-api.test.ts`

- [ ] Add a contract test for a fixture adapter implementing the same `RemoteApiClient` interface. Keep fixture state visibly isolated from production pairing.
- [ ] Implement the deterministic fixture adapter and run its tests, the HTTP client tests, and `npm run typecheck`; expected: both clients satisfy the shared interface.
- [ ] Commit as `test(remote): add fixture API adapter`.

## Task 8: Make pairing verify the server before accepting the session

**Files:**
- Modify: `src/features/pairing/PairingView.tsx`
- Modify: `src/features/pairing/session-context.tsx`
- Modify: `src/routes/index.tsx`

**Interfaces:**
- Change the provider's `connect(config)` to `Promise<RemoteApiState>`; it calls health, requires `api_version === 1`, fetches authenticated state, and resolves only on success.
- Change `PairingViewProps.onConnect` to return `Promise<void>`.
- Navigate to `/remote` only after `connect` resolves.
- Keep the successful config and initial snapshot in React state only; remove the current `sessionStorage` persistence in this same pairing change.

```ts
const verified = await verifyRemoteConnection(apiClient, config)
setSession(verified)
```

- [ ] Replace the mock timeout with the API handshake; verify the `shekinah` service identity before sending the token and show distinct, actionable messages for unreachable host, bad token (`401`), mismatched service, and unsupported API version.
- [ ] Keep the submit button busy until completion and keep the pairing form visible after failure.
- [ ] Initialize disconnected with blank credentials. On success, keep config and initial state in the provider's memory; on disconnect clear them. Do not read or write `sessionStorage`.
- [ ] Run `npm run typecheck` and `npm run build`; expected: both pass with the initial connection flow using real HTTP.
- [ ] Guard `/remote` until the verified in-memory session exists; Task 9 passes its config and initial state to the controller.
- [ ] Run `rg -n "sessionStorage|localStorage" src`; expected: no credential persistence remains.
- [ ] Commit as `feat(pairing): verify Shekinah and keep credentials in memory`.

## Task 9: Add authoritative polling and connection status

**Files:**
- Modify: `src/features/remote/use-remote-controller.ts`
- Modify: `src/features/remote/RemoteDashboard.tsx`
- Modify: `src/features/remote/RemoteHeader.tsx`
- Modify: `src/types/remote.ts`

**Interfaces:**
- Initialize controller data from the verified `RemoteApiState` passed by the session context through `useRemoteController(config, initialState)`.
- Poll `apiClient.fetchState(config)` every two seconds without overlapping requests; cancel pending work on unmount/disconnect.
- Expose `connectionStatus: 'connected' | 'reconnecting' | 'error'` and `connectionError: string | null`.

```ts
useEffect(() => {
  let active = true
  let timer: number
  const poll = async () => {
    try {
      const next = await apiClient.fetchState(config)
      if (active) setServerState((current) => next.revision >= current.revision ? next : current)
    } catch (error) {
      if (active) setConnectionError(toMessage(error))
    } finally {
      if (active) timer = window.setTimeout(poll, 2000)
    }
  }
  timer = window.setTimeout(poll, 2000)
  return () => { active = false; window.clearTimeout(timer) }
}, [config])
```

- [x] Replace `INITIAL_REMOTE_STATE`, `MOCK_SERVICE_ITEMS`, and `MOCK_CUES` initialization with the passed snapshot.
- [x] Pass the verified session's config and initial state from `/remote` into `RemoteDashboard`.
- [x] Add a two-second poll that replaces server-owned state atomically only when `next.revision >= current.revision`, and retains only local view state (selected cue ID, open drawer, active mobile panel).
- [x] On poll failure, preserve the last snapshot and show reconnecting/error status; do not mark stale data connected.
- [x] Wire the current controls to revision-checked API commands and keep output safety read-only.
- [x] Run `npm test`, `npm run typecheck`, `npm run build`, and `git diff --check`; all pass.
- [x] Commit as `feat(remote): synchronize live desktop state`.

## Task 10: Harden revision-checked command handling

**Files:**
- Modify: `src/features/remote/use-remote-controller.ts`
- Modify: `src/lib/remote-api.ts`

- [x] Expose pending command state and disable command controls while a request is in flight.
- [x] Verify command responses cannot overwrite a newer polled snapshot and that duplicate actions are ignored.
- [x] Add focused coverage for stale conflict refresh and ensure it never replays the failed command.
- [ ] Use the following request envelope so every mutation carries the revision used by the command handler:

```ts
const next = await apiClient.sendCommand(config, command, serverState.revision)
setServerState(next)
```

- [ ] Implement handlers using these exact API command values:

```ts
{ type: 'select_service_item', service_order_item_id: id }
{ type: 'take_live', service_order_item_id: selectedItem.id, cue_id: selectedCue.id }
{ type: 'previous' }
{ type: 'next' }
{ type: 'clear_screen' }
{ type: 'clear_text_layer' }
{ type: 'blackout' }
```

- [x] On HTTP `409`, fetch state once, replace the snapshot only if its revision is not older than the current revision, and show a stale-state toast; do not automatically replay the command.
- [x] On `401`, mark the connection invalid and provide a reconnect route. On `422` or `5xx`, show the server message and keep the last authoritative snapshot.
- [x] Run `npm test`, `npm run typecheck`, and `npm run build`; all pass.
- [x] Commit as `feat(remote): harden command recovery`.

## Task 11: Render actual service-order and selected cue data

**Files:**
- Modify: `src/features/remote/RemoteDashboard.tsx`
- Modify: `src/features/remote/ServiceOrderPanel.tsx`
- Modify: `src/features/remote/CueGrid.tsx`
- Modify: `src/types/remote.ts`

- [x] Map `state.service_order`, `state.selected_item_id`, and `state.selected_item_cues` into the current components; derive the active title from the selected item and live title from the `is_live` item.
- [x] When `project_open` is false, show “No project open” and disable item, cue, transport, and output actions; keep the authenticated connection active so the UI updates when a project opens.
- [x] Replace mock `PRESENTATION`/`BIBLE` assumptions with server `content_kind` values `song`, `sermon`, and `media`.
- [x] Render each cue's actual `label`, `summary`, and `number`. Preserve the local selected cue by cue ID across polling; if it disappears, select the live cue when it belongs to the selected item, otherwise index `0`.
- [x] Disable take-live when there is no selected item or cue, and disable selection while a command is pending.
- [x] Run `npm test`, `npm run typecheck`, and `npm run build`; all pass.
- [x] Commit as `feat(remote): render live service order and cues`.

## Task 12: Render authoritative program and transport state

**Files:**
- Modify: `src/features/remote/ProgramMonitor.tsx`
- Modify: `src/features/remote/TransportBar.tsx`
- Modify: `src/features/remote/RemoteDashboard.tsx`

- [x] Map `program_mode` values `cue`, `clear`, and `black`, `live_cue`, `show_background`, and `show_text` into the program monitor.
- [x] Show the actual live item's title and live cue label/summary when available; show a neutral “No cue live” state when `live_cue` is null.
- [x] Derive previous/next labels when the live cue belongs to the selected item's cue list. Keep both navigation actions available while a project is open because the current API does not report boundary flags; surface a server rejection without changing state.
- [x] Wire previous/next buttons to the API command handlers; remove optimistic local cue advancement.
- [x] Run `npm test`, `npm run typecheck`, and `npm run build`; all pass.
- [x] Commit as `feat(remote): display authoritative program state`.

## Task 13: Wire output actions and safety state

**Files:**
- Modify: `src/features/remote/OutputControls.tsx`
- Modify: `src/features/remote/RemoteHeader.tsx`
- Modify: `src/features/remote/RemoteDashboard.tsx`

- [x] Derive lock state from `output_safety_locked` and display it as a read-only Shekinah safety status. Do not add a remote lock button or command.
- [x] Wire clear screen, clear text layer, and blackout to their exact commands. Disable protected destructive controls when the server says the lock is active and still handle a server `422` response.
- [x] Restore output by sending `take_live` for the current live item/cue; do not emulate restoration by locally setting mode to `cue`.
- [x] Render “text hidden” when `program_mode === 'cue' && show_text === false`; do not map clear-text-layer to `program_mode: 'clear'`.
- [x] Run `npm test`, `npm run typecheck`, and `npm run build`; all pass.
- [x] Commit as `feat(remote): reflect output safety state`.

## Task 14: Add visible recoverable connection and command errors

**Files:**
- Modify: `src/features/remote/RemoteHeader.tsx`
- Modify: `src/features/remote/RemoteDashboard.tsx`

- [x] Show connected/reconnecting/error status with the latest server revision in the header.
- [x] Preserve the last known program state during temporary network loss and show a persistent reconnect action; send the user back to pairing after `401`.
- [x] Display API error messages for `409`, `422`, and `5xx` without changing the displayed state optimistically.
- [x] Run `npm test`, `npm run typecheck`, and `npm run build`; all pass.
- [x] Commit as `feat(remote): show connection and command errors`.

## Task 15: Remove frontend mock mode

**Files:**
- Modify: `src/features/pairing/PairingView.tsx`
- Modify: `src/features/remote/RemoteHeader.tsx`
- Modify: `src/features/remote/ServiceOrderPanel.tsx`
- Delete: `src/data/mock-service.ts` after `rg "mock-service|MOCK_|INITIAL_REMOTE_STATE" src` returns no consumers.

- [x] Remove the `FRONTEND MOCK`, mock mode footer, fabricated default URL/token, hard-coded project/service names, sample cues, and mock connection delay.
- [x] Remove the unused frontend fixture and mock-only model types.
- [x] Run `rg -n "mock-service|MOCK_|INITIAL_REMOTE_STATE|FRONTEND MOCK|Mock mode" src`; expected: no matches.
- [x] Run `npm test`, `npm run typecheck`, and `npm run build`; all pass.
- [x] Commit as `refactor(remote): remove frontend mock mode`.

## Task 16: Verify the complete integration

**Files:**
- No source changes unless a verification failure identifies a root cause.

- [x] Run remote checks:

```powershell
npm test
npm run typecheck
npm run build
```

Expected: both exit successfully.

- [x] From the main Shekinah repository, run targeted desktop tests after the API work:

```powershell
cmake --build --preset windows-ucrt64-debug --target shekinah_remote_tests shekinah_ui_tests --parallel 2
ctest --test-dir build/windows-ucrt64-debug -R "remote|ui" --output-on-failure
```

Expected: targeted CTest lanes pass.

- [x] From the main Shekinah repository, run the desktop CI gates in both configurations:

```powershell
cmake --build --preset windows-ucrt64-debug --target shekinah_app shekinah_all_tests --parallel 2
ctest --test-dir build/windows-ucrt64-debug --output-on-failure
cmake --build --preset windows-ucrt64-release --target shekinah_app shekinah_all_tests --parallel 2
ctest --test-dir build/windows-ucrt64-release --output-on-failure
cmake --build --preset windows-ucrt64-debug --target shekinah_hotspots --parallel 2
```

Expected: app builds, test suites, and source-quality target pass in each applicable lane. Keep each test execution under the repository's 110-second lane target; diagnose any first failing command before rerunning.

- [x] Remote checks passed: `npm test` (17/17), `npm run typecheck`, and `npm run build`.
- [x] Targeted desktop checks passed: remote/UI/app build targets compiled and CTest `-R "remote|ui"` passed 11/11.
- [x] Desktop debug and release app/test targets built. Full CTest passed in both configurations using two workers to keep each lane under 110 seconds: debug 328/328 in 76.49 seconds; release 328/328 in 75.96 seconds. An earlier serial debug invocation was stopped at 208/326 after exceeding the 110-second lane target; the final full suites passed without filtering.
- [x] Debug hotspot target completed. It reports four files over 500 LOC as advisory: `tests/media/audience_output_test.cpp`, `tests/ui/cue_grid_test.cpp`, `tests/ui/main_window_test.cpp`, and `tests/ui/project_session_output_test.cpp`.
- [ ] Manual same-Wi-Fi phone/tablet pairing and live-operation check is **unverified** in this session. The code and automated API/listener tests passed; a device run is still needed to confirm the full network path. Verify live state, item selection, take-live, previous/next, clear, blackout, restore, read-only safety-lock state, and connection-loss reporting.
- [x] `git diff --check` passed in both feature worktrees. The pre-existing `src/routeTree.gen.ts` change remains unstaged and untouched.
