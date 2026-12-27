<img src="heshlynk/mark.svg" width="64" alt="Heshlynk">

# Heshlynk

A messenger for the web and Android. Write a message offline, schedule a time capsule, or turn a conversation into a shared checklist.

[**Open the web app**](https://heshlynk.heshlynk.workers.dev/) · [Android build](android/README.md) · [Technical guide](GUIDE.md) · [Domain migration](MIGRATION.md)

## Finding conversations

- Open **Catch up** from the inbox menu to see unread direct chats, drafts and Reply later together. Locked, hidden and archived chats are excluded. The desktop home screen shows up to three suggestions.
- Press Ctrl+K or Cmd+K in the inbox and type a name. Enter opens the first matching chat. Press Ctrl+F or Cmd+F inside a direct chat to search its history.
- Use the smile button to search emoji and insert one at the cursor. Select a reply quote to jump to the original if it is loaded.
- Open a group and tap search. Results come from decrypted messages on this device. **Search earlier** loads the previous page. No search query is sent to the server.

Deploy the Worker before the web assets. The new group client defers its read acknowledgment until a decrypted message is visible at the bottom of a focused conversation. Older clients continue to use the previous behavior. No new database migration, secret or Android build is required for this update.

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

## Android 2.5 (build 25)

Install the [signed APK](android/Heshlynk.apk) over 2.4. In Settings → Notifications, tap **Test background ring** and lock the phone. The server sends a one-time test to that installation after six seconds. It creates no call history. The Android shell uses an origin-checked WebMessagePort. The Sound menu lists available routes. Android 12 and later use communication devices. Older phones use speakerphone, wired priority and Bluetooth SCO. A route reset cancels unfinished switches at hangup.

Voice calls use a microphone foreground service and can turn off the screen at the earpiece on supported phones. Video adds the camera service type and system picture-in-picture for connected calls. See [Android setup and device tests](android/README.md).

## Contact verification and reports

New contact links and My QR carry the username and full base64url SHA-256 fingerprint of the encoded public key. Legacy codes still allow contact requests. Compare in person before confirming a live scan. A camera cannot distinguish the real owner's screen from a forwarded screenshot. Verification is stored with the encrypted local pin and does not transfer to a replacement key or a new device.

Apply `drizzle/0018_abuse_reports.sql` after 0017 before deploying the Worker. No additional secrets or packages are required. The draft notice is at `/privacy.html`.

Use the private D1 console to review reports. Limit database access to authorized reviewers. The last three fields are empty unless the reporter opted in. The server checks the message reference and author, but the plaintext is supplied by the reporter and cannot be authenticated as an exact transcript. Review it as an allegation. Account deletion removes reports submitted by that account. Reports from others may remain.

```sql
SELECT id, datetime(created / 1000, 'unixepoch') AS reported_utc,
       reporter, kind, target, reason, note, message_id, message_author, message_text
FROM abuse_reports
ORDER BY id DESC LIMIT 50;
```
