<img src="heshlynk/mark.svg" width="64" alt="Heshlynk">

# Heshlynk

A messenger for the web and Android. Write a message offline, schedule a time capsule, or turn a conversation into a shared checklist.

[**Open the web app**](https://heshlynk.heshlynk.workers.dev/) · [Android build](android/README.md) · [Technical guide](GUIDE.md) · [Domain migration](MIGRATION.md)

## What happens when the network drops?

The outbox saves pending messages on the sending device. When connectivity returns, it retries with the same message ID to prevent duplicates. The recipient can read the message once it reaches the server and their device reconnects.

| Feature | How it works |
| --- | --- |
| Private chats | Clients encrypt messages and attachments. Key changes require confirmation. |
| Photos | Supported images up to 5 MiB keep their original bytes unless edited. Original files can include location metadata. |
| Calls | WebRTC audio and video with optional TURN relay, a movable mini window and Android audio routing. |
| Shared activities | Collaborative checklists, scheduled messages and Ink Relay, a two-player drawing game. |

## Run locally

Use **Node.js 24 or later**. The web build needs no package installation.

```sh
node assemble.mjs
node --test *checks.mjs
node preview.mjs
```

Open [localhost on port 8794](http://127.0.0.1:8794/). The preview uses local SQLite. For a two-account test, open a second browser profile.

## Privacy and limits

The server handles account details, contacts, delivery metadata and reactions. Message encryption does not provide forward secrecy. The optional online assistant is separate from encrypted chats. Attachments are temporary on the server, so save important files on your device.

## Explore the code

- [Web client](heshlynk/) and [cryptography](heshlynk/crypto.js)
- [Worker API](worker/heshlynk.js) and [database migrations](drizzle/)
- [Android shell](android/) and [tests](checks.mjs)

Keep deployment credentials and signing keys outside the repository. See the [configuration template](.env.example) and [third-party notices](THIRD-PARTY.md).

## Android 2.4 (build 24)

Install the [signed APK](android/Heshlynk.apk) over 2.3. The Android shell uses an origin-checked WebMessagePort. The Sound menu lists available routes. Android 12 and later use communication devices. Older phones use speakerphone, wired priority and Bluetooth SCO. A route reset cancels unfinished switches at hangup.

Voice calls use a microphone foreground service and can turn off the screen at the earpiece on supported phones. Video adds the camera service type and system picture-in-picture for connected calls. See [Android setup and device tests](android/README.md).
