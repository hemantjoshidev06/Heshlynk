<img src="heshlynk/mark.svg" width="64" alt="Heshlynk">

# Heshlynk

**A private messenger for web and Android, built for conversations that outlast a bad connection.**

[Open Heshlynk](https://heshlynk.heshlynk.workers.dev/) · [Download Android 3.1](https://heshlynk.heshlynk.workers.dev/Heshlynk.apk?v=31) · [Privacy](https://heshlynk.heshlynk.workers.dev/privacy.html) · [Beta checks](BETA.md)

## Try it with a friend

1. Add each other by username or scan **My QR** in person to verify a contact’s key.
2. Switch on airplane mode, send a text, then reconnect. Check the outbox and delivery ticks on both phones.
3. Add a third person to a group. Long-press a message and choose **Add to Board** to turn it into a shared deadline, note or announcement.
4. Enable notifications, lock one phone and send another group message. Try **Mute group** and repeat.

You can also schedule a time capsule, switch on local translation for a single chat or move a video call into a floating window.

## What stays private

Direct and group messages and shared files are encrypted on the device. The server handles account details, delivery metadata and group membership. The current design has no forward secrecy. Protect your recovery key and verify contacts in person.

Group alerts carry a wake signal. The device checks for eligible messages without sending chat text to Firebase. Assistant prompts, Help requests and material you explicitly include in reports are separate from encrypted chats. Save important attachments locally because server copies are temporary.

## Run a local preview

Use Node.js 24 or newer. The web build needs no package installation.

```sh
node assemble.mjs
node preview.mjs
```

Open [127.0.0.1:8794](http://127.0.0.1:8794/) in two separate browser profiles. Local accounts use SQLite. To include the real offline translation checks, download the model files before running the suite.

```sh
node prepare-languages.mjs
node --test *checks.mjs
node verify-large.mjs
```

The large-file check exercises 500 MiB transfers. Run it on a machine with enough free disk space and memory.

## Build and deploy

| Area | Start here |
| --- | --- |
| Browser | [Client](heshlynk/) · [Local encryption](heshlynk/crypto.js) · [Live updates](heshlynk/live.js) |
| Backend | [Worker](worker/heshlynk.js) · [Group alerts](worker/group-alerts.js) · [D1 migrations](drizzle/) |
| Android | [Build and signing](android/README.md) · [Firebase module](android/fcm/) |
| Operations | [Setup guide](GUIDE.md) · [Email](EMAIL-SETUP.md) · [Configuration](.env.example) · [Domain migration](MIGRATION.md) |

**Upgrading from v79.** Back up D1 and apply [0023](drizzle/0023_group_alerts.sql) once after 0022. Deploy the private Worker before the matching client. Follow the [Android group notification instructions](android/README.md#group-notifications) to create the signed 3.1 build. Run `node assemble.mjs --fcm` to package that verified release. Plain `node assemble.mjs` retains the legacy 2.9 APK for development.

Keep credentials, private keys, device data and production configuration outside Git. Check the [beta limits](BETA.md) before inviting people.

[Release history](CHANGELOG.md) · [Third-party notices](THIRD-PARTY.md)
