# Heshlynk release history

Earlier entries describe the settings and versions available at the time. See the [current setup guide](GUIDE.md) and [deployment checks](BETA.md) for this release.

## v82 · Android 3.2 and installed web apps

- Start Android with the signed local interface. Receive images from Gallery, choose a chat or group, and review before sending.
- Show an immediate read state, reuse one recent ordinary text thread in memory, and overlap first sync with local startup.
- Prepare incoming calls before unrelated previews. Add direct earpiece and speaker shortcuts on supported Android hardware.
- Animate inbox movement and incoming calls with reduced-motion support. Show install guidance for iPhone, iPad, Windows and Linux.
- No new migrations or secrets for this upgrade from 3.1.

## v81 · Android startup repair (3.1)

- Install 3.1 over 3.0 with the same signing certificate. Leave the existing installation and its local storage in place.
- Package the shared shell and Firebase classes together. Check every Android entry point in the signed APK before generating update metadata. This fixes the missing GroupPushApp crash before the launcher opened.
- No database migration or new server settings are required for this repair.

## v80 · Group notifications and Android 3.0

Apply [0023_group_alerts.sql](drizzle/0023_group_alerts.sql) after 0022 before updating the API Worker. This adds a personal group mute, an Android installation ID and an expiring per-device queue of post references. Back up D1 before applying the migration. Deploy the updated API Worker and the browser bundle together. Keep the existing VAPID keys, HTTPS origin and bindings.

- Enable notifications on each receiving device. Use **Group settings → Mute group** to silence one group on all your devices. Muting a contact also silences that person's group posts. Invited members receive alerts only after joining. Quiet hours suppress new alerts. Turning off sound keeps alerts silent.
- Browsers use the existing Web Push subscription. Android build 30 supports Firebase Cloud Messaging (FCM) and the native delivery stream as a fallback. Follow [Android group alert setup](android/README.md#group-notifications). The production secret belongs to the API Worker, including its HeshHub binding. No browser API key or CSP change is needed.
- A push carries no chat text, attachment, group name or sender name. The receiving device uses its limited alert credential to check eligibility again. The server counts pending eligible posts without decrypting messages, marking them read or acknowledging files. Android and web delivery can be delayed by network access, OS restrictions or browser policies.
- Run `node assemble.mjs` then `node --test *checks.mjs`. The notification tests use real SQLite and the assembled Worker with simulated push services. `node verify-large.mjs` additionally checks synthetic 500 MiB transfers and cleanup.

## v79 · Delivery and call reliability

- The Android test alert now wakes the receiver after its marker is saved. Browser push runs independently so a slow push endpoint cannot delay an Android device.
- The caller subscribes before rechecking the call status. Answer and decline wake the status check. A bounded check still runs if the notification is missed. Brief failures retrieving an encrypted answer are retried without starting another call.
- Newly scheduled messages get a Durable Object alarm. It stores a message ID, due time and service origin. At delivery the server checks the live row, membership, blocking, visibility, expiry and notification preferences. Cancellation deletes the message, so an alarm left behind has no message to deliver. Older scheduled messages remain available through normal sync.
- Forward the **X-Hesh-Transfer** header with value **1** through a custom gateway. It moves media conversion to the existing private HUB binding. Session, membership, file and rate checks still apply. Download retries keep completed chunks and stop on authorization or expiry errors.
- The beta uses the existing SQLite-backed HUB binding and Android 2.9. No new D1 migration, key or paid service is required. Run `node assemble.mjs` and `node --test *checks.mjs` before publishing. The local 500-stream regression test simulates socket transport.

## v78 · Sign-in and live updates

Verified members can sign in by username or email and password. Password reset works with a signed-in device and email code, or a saved recovery key on a new device. See [email setup](EMAIL-SETUP.md) for opt-in key-only recovery and risk challenges. The Gmail relay can send codes without a custom domain.

Set the public build variable **HESH_SUPPORT_EMAIL** before running `node assemble.mjs`. The address is embedded in the English and Indonesian privacy pages. Without it the pages direct users to Settings → Help. Check provider names before deploying on different infrastructure.

### Deployment

- No D1 schema changes after 0022. The existing Android 2.9 shell reads the streamed alert response without an APK change.
- Configure **LOGIN_REQUIRE_CODE=0** on the account Worker. Apply the **HUB** binding and **live-v1** SQLite-backed Durable Object migration in [wrangler.example.toml](wrangler.example.toml) on that Worker only. Keep it accessible through the existing private service binding. Deploy the account Worker before the web bundle. When forwarding a response with `X-Hesh-Listen: 1`, stream its body unchanged and preserve identity encoding and no-transform.
- HeshHub uses the original server password derivation in an isolated request with its own CPU budget. Authenticated connections carry wake hints, while existing authorized history queries fetch messages. Hints carry no text or file bytes. Session tokens stay in request headers. The Android stream delivers whitespace heartbeats before its usual JSON alert. The existing poll path handles unsupported environments. Removing the HUB binding disables both optimizations. Preserve the migration history.
- Keep the beta small. [Workers Free](https://developers.cloudflare.com/workers/platform/limits/) allows 100,000 dynamic requests per day and 10 ms of CPU per request. [Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing/) have separate request and duration quotas. [D1](https://developers.cloudflare.com/d1/platform/pricing/) permits 5 million rows read and 100,000 written per day. Monitor each dashboard and pause invitations before reaching a limit. A burst of 500 local connections says little about a full day of traffic. There is no automatic plan upgrade in this release.
- Heshlynk budgets 60 sign-up and 30 existing-account emails per day by default. [Consumer Apps Script](https://developers.google.com/apps-script/guides/services/quotas) allows 100 recipients per day, shared with other scripts. Use staged invitations. Leave TURN unset for zero billing exposure. Some carrier or restricted networks require a relay.
- Before expanding, test a new mailbox on two phones, password login twice, both recovery methods and session revocation. Send files including a large attachment, reconnect after airplane mode, verify group edits and receipts, and test incoming calls on the lock screen in both Wi-Fi and mobile data directions. Check [Android developer verification](https://developer.android.com/developer-verification) before distribution.

## v77 · Help and account review

Open **Settings → Help** to start a conversation with the owner or follow a reply. The owner can read the submitted text and username. Keep secrets out of requests. A report includes the selected reason, any note and only an excerpt the reporter chooses to submit. Treat excerpts as unverified.

Apply **drizzle/0022_support.sql** after 0021, then deploy the API before the web assets. Set Worker secrets **OWNER_ID** to the owner's immutable member ID and **OWNER_KEY_HASH** to the unpadded base64url SHA-256 digest of an independent, randomly generated 32-byte key encoded as base64url text. Hash the text. Keep the key offline and out of the repo. Rotating the hash revokes inbox grants. With the owner account, open **Settings → Owner inbox** and unlock per session. Use **Lock owner inbox** when finished. Unread reports and support updates appear above All chats on the next sync. Alerts are in-app only.

**Reports** lets you review, resolve, or restrict the reported user for 1–365 days or permanently. A group report requires an attached message with an identifiable author to restrict anyone. A ban signs out the account on all devices. **Bans** lists active restrictions and lets you lift them. Expiry permits a new sign-in. The moderation log stores the action, account, report number and time.

See [email setup](EMAIL-SETUP.md) for the Gmail and Resend options. No Android package change is required for this release.

A messenger for the web and Android. Write a message offline, schedule a time capsule, or turn a conversation into a shared checklist.

[**Open the web app**](https://heshlynk.heshlynk.workers.dev/) · [Android build](android/README.md) · [Technical guide](GUIDE.md) · [Domain migration](MIGRATION.md)

## v76 · Sign-up and everyday chat

Create an account in two steps. Preview your display name and username, then set your password and enter the emailed code. Going back to edit your profile keeps your entries in the current form. Public sign-up still requires working email delivery.

Direct chats and groups check a shared on-device phrase list before loading a translation model. It covers English, Indonesian, Hindi (including Roman Hindi), German and Spanish. Exact spellings take priority, followed by shortened repeats and then a single edit in a longer word. Ambiguous matches and unlisted one- or two-word messages stay unchanged. Longer messages still use the selected on-device translator. No APK rebuild or database changes are required.

## v75 · Group settings

Tap the gear or the group name to see members, pending invitations and the group rules. Search by name or @handle. Owners can invite contacts, cancel invitations, remove members, set a timer for new messages and choose who can add to the Class Board. Auto translate applies to this group on your device.

Back returns to your chat with your unsent draft and scroll position. Leaving the group or removing someone requires confirmation. Existing group encryption, membership limits and history rules still apply. No APK rebuild or database migration is required.

## v74 · Message actions

Long-press a message, photo or file in a chat or group to open reactions and the full action grid. Right-click and keyboard access work too. Choose **Select multiple** for the compact toolbar. Selected messages use bold text, a single outline and a checkmark. The mobile sheet keeps the selected bubble in view and restores the scroll position on close.

Web update only. No database migration or APK rebuild is required.

## v73 · Full-screen photos

- Tap a photo in a direct chat or group to fit the whole image to the screen. Tap to hide or show controls. Double-tap or pinch to zoom, drag to pan, and swipe down at the original scale to close. On a keyboard, use +, −, 0, the arrow keys and Escape.
- Hold the photo in the chat or viewer, then choose **⋮ → Save to device**. The existing **Settings → Storage → Photos and videos** preference handles automatic saving. View-once pictures have no save menu.
- The installed Android 2.9 shell can hide system bars while viewing. This release needs no new APK or database migration.

## v72 · Message shortcuts, recall and Gallery

- Hold or right-click a message to select it. The header shows shortcuts and reactions. Tap **+** for every emoji, **⋮** for the full menu or another message to select several. Shift+F10 and the context-menu key also work.
- **Delete for everyone** lasts ten minutes from the first delivery to a recipient. The first other member to fetch a group post starts its timer. Read receipts, later devices, edits and attachment downloads do not restart it. Before delivery, use **Cancel send** in the full menu. **Delete for me** remains available. Already exported or forwarded copies may remain.
- Completed downloads and sent items hide the size. On Android 10+ with the Heshlynk 2.8+ shell, **Save to device** on a photo writes directly to Pictures/Heshlynk in Gallery. To save new incoming media automatically, enable **Settings → Storage → Photos and videos**. Auto-save skips protected, disappearing and view-once media. Web browsers and older shells retain the system download flow.
- Apply `drizzle/0021_delivery_window.sql` after 0020 before publishing the Worker. Previously acknowledged messages with no recorded delivery time are treated as outside the recall window. No new APK or secrets are needed.

## v71 · Upload progress and compact calls

- Files, photos and voice messages show their size in direct chats and groups. The ring tracks encryption (the first 10%) and bytes uploaded. It fills completely when the server confirms the message. Delivery and read receipts still work separately.
- Tap the phone or video icon on a finished call to call again. The compact record keeps the time, direction and outcome.
- This update runs in the web app and the existing Android shell. It needs no new APK or database migration.

## v70 · Message selection, faster chat and Ink Relay

- Hold a message or right-click it and choose **Select multiple**. Tap up to 20 messages. Copy text or delete selected messages in direct and group chats. In direct chats you can also save and forward eligible messages. The delete menu offers deletion for everyone only for your own sent messages. Back or Escape ends selection. Batch actions use the existing checks for each message and can partially complete if connectivity drops.
- Open an attachment or hold its bubble and choose **Save to device**. The same controls apply to senders and recipients. View-once restrictions and the two Android auto-save switches still apply.
- Ink Relay opens across the viewport. Android 2.9 starts in immersive mode. Use **Exit full screen** to restore system navigation. **Chat** sends encrypted messages to the same conversation and shows recent messages for this match. Use **Guess** to score. Stroke updates now reuse the painted board.
- The service worker reuses installed scripts and styles. Startup reads independent local settings together. Known short phrases translate immediately. After a typing pause, Heshlynk can prepare a translation with an already installed offline pack. It keeps one temporary draft result in memory and reuses it only when the text, conversation and language settings still match. This adds no server endpoint or database migration.

## v69 · Original messages and translator choice

A translated message keeps both versions. When an incoming original already matches **My language**, the chat opens on that original and offers **Show translation**. Otherwise use **Show original**. The latest direct-chat preview follows the version you read. Reading a different version of an older message leaves the latest preview alone. A single version cannot recover a missing original.

In **+ → Auto translate**, supported phones and browsers can use **Prefer device translator** for a chat or group. The downloaded offline pack remains available as a fallback. With the switch off, a downloaded pack takes priority. The choice stays on this device. The existing languages are English, Hindi, Indonesian, Spanish, German and Nepali. Nepali still needs a compatible system translator for unrestricted sentences. There are more offline chat phrases and whole-phrase Romanized Hindi and Nepali shortcuts.

## v68 · Photos and documents

Photos open from the conversation at their original resolution. Direct and group chats share a compact document card with the filename, size when known, and a save action in the message menu. Tap a file to open its preview or download the original.

On Android 10+ with Heshlynk 2.8, open **Settings → Storage → Auto-save to phone**. Photos and videos and Documents are separate switches, both off initially. As you browse, new incoming attachments can be saved to the phone. Opening an old thread does not export its earlier history. Locked and hidden chats, disappearing messages and view-once photos are excluded. Copies outside the app remain after a message or account is deleted. Use the save button for individual files.

## v67 · Chat style, verification and larger files

Choose **+ → Auto translate → Translation style** in a chat or group. **Casual** is the default. The on-device wording pass uses reviewed sentence matches and preserves uncertain output. **Standard** skips the casual pass. Both keep the original available. See [50 before-and-after examples](TRANSLATION-EXAMPLES.md).

New public accounts must verify their mailbox before receiving a session. Registration pauses if the account Worker lacks the sender secrets. Existing unverified accounts verify at the next password login once delivery is enabled. Follow the [Resend and Cloudflare setup](EMAIL-SETUP.md).

Both chat types now allow **500 MiB per file** and **2 GiB pending per sender**, subject to the shared **4 GiB** relay ceiling and provider capacity. Each delivered direct attachment frees its own allocation. Groups wait for the remaining recipients. The existing three-day expiry still applies. Local copies take space on the receiving device. No storage plan changes are included.

The [16 Byte emoji](BYTE-EMOJI.png) use the same codes as previous releases. No migration or APK rebuild is required. Reload both clients before using the new size limit. Run `node verify-large.mjs` after assembly for full-size transfers using local SQLite and temporary disk storage.

## Chat languages and original files

**+ → Auto translate** saves your selection on this device when you enable it. Each conversation has its own encrypted preference, including Off. An interrupted model download can be retried from the same menu. Clearing all app data also clears local choices and downloads.

Direct chats and groups accept files up to **500 MiB (524,288,000 bytes)** with the object relay. Larger transfers use individually encrypted pieces. Photos and videos keep their original bytes unless you edit them. The limits on pending storage still apply. Both devices should reload the updated app before sharing larger files. No database migration or Android rebuild is required.

## v61 · Translation is off by default in each chat

Use **+ → Auto translate** to check the On/Off label and pick languages for this conversation. Each direct chat and group keeps a separate choice per account on this device. Downloaded language packs are shared to save space. Previously saved Settings languages remain available as suggestions. To opt in across conversations, switch on **Settings → Automatic translation → Auto translate all chats** and save. Individual choices, including Off, take priority.

The translator protects dates, times, phone numbers, amounts and reference codes. It also recognizes common chat abbreviations in English and Indonesian and a limited set of Hindi phrases typed using Latin letters. Check **Show original** when the wording matters.

## v60 · Downloadable on-device translation

Open **+ → Auto translate** or **Settings → Automatic translation**, choose the two languages and tap **Download and enable**. Wait for the two local checks. Existing phrase-only users should do this once as well. An English pair takes about 44–46 MB. Pairs between Indonesian, German, Hindi and Spanish use English as an intermediate language and can require two packs. The download size accounts for files already on the device. Settings also lets you remove the shared packs. Clearing site data may remove them.

Heshlynk hosts the pinned language files as static assets. The download requests reveal which packs are being installed. They carry no chat text. Inference runs in a local worker with no third-party runtime, translation API or change to the content security policy. The language files are separate from chat storage and the APK. Common greetings use the existing phrase list. Nepali still uses the device translator or a limited phrase list. Check the original for names, slang, numbers or important details. A translation can be inaccurate.

**Self-hosting** — Run `node prepare-languages.mjs` once to populate `dist/languages` for `node preview.mjs`. To publish, run `node prepare-languages.mjs path/to/public` alongside the ordinary web export and serve the resulting `/languages/` files unchanged at the same origin. Assets stay out of the bundled Worker and service worker install list. Run `node --test model-checks.mjs` with packs present to exercise the actual weights.

The unmodified [Mozilla Firefox Translations tiny models](https://github.com/mozilla/firefox-translations-models/tree/main/models/tiny) are distributed under the [Mozilla Public License 2.0](heshlynk/MODEL-LICENSE.txt). The pinned source URLs and file digests are in `model-sources.json` and `heshlynk/model-index.js`. The original JS inference implementation follows the tiny Marian Transformer/SSRU architecture described by [SLIMT](https://github.com/jerinphilip/slimt).

## v59 · Per-chat translation

In a direct chat or group, tap **+ → Auto translate**. Choose your language and the other person's or group's language. **Translating** appears in the header. **Turn off** creates a local exception even if the Settings default is on. **Use Settings default** removes the exception. Choices are separate for each account, conversation and device.

Sent text and its translation travel together inside the encrypted message. Incoming text is translated locally as it becomes visible. Tap **Show original** to switch. The app checks existing translation metadata first, then uses local phrases, language clues and an available on-device language detector. Very short or mixed-language messages can be ambiguous. Mentions and links are protected during translation. If translation fails or exceeds 20 seconds, the original remains available. Sending it without translation requires confirmation.

Full sentences require device language support. The offline phrase list still works for supported phrases. Android 2.7 can load this web update without a new APK. No new services, database migrations or secrets are needed.

## v58 · Byte emojis, offline phrases and Android 2.7

Open the smiley beside a direct or group message and choose **Byte**. The 16 pixel designs are drawn locally. Each uses a regular emoji plus a variation marker within the encrypted text. Older clients, system notifications and the text field can show the regular emoji. No extra file is sent.

On Android 8+, use **Settings → Notifications → Delivery status** or **Manage this notice** on the service notification. Turn off just **Delivery status** in Android. Leave the app, Messages and Incoming calls enabled. Android requires the foreground service to post its notice. Hiding that channel is a device preference. Test incoming calls and messages with the screen locked after changing it.

Automatic translation prefers the device translator. If the Android provider fails, Heshlynk tries the browser and then the offline phrase list. This covers everyday English ↔ Indonesian messages and basic greetings in the other supported languages. It cannot translate arbitrary prose. Unknown phrases keep the draft unless you confirm sending the original. **Android language packs** opens the system translator settings if provided. Use **Check and update** to retry after installing a pack. No account, API key, database migration or new dependency is needed.

## v57 · Language, inbox and Android 2.6

Switch between English and Bahasa Indonesia on the sign-in page or under Settings → App language. The interface choice belongs to this device and changing it reloads the app. System uses Jade unless you chose an accent. Byte, Night (OLED) and System are the quick choices. Light and Dark remain under Appearance.

All and Unread mix joined groups with direct chats, with pinned conversations first and then the latest activity. The Unread tab counts conversations. Individual rows show unread messages. Invitations remain under Groups. The server filters expired, hidden and inaccessible posts before computing activity.

### Automatic translation

In Settings → Automatic translation, select your writing and delivery languages and enable the pair. English, Hindi, Indonesian, German, Spanish and Nepali are selectable. Full translation requires device support for the specific pair. A language pack may require an initial download. Translation is off initially and saved per account on this device. Choose Turn off in the same panel to disable it.

New direct and group text is translated locally before encryption. The encrypted payload carries the original and translation together. Tap **Show original** to switch. Older clients see the translated text. Links, handles, line breaks, existing history and quoted references are preserved. Files and audio are not transcribed. Translation can make mistakes. If a pair is unavailable or the combined text is too large, cancel to keep the draft or explicitly send the original. Heshlynk does not send private text to an online translator or Assistant.

Supported browsers use the [Translator API](https://developer.chrome.com/docs/ai/translator-api). Android build 26 adds a separate [on-device translator](https://developer.android.com/reference/android/view/translation/TranslationManager) for Android 12 and newer. Device providers and language availability vary. No extra runtime library, paid translation account, database migration or new secret is required. Deploy the updated Worker first, then the matching web assets and signed Android build. See [the translation brief](TRANSLATION-PROMPT.md).

## Class Board and full-screen groups

Open Groups, choose a group and tap **Board**. Hold a message and choose **Add to Board** to save a deadline, note or announcement. A date is optional. Upcoming deadlines are sorted locally, with the nearest one first. The owner can switch between everyone and owner-only posting. The person who added an entry and the owner can remove it. There is one entry per source message and room for 100 entries per group.

Each entry is an encrypted snapshot. Later edits to the chat do not change that snapshot. Hiding a source message hides its entry for you. Removing the original for everyone or letting it expire removes the entry. An invitation does not give access to older key versions. Existing group key rotation and history continue to apply. The server sees membership, references, timing, sizes and the author of each action. Board text, dates, categories, group reactions and file contents are sealed on-device.

Use **+** for photos, files and voice notes. The limit is 500 MiB and voice notes stop after two minutes. Each group file uses one temporary encrypted relay copy. Acknowledgments follow local storage. A file expires with its message, when the remaining recipients have saved it, or after three days. A device without a local copy cannot recover the file after relay expiry. You can report a group without uploading media. Only an explicitly selected text message is attached to a report.

### Upgrade from v55

1. Back up D1. After migration 0018, apply `drizzle/0019_group_media.sql` then `drizzle/0020_class_board.sql`. The local SQLite preview applies these in order automatically.
2. Deploy the matching account Worker before the web client. Earlier cleanup code does not recognize group file references. Keep the new cleanup logic if rolling back the UI.
3. Set `RESEND_API_KEY`, `MAIL_FROM` (verified sender) and an independent `OTP_SECRET` as Worker secrets to enable email verification. Alternatively use the Gmail setup above. Review draft terms before public launch.
4. Run `node assemble.mjs` and `node --test *checks.mjs`. The v56 group changes work on Android 2.5. Install 2.6 for native translation and Indonesian notification labels.

Network sign-in delays still apply. After 12 recent failures across networks, email-enabled installations require a login-specific eight-digit code and the correct password. Send the code to the account email even when signing in by username. The server never returns the linked address in a challenge. With email disabled the temporary account limit stays in effect to prevent unrestricted distributed attempts. Sign-up checks the email code before disclosing a conflict and preserves the code for a different username.

The default daily allowance is split into 60 sign-up emails and 30 for sign-in and recovery together. Sign-up requests are capped at 40 per IP per UTC day. Each pool independently limits requests to 60 per IP per hour, three per address per ten minutes and 12 per address per UTC day. Unknown accounts receive no sign-in or recovery emails and consume no global mail budget. The outward response is the same, including when account delivery fails. Network and address throttles still apply to both known and unknown addresses.

Set integer Worker environment variables from [.env.example](.env.example) on the account Worker to change the limits. MAIL_SIGNUP_DAY and MAIL_ACCOUNT_DAY should fit within the mail provider's allowance together. Zero closes a rate-limit bucket. LOGIN_STEP_UP_FAILURES controls the threshold after a failed login. Provider delivery attempts consume budget even on error. Limits use existing quota rows. When changing limits mid-day, allow for earlier usage under the old shared counter.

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
| Photos | Supported images up to 500 MiB keep their original bytes unless edited. Original files can include location metadata. |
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
