# Android Debug APK

## Requirements

- Node.js 24 or newer (`mise install` reads `.mise.toml`).
- Git LFS installed and initialized (`git lfs install`); after checkout, run `git lfs pull` so the Gradle wrapper JAR and native image resources are present.
- Android Studio 2026.1.4 or newer.
- Android SDK Platform 37 and Android SDK Platform-Tools. Android Gradle Plugin 9.4.1 selects Android SDK Build-Tools 36.0.0 automatically.
- Android Studio's bundled JDK 21 for command-line Gradle builds. If Android Studio uses a different JDK path, select its bundled JDK in Android Studio's Gradle JDK setting.

## Build

Run `git lfs pull`, `npm ci`, then `npm run cap:android:debug` from the repository root.

The installable debug APK is `android/app/build/outputs/apk/debug/app-debug.apk`. The build uses the local Android debug key and is for testing/sideloading, not Play Store publication.

## Install on a phone

Copy `app-debug.apk` to the phone, open it, and allow installation from that file source when Android asks. For USB installation with Android Platform-Tools, enable USB debugging and run `adb install -r android/app/build/outputs/apk/debug/app-debug.apk`.

On Android 17, tap Connect and allow Shekinah Remote's Nearby devices permission before pairing. If it was denied, enable it in Settings > Apps > Shekinah Remote > Permissions > Nearby devices, then retry.

## LAN connection security

Both devices must be on the same trusted LAN. The desktop's plain HTTP pairing mode sends the bearer token without TLS encryption; use HTTPS when the server is configured for it and avoid untrusted networks.
