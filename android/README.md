# Heshlynk on Android

## Local startup and Gallery

The 3.2 Java shell serves packaged UI files under the existing HTTPS origin. The build copies only public client resources and applies the site CSP. Calls and chat use the same services. New client code for the installed Android app requires an APK update. Use **Settings → App updates**.

Select up to ten pictures in Gallery, choose Share → Heshlynk, and review each recipient and photo before tapping Send. JPEG, PNG, WebP and GIF are supported. The activity accepts temporary read grants only. Five-minute, single-use local tickets keep the original provider URI out of the page. Locked and hidden contacts are excluded from the picker.

## Group notifications

The Firebase build is **3.2 (32)**. It shares the existing WebView, call, update and direct-message code. Only this optional Android build uses Gradle and Firebase Messaging. The existing PowerShell build remains available without Firebase. Android 2.9 does not have the group notification receiver.

1. In the [Firebase console](https://console.firebase.google.com/), use the same project for both steps below. Register the Android package `app.heshlynk.messenger`. Save its **Android client** configuration at `android/fcm/google-services.json`. See [Android setup](https://firebase.google.com/docs/cloud-messaging/android/client). No Analytics, Firebase database or storage is required.
2. Enable the **Firebase Cloud Messaging API (HTTP v1)**. Use a dedicated service account with permission `cloudmessaging.messages.create` in that project. Store the full service account JSON as the **FCM_SERVICE_ACCOUNT** secret on the private API Worker. Do not upload this credential to the browser, APK, repository or chat. See [HTTP v1 authorization](https://firebase.google.com/docs/cloud-messaging/send/v1-api) and [installation IDs](https://firebase.google.com/docs/cloud-messaging/migrate/tokens-to-fids). The server obtains short-lived access tokens. Web Push uses existing VAPID instead.
3. Apply D1 migration 0023 and deploy the updated Worker first. Use JDK 17, Gradle 8.11.1 and Android SDK 35 with build tools 35.0.0. Set ANDROID_HOME. From the project root run `gradle -p android/fcm compileReleaseJavaWithJavac` to check the sources. Release packaging requires your Android client configuration.
4. Use the existing signing keystore and the same local HESHLYNK_KEY_PASS procedure as the previous build. Run `./android/fcm/release.ps1 -Store <existing-keystore-path>` in PowerShell. Optionally pass the path to gradle.bat using -Gradle. The script checks the signer against assetlinks.json and verifies the package and version. It also uses the JDK jar tool and Android dexdump to verify that every shell component is present in the signed APK. It does not generate keys. Run `node assemble.mjs --fcm` to include the verified APK and its update metadata, then publish that build. Plain `node assemble.mjs` continues to use the bundled legacy release.
5. Install over 2.9 or 3.0 on a phone with Google Play services. Allow notifications and leave Heshlynk in the background with the screen locked. Send a group message, then a group photo. Each should show only a generic notification. Check muted and unmuted groups, overnight quiet hours, sound off, disabled alerts, direct previews and an incoming call. Test the browser with its window closed. Confirm opening a group on another device prevents stale alerts. Android force-stop and browser push restrictions can prevent background delivery.

The Firebase service receives a data-only wake, never a notification containing chat content. It checks the scoped alert subscription before showing anything. Revoking the subscription clears its Firebase installation ID and pending alerts. If the API Worker lacks the secret or Firebase rejects a send, the existing native stream can still wake build 32. A successful provider response does not guarantee device delivery.

Build 29 adds immersive Ink Relay through the origin-checked WebMessagePort. It uses WindowInsetsController on Android 11+ and immersive sticky flags on older devices. System bars return when you exit the game, leave full screen, switch apps or unload the page. No new permissions. Install over 2.8 using the same signing certificate.

On two phones, try a match in portrait and landscape, open the chat keyboard, send a message and a separate guess, swipe in system bars, switch apps and return, then leave the match. Test multi-select with sent and received documents. Verify **Save to device** from a long press and check auto-save with both categories on and off.

Build 28 adds optional saving through Android MediaStore on Android 10 and later. Enable each category on this device in Settings → Storage → Auto-save to phone. Check the Heshlynk folders in Pictures (JPEG, PNG, GIF, WebP, AVIF, BMP), Movies (MP4, WebM) and Download (PDF, TXT, DOCX, XLSX, PPTX, ZIP). No broad storage permission is needed. Other formats and older phones can use the manual file picker.

Test on two phones with new incoming direct and group attachments. Reopen the chats and check that each file appears only once. Compare the saved bytes with the original. Confirm that turning off a category stops further automatic copies. Check that locked, hidden, view-once and expiring messages are skipped. Files saved outside Heshlynk must be deleted separately.

Build 26 adds the origin-checked translation bridge and Indonesian notification and update labels. On Android 12+ it requests an on-device translator from the system for the selected language pair. Unsupported devices keep normal chat working. A model may need installing before first use. Test a supported pair, an unavailable pair and the original-text toggle on two devices. Build with the existing signing key before running the web assembly step.

The [public installer](https://heshlynk.heshlynk.workers.dev/Heshlynk.apk?v=32) is Android 3.2 (32) for app.heshlynk.messenger. The repository file android/Heshlynk.apk is the legacy version 2.9 (29). The new layout extends behind system bars on Android 11 and newer. Earlier Android versions use theme-matched bar colors. The APK serves its local client at the existing HTTPS origin inside Android System WebView. The API, signed updates and optional language packs still use the network. A deliberate tap on an external HTTP link can open another app. Connection failures present a retry button. The app needs an up-to-date Android System WebView.

The WebView has its own session, so sign in once with your existing email or username and password. Contact and message history syncs from the same server. Earlier browser-only attachments, drafts, wallpapers, app lock, notes and settings stored on the device are still in the previous browser. For older media use Back up this chat in that browser and Open encrypted backup in the app. Do not clear the browser's storage. An exported backup opens separately.

The launcher requests microphone and camera permissions when needed for voice messages and calls. Uploads and exports use the Android document picker. No broad file access is requested. Browser-based Google sign-in is unavailable inside the WebView.

## Cloudflare transition

Build 23 opens https://heshlynk.heshlynk.workers.dev/ directly. The system notification service and package updater use the same HTTPS origin. Keep the original release feed available to older builds. The audio bridge checks the exact origin for each build.

Before updating from 2.2 or earlier, finish queued sends, save drafts, download important files and use Back up this chat. WebView storage is separate for each website. After the upgrade sign in again, re-enable notifications, set up the PIN, hidden chats and locks again and recheck contact security codes. Server history remains in the same account. The update does not transfer local credentials or device-only files between websites.

## Updates

For the current version open Settings → App updates → Check now → Update Heshlynk. Android may ask to review permission for Heshlynk to request installs. The [system package installer](https://developer.android.com/reference/android/content/pm/PackageInstaller) asks you to confirm the update. Canceling leaves the current version installed. No file manager, storage permission or browser is needed after 1.8.

The installer fetches only the fixed HTTPS release metadata and APK, with no redirects. It checks the length, SHA-256 digest, app ID, higher version code, version name and signing identity before staging a private Android installation session. Never rotate the signing certificate on this feed. Build the signed APK first and then run assemble.mjs to regenerate release.json. Keep versionCode strictly increasing. The app reports the installed Android version automatically.

For a local download check with JDK 17, compile ReleaseFile.java and tests/ReleaseFileTest.java into a temporary class directory, then run app.heshlynk.messenger.ReleaseFileTest with Heshlynk.apk as the first argument.

## Background alerts

On Android 8+, **Settings → Notifications → Delivery status** opens the single Android channel for the ongoing listener. You can also expand its notice and tap **Manage this notice**. Disable only that channel to hide the notice. Keep Messages and Incoming calls enabled. Android 12+ users can try **Settings → Automatic translation → Android language packs** when the system provides a language manager.

Open Settings → Notifications and select **Message notifications** or **Call ringtone**. Allow notifications when prompted. Android 8 and newer use separate [notification channels](https://developer.android.com/develop/ui/compose/notifications/channels). On Android 7 the Sound screen is device-wide. App-level notification permission, channel importance, Android Do Not Disturb, battery restrictions and chat mutes still apply. Reopen the app after a force-stop. After an update or reboot Android can restart opted-in delivery after unlock. [Doze](https://developer.android.com/training/monitoring-device-state/doze-standby) can suspend the network. Direct alerts and calls use the foreground listener. Version 3.1 includes FCM for group alerts and keeps the listener as a fallback.

On build 25 or later, tap **Test background ring** and lock the phone within six seconds. Expect a short ringtone and a test notification. The check uses the same server, device proof, background listener and ringtone player as incoming calls. A new real alert supersedes the check. Repeat on Wi-Fi and mobile data. For a real call, check remote cancel, answer, decline and caller hangup. Confirm vibration-only, mute and quiet hours remain silent.

The user-enabled [remote messaging foreground service](https://developer.android.com/develop/background-work/services/fgs/service-types#remote-messaging) follows live incoming calls even if the wake marker is stale. Android 12 and newer use [CallStyle](https://developer.android.com/reference/android/app/Notification.CallStyle). Older versions use action buttons. Answer opens Heshlynk for the matching live call and still requires app unlock and microphone or camera permission. Decline has a short-lived effect on that specific incoming call. A scoped device proof can decline a matching incoming call while ringing, fetch alert packets and acknowledge delivery. An opted-in Android receiver can also register its Firebase installation and check eligible group alert counts. It cannot answer, retrieve chat history or mark a message read.

Updated senders seal a short excerpt using a distinct HKDF notification key. The excerpt is bound to its sender, recipient, nonce and original ciphertext. The Worker stores this sealed excerpt only in the temporary delivery queue. The Android receiver keeps eligible local names and notification keys in a directory encrypted by [Android Keystore](https://developer.android.com/privacy-and-security/keystore). The service has no app session or chat decryption key. A PIN disables the preview directory. Locked phones receive generic alerts. View-once, expiring, edited and older messages omit text. Android controls how notifications appear on the lock screen. The web app uses generic browser alerts.

## Android 2.2 calls

Open **Sound** during an answered call. The three asynchronous methods on HeshlynkAudio use the existing origin-bound channel. listRoutes() resolves to a JSON string of id and label records. setRoute(id) rejects invalid or unavailable selections. reset() cancels pending selections and releases routing, audio mode and proximity resources at hangup. The independent call:end message also stops the foreground service and disables PiP. Versions 2.2 and 2.3 rely on call:end for cleanup. The activity checks the current page and channel before handling commands. No Bluetooth names or addresses are sent. Android 12+ uses [communication devices](https://developer.android.com/reference/android/media/AudioManager#setCommunicationDevice(android.media.AudioDeviceInfo)). Nearby devices permission is requested only if the platform denies the audio operation for lack of Bluetooth access.

On Android 7–11 the speakerphone switch selects loudspeaker or system default. A wired headset takes priority over the earpiece. Bluetooth uses [SCO](https://developer.android.com/reference/android/media/AudioManager#startBluetoothSco()) with a connected broadcast and a seven-second timeout. Individual headset selection depends on Android on these versions. The [proximity lock](https://developer.android.com/reference/android/os/PowerManager#PROXIMITY_SCREEN_OFF_WAKE_LOCK) is limited to voice calls on the earpiece on supported devices.

After capture permission, a separate [foreground service](https://developer.android.com/develop/background-work/services/fgs/service-types) keeps microphone and, for video, camera access during multitasking. The WebView still owns the WebRTC connection. Force-stopping, killing the renderer or removing the task can end calls. Connected video calls use [system picture-in-picture](https://developer.android.com/develop/ui/views/picture-in-picture) on supported Android 8+ devices with permission. Android 12+ uses automatic entry. The compact layout hides chat and controls. A minimized private call keeps its avatar until Peek.

Test both directions on two phones. Try wired and Bluetooth connect, disconnect, denied permission, earpiece proximity and speaker. Press Home during voice and video, check two-way audio, PiP and return, then hang up remotely. Check the microphone indicator and ongoing notification disappear. Repeat with the notification Answer and Decline actions and verify message previews, quiet hours and custom ringtones.

## Build a release

For Android 3.2 follow [Group notifications](#group-notifications). The instructions below build the legacy shell without Firebase.

1. Install a JDK 17 and the Android SDK platform 35 and Windows build tools 35.0.0. Set JAVA_HOME, add the JDK bin to PATH and set ANDROID_HOME. Use a developer-owned Android signing keystore outside the repository, with alias heshlynk. Keep the same signing key for future updates. Back it up securely.
2. For a new origin, update the fixed host in Launcher.java. Choose a unique application ID for an independent build. Update the manifest, Java package, asset links and checks together. Increase versionCode for updates.
3. Set the process variable HESHLYNK_KEY_PASS from your secure credential store. The release command in PowerShell is `./android/build.ps1 -Store 'C:\path\to\release.p12'`. The script compiles the activity using the Android SDK, signs and verifies the APK, and checks the public certificate fingerprint against assetlinks.json. For a new independent package, replace the expected fingerprint with the new key's value. No private signing material belongs in the project or ZIP.
4. Run `node assemble.mjs` from the repository root. The published origin should serve /.well-known/assetlinks.json over HTTPS without redirects. The signed file is at /Heshlynk.apk. For an independent review use [apksigner verify](https://developer.android.com/tools/apksigner) with --verbose --print-certs. Verify the fingerprint against the expected release key.

The legacy launcher has no external Android library dependencies. The Firebase variant adds the Messaging SDK in its own module.
