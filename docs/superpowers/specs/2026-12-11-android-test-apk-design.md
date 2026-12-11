# Android Test APK Deployment Design

## Goal

Prepare Shekinah Remote to produce an installable Android debug APK for manual sideloading on a phone. Keep the existing web application and app identity intact.

## Current state

- The web app uses Capacitor 9.1.1 core and CLI, but does not include `@capacitor/android` or a tracked Android project.
- `.gitignore` excludes `android/` and `ios/`.
- The Capacitor app ID is `org.shekinah.remote`, the app name is `Shekinah Remote`, and the config enables cleartext traffic for the existing LAN HTTP pairing flow.
- Pairing verifies the desktop service with an HTTP request immediately after the user submits the pairing form. There is no Android 17 local-network permission declaration or runtime request.
- The project has typecheck, unit-test, production-build, and Capacitor sync scripts; no GitHub Actions workflow is present.
- The current machine has Android Studio 2026.1.1 and its JDK, but no Android SDK path was found. Capacitor's current setup guide specifies Android Studio 2026.1.4 or newer and an installed SDK.

## Approaches considered

1. **Track a reproducible Android project and build a debug APK.** Add the Capacitor Android platform, retain its native project in Git, handle Android 17 local-network permission, and provide a repeatable debug build command. This is selected because it produces a reviewable, reproducible APK without release-signing setup.
2. **Generate Android locally and keep the project ignored.** This avoids native project files in Git, but makes permissions, icons, and builds dependent on machine-local generated state.
3. **Prepare a signed store release.** This includes release signing and an AAB or release APK, but requires keystore ownership and store-release decisions beyond the requested manual test install.

## Design

### Android project and build

- Add `@capacitor/android` on the same Capacitor 9.1.x line as the existing core and CLI dependencies.
- Generate and track the Android project. Stop ignoring `android/` while continuing to ignore `ios/`.
- Preserve app ID `org.shekinah.remote` and display name `Shekinah Remote`.
- Add a cross-platform `npm run cap:android:debug` command that builds the web bundle, syncs Capacitor Android assets, and invokes the Gradle wrapper's `assembleDebug` task.
- The command produces `android/app/build/outputs/apk/debug/app-debug.apk`, signed with Android's local debug key so it can be installed directly. Do not add release keystore configuration or a Play Store bundle in this scope.
- Add concise Android build and manual installation instructions, including SDK setup, the APK output path, and `adb install -r` as an optional USB installation method.

### LAN permission and connection flow

- Capacitor 9 targets Android 17/API 37. Declare `android.permission.ACCESS_LOCAL_NETWORK` in the Android manifest.
- Add a small native Capacitor permission bridge that can check and request this permission on Android 17+. On Android 16 and earlier, return granted without showing a permission prompt.
- Request permission only after the user submits the pairing form and before the first health request. If access is denied, do not send a pairing request; show a clear message that LAN access is needed and can be enabled in Android app settings.
- Keep the current `http`/`https` pairing URL validation and cleartext setting because the desktop LAN server currently supports plain HTTP. Document that HTTP does not encrypt the bearer token and should be used only on a trusted LAN; HTTPS remains supported when configured by the server.

### Launcher icon

- Add Android adaptive launcher icon resources based on the existing Shekinah Remote mark: a teal ring and three points on the app's dark background.
- Keep icon resources vector-based where practical; do not add a separate image-generation dependency or change the web logo.

## Scope exclusions

- No Play Store publication, AAB, release signing key, or CI release pipeline.
- No iOS platform work, pairing protocol changes, token persistence, or unrelated UI redesign.
- Preserve the pre-existing worktree modification to `src/routeTree.gen.ts` without staging or editing it.

## Acceptance criteria

1. A clean checkout can install dependencies, generate/sync Android assets, and run the documented debug build command when Android Studio/JDK and API 37 SDK packages are installed.
2. The build command emits a debug APK at the documented path with application ID `org.shekinah.remote` and app name `Shekinah Remote`.
3. On Android 17, the first pairing attempt requests local-network access before making the health request; denial prevents the request and gives the user a useful next step.
4. On Android 16 and earlier, pairing continues without a local-network permission prompt.
5. The generated APK can be installed manually on a device, and the app can reach a Shekinah desktop server on the same LAN using the existing pairing flow.
6. Existing web typecheck, unit tests, and production build continue to pass.

## Verification

- Run `npm run typecheck`, `npm test`, and `npm run build`.
- Run Capacitor Android sync and the Android Gradle `assembleDebug` task.
- Inspect the resulting APK's application ID, target SDK, manifest permissions, and signing status.
- If no SDK is available in the build environment, report that limitation separately from source-level checks and provide the exact Android SDK setup needed to build the artifact.

## References

- [Capacitor Android configuration](https://capacitorjs.com/docs/android/configuration)
- [Capacitor environment setup](https://capacitorjs.com/docs/getting-started/environment-setup)
- [Android local network permission](https://developer.android.com/privacy-and-security/local-network-permission)
