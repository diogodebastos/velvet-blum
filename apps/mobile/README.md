# Velvet Blum mobile

Capacitor wrapper around the deployed PWA at https://velvet-blum.pages.dev. The native shell is a thin WebView — all features come from the web app.

## Architecture

```
Native shell (iOS/Android) → WebView → https://velvet-blum.pages.dev
```

The session cookie lives in the WebView's cookie jar — sign in once, stay signed in. No native auth code.

## Android

Already scaffolded. To build/run:

```sh
cd apps/mobile
pnpm exec cap open android      # opens Android Studio
# or
pnpm exec cap run android       # builds + installs on connected device/emulator
```

Requirements: Android Studio + JDK 17+. The current system has JDK 14 — upgrade if Gradle complains.

## iOS

Scaffold partially created (`apps/mobile/ios/App`). To finish:

```sh
# 1) install CocoaPods
sudo gem install cocoapods
# or: brew install cocoapods

# 2) repair Xcode if needed (the system reported plugin load failures)
sudo xcodebuild -runFirstLaunch

# 3) install pods
cd apps/mobile/ios/App && pod install

# 4) sync + open
cd ../.. && pnpm exec cap sync ios
pnpm exec cap open ios
```

Then archive + sign in Xcode for TestFlight.

## After web changes

The shell points at the live URL — no rebuild needed for web changes. Just deploy the web app and the mobile WebView picks it up on next launch.

## Going beyond a WebView wrapper

If/when native features are needed:

- **Push notifications**: `@capacitor/push-notifications` + APNs/FCM. Backend would store device tokens and post to APNs/FCM directly.
- **Native share sheet**: already added (`@capacitor/share`). Replace the `navigator.share` fallback in `lens/+page.svelte` with `Share.share()` when running native.
- **Magic links via Universal/App Links**: register `velvetblum.app` for iOS App Site Association and Android Digital Asset Links so magic-link emails open directly in the app instead of Safari/Chrome. Until that's wired, users sign in once via the WebView's cookie jar — not a great first-launch UX but works for everything after.
- **Offline shell**: Capacitor's WebView caches assets; the SvelteKit `service-worker` can do the rest if added.
- **Camera for compose**: `@capacitor/camera` to skip the file picker.

## Detecting native at runtime in the web app

```ts
import { Capacitor } from "@capacitor/core";
if (Capacitor.isNativePlatform()) { /* … */ }
```

But this only works if Capacitor JS is bundled into the *web* app, which it isn't (the shell loads the deployed URL). If you want native-aware behavior in the WebView, either:

1. Bundle Capacitor into `apps/web` and use `Capacitor.isNativePlatform()`
2. Inject a query string in `capacitor.config.ts` (`server.url: "https://velvet-blum.pages.dev?native=1"`) and read it in the web app

Option 2 is simpler for now.
