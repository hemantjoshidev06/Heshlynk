# Heshlynk

An installable private messenger with an independent HTTPS origin and a signed Android app. The browser handles encryption, the Worker controls access and D1 stores chat records. On the hosted site, R2 holds temporary encrypted attachments. The standard website build uses JavaScript modules, CSS and browser APIs without npm dependencies. The optional online assistant is separate from private messaging.

**First conversation.** Use Find a friend, Scan QR or Invite. The contact link includes your username in the URL fragment. Only share it with people you want to find you. Opening the link does not send a request. Use the recovery key shortcut after registration and keep your key somewhere private.

**Catching up.** A New messages divider marks the first unread direct message in loaded history. Search messages shows the newest results while older pages decrypt locally. Choose Photos, Links, Voice, Files or Saved. The first 60 matches are shown at a time. Use Show earlier matches for older results.

**Preview privacy.** On each device, Settings → Privacy → Hide inbox and Android message previews hides the direct message snippet and removes the Android notification preview directory for new alerts. It does not erase notifications already on screen. Use a PIN and chat locks to protect access to conversations.

Hold a message for 450 ms or right-click it. The action button appears on keyboard focus. Use Tab and then Enter, Space or Shift+F10. The lock at the bottom of the chat list identifies end-to-end encrypted direct and group messages. It does not cover assistant prompts or messaging metadata. Scrolling or moving cancels the hold. Swipe inward to reply. Back or Escape dismisses the actions. Direct messages also support reactions, pinning, saving, forwarding and message info. Forwarding encrypts a new copy without the original sender or quote. View-once and disappearing messages cannot be forwarded.

**Delete for me** hides a delivered message across your devices. Other participants keep their copies. **Delete for everyone** removes your own post from the conversation. Previously saved files, forwarded messages and quotes may remain. Scheduled deliveries have a separate cancellation action.

New replies include a reference inside the encrypted message. The reader resolves it against visible history in that conversation. Hidden, expired, deleted and unreadable originals show “Original message unavailable”. Older embedded quotes are marked “unverified”. Edits keep the original key version, author, nonce and expiry, and use a fresh encryption IV. Update all clients to read the new quoted replies. For a database on migration 0014, back up first, then apply 0015_message_visibility.sql and 0016_group_actions.sql in that order before updating the Worker and client.

**Settings → Notifications** offers Message notifications, Call ringtone and Quiet hours. Save both times to silence alerts, including overnight. Equal times silence the whole day. Save again after changing time zones to update the server offset. Migration 0017 preserves schedules on new upgrades. If a previous upgrade cleared your times, enter them again. Do not replay 0017 on a database that already has it. Android 2.2 and later use separate system sound channels. Updated Android devices can show encrypted message previews while unlocked and Answer or Decline on incoming calls. See [Android alerts](android/README.md#background-alerts) for privacy and delivery details.

**During a call** use the down arrow to return to chat. Drag the floating window to a corner or swipe toward an edge for a timer tab. Tap to expand. Peek only changes what you see on this device. Camera off stops capture. Low data targets 240p at up to 15 fps with a 150 kbps video cap. Network quality uses measured delay, packet loss and jitter when available. The Sound selector requires a host-provided window.HeshlynkAudio with listRoutes() or getRoutes() returning an array or JSON array of strings or {id,label} records and setRoute(id) or selectRoute(id). Android 2.2 and later supply this bridge over its origin-bound WebMessagePort. See [the Android guide](android/README.md) for call routing, permissions and device checks.

[Heshlynk on Cloudflare](https://heshlynk.heshlynk.workers.dev/) is the web and Android 2.3 origin. Before updating an older Android installation read the [migration notes](android/README.md#cloudflare-transition).

## 1. Run it locally

1. Use Node.js 24 or newer. Extract the ZIP into its own folder. Open a terminal there.
2. Run these commands in order.

```sh
node assemble.mjs
node --test checks.mjs
node preview.mjs
```

3. Open [the local app](http://127.0.0.1:8794/). Create an account with a unique lowercase username and a strong password. Create a recovery key in Settings → Security before you need it. Use [localhost](http://localhost:8794/) in a second browser profile for a second test account. The server is loopback-only. It uses heshlynk.sqlite across restarts. Keep this file private. It is separate from the hosted database.
4. Choose **Add contact**, search the exact username and send a request. The recipient opens **Contacts**, selects the request and accepts. Open their chat to send messages. Tap the name to compare contact codes. Use **+** for files, photos, quiet messages, scheduled drafts, moments and shared checklists. Use the microphone to record, review and send. Use the menu beside each message for replies, reactions and other actions.
5. Open **Settings** for profile, security, privacy, appearance, notification preferences, backup viewer and disappearing messages. Choose a contact's chat menu for saved and pinned messages, search, scheduled messages, backups, color, mute, archive or clear.
6. To update the local build, stop the server, rerun the build, restart and refresh. Use the local preview for development only. The local adapter creates a new schema on first run. Apply future migrations before using an existing local database.

## Latest features

- Tap the name at the top of a chat or hold a conversation and choose **Edit contact name**. Save a name for your own account or choose **Use profile name**. The username remains available in contact details. Search accepts the saved name, profile name or username. Saving requires a connection. The encrypted offline directory keeps the last synced name.
- Private contact names use the owner's own encrypted channel and bind each label to both IDs. The server stores ciphertext on the owner's side of the contact and rejects stale edits. Independent installations must apply `0011_contact_names.sql` before deploying this API update.

- Full-screen pages use the status bar and cutout height reported by Android. Settings and group headers keep that space clear during scrolling. The browser safe area remains the fallback. Android system icons follow the page color in light and dark themes.

- Tap **Groups** in Chats to see your groups and invitations inline. The third row searches the selected view. Tap **⋮ → Settings** to search settings by topic. Tap a contact name in a chat for the full profile, private rename, messaging, calling and mute controls.
- Hold a chat to archive, lock or hide it. The archived shortcut above All can be hidden from **Settings → Privacy**. Archives remain accessible from Lists and ⋮. Hidden chats require the app PIN on this device. Open **⋮ → Hidden chats** to reveal or restore them. Removing the PIN removes device locks and unhides these chats. This does not prevent calls or alerts, hide shared group membership, or apply to other devices.

- **Profile**, to the right of Calls, includes your profile editor, username copying, My QR, mood shortcuts and View as. Switch between Contact and Non-contact to preview the photo, bio and activity visibility rules. The preview runs on your device. It does not query or impersonate any other account.
- **System** follows the phone or computer's light and dark preference. A tinted header separates search and filters from conversations, with a compact four-tab navigation bar.

- **Chats** keeps search visible beneath All, Unread, Groups and Lists. The unread badge counts conversations outside the archive. Press Ctrl+K or Cmd+K to focus search on desktop. Byte keeps its landscape header and horizontally scrollable filters.
- **Lists** opens Reply later, Drafts, Pinned, Archived and Muted. Hold or right-click a chat to mark it for later or organize it in multiple lists. Clear a reply flag from the same menu. Create or edit a custom list to choose its contacts. Removing a list preserves all chats. Custom lists and flags are encrypted for the current account on this device and do not sync. Drafts excludes locked chats.

- **Settings → Restore default settings** asks for confirmation. It restores account appearance and privacy preferences, disables push endpoints for the account, resets chat colors and mutes, and clears the wallpaper on this browser. Shared timers, contacts, blocked users, history, favorites, archives, profile including mood, private notes, PIN and recovery information stay in place. Other browsers may still have their own local wallpaper.
- New accounts and resets default to hidden online status, last seen, typing and read receipts. Existing accounts keep their preferences. **Settings → Privacy → Hide my activity** applies these four choices together. A background cover reduces accidental exposure. It cannot prevent screenshots. A device PIN supports timed background locking.
- **Chat settings → Add to favorites** pins a conversation in the list. Unsent text drafts stay encrypted in this browser. Swipe inward on a bubble to reply. Tap an HTTP or HTTPS link to open it externally. The app makes no preview request. Opening the destination connects your browser to it.
- Tap a voice message to fetch and play it. Tap the bars to seek or change speed with the multiplier. Audio decoding depends on browser codec support. The first download saves an encrypted copy locally. A view-once relay is consumed on its first successful retrieval. A broken connection after retrieval can lose the photo. "Opened" persists for the recipient. The sender receives it only with consent. Historical opens older than the old relay window cannot be reliably distinguished from expiration.
- **Chat → + → Ink Relay** starts a two-person drawing match. Choose 1–10 rounds and 15–300 seconds per drawing. Both players draw once per round. Each artist privately picks from four distinct categories. One prompt is a country, Indian state, city or landmark. The others rotate among foods, animals, activities, everyday places, nature and objects. The timer starts only after the choice is locked. Unused options are discarded. A picker left idle for 15 minutes expires. Open the invite on both devices within 15 minutes to start. Once drawing begins, the clock keeps running if a player disconnects. A correct guess earns one point and swaps roles, as does a timeout without a point. Reopen the same invite to resume. Full screen fills the app where native fullscreen is unavailable. Erase removes part of a stroke, Undo reverses a stroke or the last clear, and Clear empties the canvas. Only one current board is stored per pair. Words, guesses and sketches are encrypted using the contact channel. Answer matching uses per-turn tags. The host creates the deck, so this casual game assumes honest players.
- **Heshlynk Assistant** sends a question only when you submit it. The Cloudflare Workers AI binding receives that question and at most four previous Assistant exchanges. No message history, account identifiers or attachments from your conversations are included. App help, unit conversions and basic maths run locally. New chat or closing the Assistant clears its short-lived context.
- The online Assistant requires a Workers AI binding named AI. A local preview without this binding supports offline help only. The server permits six online prompts per ten seconds per account. Provider capacity still applies. No additional provider receives failed questions.
- **Settings → App updates** shows web update status. Once this build has loaded, the app checks on launch, on return and every three minutes while visible. It verifies the latest page and flushes drafts before refreshing an idle chat list. Calls, recordings, open dialogs, conversations, pending deliveries, offline mode and unsaved edits delay the update. Close the previous Android app fully and reopen it once to load this updater. Native Android changes such as new OS permissions still require a signed APK update.
- Tap a profile picture in the inbox, header or contact details. Drag, pinch, double-tap, use the mouse wheel or press + and − to zoom. The percentage button or 0 resets the view. Escape and Android Back close the viewer. The original photo visibility setting still applies. The most detail you can see is the saved crop.
- Android users can select **Get the Android app** on the sign-in page or **Settings → Get Heshlynk** for the signed APK. Install version 2.3 over the old package without uninstalling. For subsequent Android releases, use Settings → App updates → Check now → Update Heshlynk and confirm in Android. Web updates continue to apply automatically. Android 11 and newer draw the app behind the system bars while keeping controls clear of cutouts and the keyboard. It opens inside an Android WebView and requires Android 7 or newer with a current Android System WebView. Sign in again using the same account. Your original browser retains downloads, notes and drafts. Keep its storage intact. Use Settings → Notifications → Switch to Heshlynk alerts (or Enable Heshlynk alerts), allow Android notifications and tap Send test alert. The Android service replaces the browser subscription for that session. Android shows a silent delivery status. See [Android build details](android/README.md). The installable PWA is also available. The launcher splash is partly controlled by the OS. The site includes a padded 512px launcher asset and a 52px in-app mark. Close all open app windows and reopen after updating. Android may cache old launcher artwork. Byte keeps the same drawing and optionally moves it subtly. The system motion preference and Byte motion switch override animation.

### Sign-in and recovery

New users sign in by username, @username or email. Accounts from earlier builds must sign in once with their email and password to enable the username option. This registers a separate password verifier so no public username-to-email lookup is needed. Old installations must refresh first.

Save a one-use key from **Settings → Security → Set up recovery key** in a password manager. It wraps a copy of the existing private key on your device. Replacing the recovery key, changing the password, or successfully recovering invalidates the previous key. After a reset, create a fresh key. A reset signs out existing sessions but cannot remove downloaded copies. An enabled recovery key must be treated as an account secret.

**Email codes are optional and disabled by default.** To enable, configure a verified sender with [Resend](https://resend.com/docs/api-reference/emails/send-email). Set RESEND_API_KEY and OTP_SECRET as separate private server secrets and MAIL_FROM to the verified sender address, then redeploy the Worker. Generate OTP_SECRET from at least 32 random bytes encoded as base64. For older installations with email enabled, configure this before upgrading and request new codes for pending signups or resets. Never put a key in the public files. Check the provider's current limits before enabling. The local preview uses DB alone. New email signups and password resets then require an eight-digit code within ten minutes. Codes are purpose-specific, rate limited and consumed on use. Google-verified signups use the existing provider check. Old accounts are not automatically verified. Reset still requires the recovery key to preserve the encrypted history. See the [OWASP recovery guidance](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html). Test code delivery on a staging domain before relying on it.

For upgrades apply migrations 0004 through 0017 in order after 0003. Back up the existing database before manual migrations. Do not rerun migrations already applied.

In **Settings → Privacy**, disable username and QR discovery to stop new lookups and requests. This leaves existing chats and pending requests intact. The server accepts up to 12 lookups per minute per account. Repeated failed sign-ins slow down first on the failing network. Successful logins do not consume the failure budget.

Keep the Android signing key and passwords outside the repository. Keep an encrypted offline backup in a separate location and verify it before relying on it. The ZIP contains no signing key.

Calls try both Cloudflare and Google STUN. TURN is optional. Some mobile networks still cannot connect directly. Unchanged scripts, styles, images and fonts support conditional requests. The HTML, update metadata, installer and private responses remain uncached by HTTP.

## 2. Project map

Choose **Settings → Appearance → App mode → Byte** to switch to the original wireframe design with its pixel heart, clock and high-contrast controls. Under **Byte colors**, select Ember, Tide, Bloom or Moss. **Chat settings → Chat color** can override the colors for a specific conversation. Chat themes and custom wallpapers retain their own backgrounds. Disable Byte animations for less motion. System reduced motion takes priority.

Swipe a received message right or your own message left to quote it. The message menu also includes Reply for keyboard and pointer users.

| File | Purpose |
| --- | --- |
| heshlynk/index.html and app.css | Accessible sign-in, contact list, chat, dialogs and responsive styles |
| heshlynk/byte.css, byte.js, gestures.js and fonts/ | Optional Byte theme and self-hosted Anton, Archivo Black, Kaushan Script and Space Mono fonts with their SIL Open Font licenses |
| heshlynk/mark.svg and manifest.webmanifest | Logo and install metadata |
| heshlynk/studio.js and composition.js | Local image editing, crop geometry, compression and color matching |
| heshlynk/refresh.css | Responsive layouts, chat themes and reduced-motion styles |
| heshlynk/app.js | Accounts, contacts, messages, attachment delivery, themes, settings and backups |
| heshlynk/crypto.js | Device key storage, message encryption and key derivation |
| heshlynk/calls.js | Call controls, WebRTC offer and answer exchange |
| heshlynk/sw.js | App shell, background delivery and generic Web Push alerts |
| heshlynk/alerts.js, alerts.html, enable-alerts.js | Browser permission and Android setup |
| android/UpdateActivity.java and ReleaseFile.java | Verified in-app APK updates through Android’s package installer |
| android/MessageService.java | Direct Android delivery, notification channels, network backoff and acknowledgements |
| drizzle/0017_alert_previews.sql | Temporary encrypted excerpts, live call index |
| drizzle/0016_group_actions.sql | Group edits, private visibility, and refresh counters |
| drizzle/0015_message_visibility.sql | Per-person visibility for Delete for me |
| drizzle/0014_group_keys.sql | Versioned group keys, departure handling and historical envelopes |
| drizzle/0013_group_expiry.sql | Group timer, expiry index and deletion revision |
| drizzle/0012_incoming_index.sql | Index for unread counts and incoming message lookups |
| drizzle/0011_contact_names.sql | Private encrypted contact labels |
| drizzle/0010_groups.sql | Group access, encrypted key envelopes and group post history |
| heshlynk/groups.js | Group invitations, text messages and paginated history |
| heshlynk/nearby.js | Offline exchange and contact lookup using local QR encoding and scanning |
| heshlynk/qr-code.js and qr-read.js | qrcode-generator 1.4.4 and jsQR 1.4.0, with ESM exports. See THIRD-PARTY.md. |
| drizzle/0009_android_alerts.sql | Native wake marker per device |
| drizzle/0008_alerts.sql | Per-session subscriptions, single-use setup tickets and pending delivery references |
| worker/heshlynk.js | HTTP access checks, sessions, database operations, push signing and optional Google authorization |
| heshlynk/delivery.js | Durable outgoing queue, calendar dates and retry order |
| heshlynk/default.css and interactions.css | Default design, compact launch, responsive motion and media controls |
| heshlynk/updates.js and sw.js | Build detection, idle reload and offline cache management |
| heshlynk/provider.js | Shared model request and rate-limit handling for the device and server |
| heshlynk/ink.js, media.js and desk.js | Drawing game, voice player, safe chat links and a separate online assistant |
| android/ | Android WebView app source, signed installer, Digital Asset Links and build instructions |
| heshlynk/portrait.js and extras.css | Zoomable profile pictures, installer, storage and assistant surfaces |
| drizzle/0006_relay.sql | Attachment ownership, temporary object references and expiry |
| drizzle/0007_ink_matches.sql | Timed Ink Relay state on the existing board row |
| heshlynk/match.js and relay.css | Match setup, drawing tools, turn transitions and fullscreen layout |
| drizzle/0005_chat.sql | View status, sign-in and recovery, profile photo cache versions and temporary encrypted drawings |
| drizzle/0004_preferences.sql | Private read cursor and favorites |
| drizzle/0003_call_time.sql | Optional connection timestamp for calculating duration on new calls |
| drizzle/0002_delivery.sql | Additive migration for duplicate prevention, the shared timer and encrypted board |
| drizzle/0001_heshlynk.sql | Schema, foreign keys and indexes |
| drizzle/0000_orbit.sql | Earlier schema retained for migration compatibility and rate counters |
| assemble.mjs | Builds the Worker from an explicit allowlist and makes Android PNG icons |
| preview.mjs and checks.mjs | Node SQLite development server and integration tests |
| wrangler.example.toml | Independent hosting template |

The hosted repository also preserves earlier Orbit sources. The standard build serves only Heshlynk. The one-time hosted upgrade supports the remaining lifetime of previously opened Orbit sessions. Earlier conversations and saved copies use different keys. They are not imported into the new database. On browsers that support listing local databases, choose **Open saved Orbit chats** on the original site and device and enter the original passphrase. Do not put private personal website files, database files, credentials or backups in the public bundle.

## 3. Schema and security rules

The SQL migration defines the exact schema. The database has no browser-facing query endpoint. Server-side policy lives in worker/heshlynk.js. All queries use bound values. Configurable column names come from fixed allowlists.

| Table | Access |
| --- | --- |
| members | Unique email and username. Only the owner can update their profile or settings. Exact username lookup returns permitted profile fields. Email is private and is not verified by an email service. |
| devices | Only the account holder can list or revoke their sessions. Tokens are random and hashed in the database with a 30-day lifetime. Signing out does not erase messages. |
| links and sides | Only the recipient can accept an incoming request. Blocks stop messaging and calling. Each user has separate mute, archive, theme, clear-history and receipt state. |
| letters | Both participants must be accepted and unblocked. The sender controls editing and deletion. The other user cannot read future messages before their scheduled time. Expired messages are filtered on the server. Saved flags are private. Pins, checklist state and reactions are shared. |
| parcels | Only the intended recipient can request the pending file. Ordinary downloads are acknowledged after the encrypted copy commits to IndexedDB. The relay then deletes the chunks. A view-once photo consumes the server copy on first fetch. |
| circles, circle_members, circle_keys and circle_posts | Members can read posts for which they hold a key. Owners manage membership and timers. Only authors can delete their own posts. |
| calls | The contact pair can see its own history. Only the recipient may answer. Offers and answers are encrypted. |
| service_keys and quotas | Server-only VAPID signing keys, short-lived Google grants and request counters. |

The browser derives a password proof and a separate wrapping key using PBKDF2-SHA256 with 600,000 iterations. The server derives a salted verifier from the proof. The browser wraps a P-256 private key with AES-GCM. The wrapping password is never posted. Contacts derive a shared key via ECDH and HKDF. Compare the contact code over another trusted channel. Signing in again on another device retrieves the encrypted key and message history. If the password is lost, recovery requires a key saved beforehand.

The service sees profile data, contacts, IP and timing information, reactions, shared flags, file sizes and call metadata. Encryption does not protect a compromised device or malicious client update. Long-lived contact keys do not provide forward secrecy. A saved session can decrypt chats. The optional device PIN encrypts the local session when enabled. Use the device screen lock as well. The code has not had a third-party security audit.

## 4. Storage behavior

Text is retained by default. Deleting a message removes the server row for both contacts. Clearing a chat hides earlier messages for your account. Account deletion cascades through shared conversation records. Other people's exports, quoted text, local downloads and hosting backups can remain.

To conserve space, normal media downloads start when tapped. The first receiving browser saves the encrypted attachment and acknowledges delivery. The sender retains a local copy. View-once delivery cannot prevent screenshots or modified clients. A lost connection during a view-once download can consume it. Unclaimed files become inaccessible after 72 hours. Physical cleanup runs during traffic, on upload, and hourly when the included Wrangler cron is enabled. Each upload is limited to 50 MiB before encryption with object storage. Above 5 MiB the client seals 3 MiB pieces independently and sends the wrapped file key in the final piece. Pending uploads expire after 15 minutes. A completed upload counts as one file. With BUCKET bound, the app caps pending encrypted uploads at 300 MiB per sender and 1 GiB across the relay. These are software limits. The host can impose lower limits. D1 still holds text and profile photos. The storage screen reports your pending attachments and estimates space used in this browser. R2 keys are random and private. D1 reserves space before upload, binds the object to a message on commit and tracks removals for retry. Failed one-time object reads leave the receipt unchanged. Earlier D1 attachments stay available until download or expiry. The local preview uses a private disk directory beside its SQLite file. Independent deployments without BUCKET support up to 5 MiB per attachment and continue to use D1 with the previous 12 MB per sender and 64 MB overall caps. Voice recordings stop after two minutes.

A new device can retrieve message history. Already delivered files require the device that saved them or an encrypted export. Browser storage can be evicted. Open an attachment and tap its filename to save an independent file. Before switching devices use the chat menu to back up that conversation. Store the backup and its password separately. **Settings → Open encrypted backup** reads an export and lets you recover included attachments. It does not merge an export into a live thread.

### Contact security codes

Each account has a separate set of encrypted contact pins in IndexedDB on this device. The upgrade uses the encrypted contact directory already saved here. A new contact or fresh device uses the first accepted contact record as its starting point. That first key still needs independent verification. Compare codes with your contact in person or through another trusted channel. Clearing site data removes the pins.

If a contact key changes, open their chat and select **Review**. Only accept after comparing the new code. Cancelling keeps sending paused. Earlier approved keys can still read old direct messages. Queued messages sealed for a replaced key must be cancelled and resent. A group roster alone cannot replace a saved key. If a new owner has never saved a participant's key, use **Review** in the group to verify that participant before rotating. Members can read earlier posts while the owner finishes rotation.

### Optional call relay

Both sides request ICE settings from the authenticated same-origin `turn` operation immediately before creating their connection. Each account gets up to 10 requests per minute. Cloudflare and Google STUN stay available when setup is incomplete, a request fails or the relay times out. Some networks require TURN. No relay subscription is activated by installing this build.

Create a [Cloudflare TURN key](https://developers.cloudflare.com/realtime/turn/generate-credentials/) only if the [current usage and billing terms](https://developers.cloudflare.com/realtime/turn/faq/) are acceptable. Free usage is limited and the app's request limit cannot cap bandwidth charges. Store the key ID as `TURN_KEY_ID` and the associated TURN key API token as `TURN_API_TOKEN` on the account Worker handling the API. Do not use your general account API token. With the correct config selected, use [Worker secrets](https://developers.cloudflare.com/workers/configuration/secrets/) and paste each value only at its hidden prompt. In a split deployment target the private API config for both commands.

```sh
npx wrangler@4 secret put TURN_KEY_ID
npx wrangler@4 secret put TURN_API_TOKEN
```

The connected call timer shows **direct** or **relay** when the browser reports a selected ICE pair. The label updates during the call. If the path is unknown, the timer stays visible without guessing. Worker relay warnings contain fixed reason codes only. Missing relay configuration quietly uses STUN.

Only temporary ICE credentials reach the browser. They expire after one hour. Very long relayed calls can require reconnecting. To verify a live relay, test across different networks and check for a selected relay candidate in WebRTC diagnostics without sharing credentials. Removing either secret returns subsequent requests to STUN only.

## 5. Independent deployment

The existing browser deployment needs no owner setup for email and password. For an independent URL under workers.dev use the following steps. This creates a separate database. Existing accounts do not automatically move across providers.

1. Use a Cloudflare Workers Free account. Leave paid products and automatic upgrades disabled. Install Node 24 and npm. Review [Workers limits](https://developers.cloudflare.com/workers/platform/limits/), [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/) and [D1 database limits](https://developers.cloudflare.com/d1/platform/limits/). Free tiers have caps. No hosting provider guarantees perpetual free use or data retention.
2. From the project folder, build, authenticate and create a database with the [Wrangler D1 commands](https://developers.cloudflare.com/workers/wrangler/commands/d1/).

```sh
node assemble.mjs
node --test checks.mjs
npx wrangler@4 login
npx wrangler@4 d1 create heshlynk
```

3. Copy wrangler.example.toml to wrangler.toml. Set database_id to the returned ID and keep the binding named DB. Choose an available name for the Worker. Optionally bind a private R2 bucket as BUCKET after reviewing [Cloudflare's R2 terms and pricing](https://developers.cloudflare.com/r2/pricing/). Leave this disabled on independent accounts if you want D1 alone. The hosted Sites configuration provisions the bucket separately. Apply the schema to the new database and publish.

```sh
npx wrangler@4 d1 migrations apply heshlynk --remote
npx wrangler@4 deploy
```

4. The included APK always opens the original hosted domain. For a separate deployment rebuild Android for that domain and use your own signing key before distributing the installer. For a browser install, open the HTTPS address in Chrome on Android, then choose **Install app** or **Add to Home screen**. On desktop use a supported browser's install icon. Grant only the permissions you want. Test between two accounts over different networks.
5. Optional Netlify frontend. Keep the Worker as the backend. Create a separate public folder with just the contents of heshlynk plus 192.png and 512.png generated by the build. Run the included export script with the deployed Worker origin. Deploy only the generated web folder in Netlify. Use an HTTPS production URL. In the Worker's wrangler.toml add a top-level [vars] section with FRONTEND_ORIGIN equal to the exact Netlify origin without a trailing slash. Redeploy the Worker. This allows the [Netlify proxy](https://docs.netlify.com/manage/routing/redirects/rewrites-proxies/) to forward API requests. Test login and calls before distributing the new URL. Each origin has separate local files and device sessions.

```sh
node web-export.mjs https://YOUR-WORKER.YOUR-SUBDOMAIN.workers.dev
```

### Optional services

Google sign-in is hidden until credentials are configured. Create a Web client in Google Cloud, configure the consent screen and register the exact HTTPS callback ending in /callback on your public origin. Follow [Google's authorization code guide](https://developers.google.com/identity/oauth2/web/guides/use-code-model). Set GOOGLE_ID and GOOGLE_SECRET as server secrets. Never put either value into the browser build. Google verifies the email. A Heshlynk password is still required to protect the encryption key. Google is an additional sign-in path, not a password reset service.

```sh
npx wrangler@4 secret put GOOGLE_ID
npx wrangler@4 secret put GOOGLE_SECRET
```

The Worker generates its own VAPID keys. Web Push supports the listed Chrome, Firefox and Apple push endpoints. Web Push alerts use generic text. Browser permissions, operating system restrictions and provider availability affect delivery. While visible, the app normally checks every 1.35 seconds in chat and 3.2 seconds in the inbox. After 30 seconds of inactivity these intervals become 5 and 8 seconds. Active calls keep the 0.9 second interval. A browser push can trigger an immediate refresh. On Android 1.7 and newer, direct notifications use a user-enabled remote messaging foreground service with bounded HTTPS requests. Each idle request waits up to 20 seconds and checks a device-specific marker about every four seconds. This consumes Worker requests and database reads while connected. The phone can sleep or lose connectivity, so delivery times vary. Reopen after reboot or force-stop. Browser notifications use signed, empty Web Push messages. A browser service worker checks for pending encrypted envelopes using a key scoped to the subscription and acknowledges the packets it received. This changes the delivery tick without marking the conversation read, showing online presence, fetching attachments or disclosing any chat keys. The server stores a temporary reference per pending packet for up to a day. One browser profile can connect to one session at a time. Turning alerts off, signing out or revoking the device invalidates access. Muted chats and quiet sends do not trigger alerts. Browser permissions, connectivity, force-stop and system restrictions affect delivery. After clearing browser storage or signing back in, reconnect alerts. Scheduled messages become readable at the specified time. They do not wake a closed browser. Calls use direct WebRTC with a public STUN server. Some mobile and corporate networks require TURN. Set up the optional relay for these networks.

## 6. Improvements before wider use

1. Audit the encryption, session handling, contact identity verification and abuse protection. Audit recovery, test the email provider and add key-change alerts.
2. Replace polling with a push-driven live channel for scale. Currently the list shows up to 150 contacts and 50 recent calls. Message history pages contain 36 messages. Search decrypts history locally and can be expensive for long threads.
3. Test Android installation, incoming-call wake-up, push and microphone permissions across real devices. Verify TURN on carrier networks and add an explicit ringing timeout across devices and reliable background scheduling.
4. Add an encrypted direct device-to-device transfer for old media. Verify restore workflows and monitor database quotas. Test concurrent upload limits and larger histories before wider distribution.

## Photo and chat controls

- Open Settings and select your profile, then Choose photo. Drag, pinch or use Zoom. Rotate turns the image clockwise. Arrow keys work with the crop area focused. Save updates the account photo immediately. A round crop is flattened onto a JPEG up to 640 pixels across and 138,000 bytes. Re-select your original to improve an older low-resolution crop. Cancel discards the edit.
- In a conversation, select **+ → Edit & send photo** or **View-once photo**. Choose the crop shape and enable Cover to draw solid rectangles over details. Undo cover removes the last rectangle. Continue creates a flattened JPEG without the source metadata. Review every covered area and press Send. JPEG, PNG and WebP files go through the image editor even from File. Other file formats may include their original metadata.
- Choose **Settings → Chat Theme**. Select Coast, Matcha, Rose, Denim, Lagoon, Fern, Lilac or Clay, or choose a background photo. The app suggests a palette from the photo on the device. Adjust the colors, blur and dimming before saving. Remove photo keeps the palette. Reset returns to your existing Appearance and chat color choices. A saved palette temporarily overrides the normal chat colors. One account-specific encrypted record holds the current choice and any compressed background (up to 1,600 pixels and 460,000 bytes before encoding).
- Choose **Chat settings → Private notes** or **Message → Add to private notes**. Edit the text and save. Save empty text to remove the note. Notes are independent of chat history. They remain when a chat is cleared. Expiring messages have no Add to private notes shortcut.
- The wallpaper and notes stay in this browser's IndexedDB and are excluded from chat backups. Signing in on another device will not restore them. Clearing local site data removes them. Anyone with access to your unlocked session can see them. The profile photo is uploaded and follows your profile privacy controls.

## Messaging and themes

- **Settings** now has Light, Dark and System switches. Light uses cool, muted surfaces. Night and Byte remain in Appearance. The four Chat Theme previews adapt to the app mode. Set a short mood in the profile to share it with accepted contacts.
- **Time capsule** sends encrypted text a week, month or year later, or on a custom date within a year. Open Scheduled messages to review, edit or delete your own capsules. The recipient can retrieve them on the first sync after the scheduled time. There is no separate scheduled push worker.
- **Memory Lane** uses the current device's calendar day to search the previous 30 years in this conversation. It excludes view-once and temporary messages. Photos still depend on an available attachment on this device or the unexpired relay. It creates no copies.
- **Shared space** stores one encrypted board per accepted contact pair, with a note, up to eight tasks and a countdown. Save explicitly to share changes. Outdated edits are rejected. A separate revision counter prevents one person silently overwriting the other's work. The board persists independently of deleting or clearing messages. Empty all fields and save to clear the board.
- **Chat settings → Disappearing messages** changes the timer for both people going forward. Personal defaults restores each sender's global choice. Timers start at server acceptance or scheduled delivery. Disappearing messages are excluded from new backups. New temporary attachment records are cleaned up on startup and periodically while the app is visible.
- **Offline** works after signing in and syncing contacts on this browser. Reopen the site with its cached app shell and saved session to send to a known contact. The directory cache omits profile photos and history. Each new message and file is encrypted before entering IndexedDB. Delivery routing, timestamps and retry identifiers remain visible to the app. Do not clear browser storage while messages are queued. Keep or reopen the app online to resume. Edits, history retrieval and shared-board changes require a connection. Check individual pending bubbles or Settings → Outbox for retries and cancellations.
- The server adds a unique sender and send identifier to the indexed message record. Retries reuse the same ID while that record exists. A database batch commits the message and its file chunks together. Sync checks compare short fingerprints to avoid transferring unchanged message bodies and profiles. Photos from the editor are limited to 1,600 pixels and 1,200,000 bytes. Voice notes are recorded at a target 48 kbps. General files are size limited without conversion. No translation or AI service receives messages.

## Using conversations

- Select **+** beside the message field for photos, files, view-once photos, Moments, Time Capsule, Memory Lane, Shared Space, checklists, quiet sending, search and saved messages. Tap **View moment** on a conversation entry to read it, then **Close moment** to return. Use **+ → Moments** to browse earlier entries or share a new one. Closing a Moment preserves it in history.
- Voice and video call entries share the timeline with messages. The server reads existing call records alongside visible messages and sends only call metadata. Calls are omitted from message search, saved messages and message exports. Clear chat hides earlier events in that conversation for the current user. It leaves the Calls tab and the other participant's timeline intact.
- Tap a row in Calls to open the conversation. Use the separate phone or camera button to call again. Duration is available for new calls where a browser reported a connection. Earlier calls retain their existing status and time.
- Scroll up to read older messages. Use the floating button to return to the latest entry. **Settings → Appearance → Message size** adjusts message text only.

## New controls

- **Chats → Groups** opens invitations and encrypted text groups of 3–12 people. Choose New group to invite accepted contacts. Participants see usernames, including invitations, and can read messages from their invitation onward. Groups require a connection. Group media, calls, offline queues and background push are not included. A dot in Chats signals group activity.
- The creator encrypts a random group key separately for each invited account using its existing pairwise channel. The server checks membership and block state before serving messages. It can see membership, timing and sender, but receives ciphertext for titles and bodies. Under Group details, the owner can add accepted contacts, remove members while keeping at least three people, and set a timer for future messages (off, 1 hour, 1 day or 7 days). A sender can tap Delete and confirm to remove a post for everyone. Copies saved outside Heshlynk cannot be recalled.
- Apply `0013_group_expiry.sql` then `0014_group_keys.sql` before upgrading the Worker. Existing groups and messages start at version 1. Membership changes create a fresh random room key on the owner's device. Each continuing member keeps their older encrypted envelopes. The server denies access immediately on departure, including account deletion. Sending pauses until the owner next connects with an updated client and refreshes the key. If the owner leaves, another joined member takes over, or the first remaining invitee if nobody has joined. Refresh older clients before using rotated groups. Group keys do not provide per-message forward secrecy or independent sender signatures.
- **Chats → + → My QR** shows just your username. **Scan QR** accepts a Heshlynk contact code from the camera or gallery and opens a lookup. Sending a request takes a separate tap.
- **Conversation → + → Offline exchange** sends an encrypted note of up to 100 characters by showing its QR to a nearby contact. Both devices need their contacts and app already loaded. This exchange does not sync. Closing it discards the local exchange. Anyone with a saved image can present the same code again.
- Hold or right-click a chat for quick controls. Pinning uses Favorites. A chat lock asks for the device app PIN on entry. It is a local interface guard, with no separate encryption key. Removing the PIN removes these locks.
- Use **Chat settings → Chat Theme** for a local color override. **Use app theme** clears that override. Wallpaper data is saved once per account on the device.
- With object storage the sender ceiling counts encrypted bytes and shares the 1 GiB pool. It reserves no space in advance. Under pressure, delivery may wait for recipients to download files or for files to expire. This cannot guarantee a workload of 60 GB/day or continuous uptime. No paid services are required by this build.

## Independent personal database

With Node 24 installed, run `node assemble.mjs` then `node personal.mjs --init` and `node personal.mjs` from this directory. The Windows launcher also builds the app if needed. This creates a separate SQLite database under Heshlynk-Private in the current user profile, with a private attachments folder. Set HESHLYNK_HOME to select a different data folder. Only http://127.0.0.1:8795/ on the same PC can connect. Stop with Ctrl+C before copying the entire data directory for backup. Protect that copy as sensitive data.

The live app never uses this process. These are independent accounts. This is not a migration or a backup of the online service. Do not switch the live URL to a fresh database. A cutover needs a verified full export of the old database and outstanding files, a consistent import, account and key checks, and a rollback plan. The current signed Android wrapper is tied to the existing origin. Keep it there unless you rebuild it for a new verified origin.

## Live deployment and recovery

The public URL and Android app still use the same origin. The public Worker serves the app and passes authenticated API traffic to the private Heshlynk Worker in the owner's Cloudflare account. That Worker uses the owner's D1 binding. The file bucket remains at the original origin, accessed through a separate server credential. Workers stay online independently of the PC, subject to the providers' availability and free quotas. No R2 subscription was created on the owner's account.

The original database is retained at its pre-switch state. Do not route users back to this stale database, deploy a pre-migration build or switch the signed APK to a new origin. Post-migration messages are written to the owner's database. The original data will remain at the previous host until separately retired. The migration handler is absent from the final release.

The owner's deployment folder is Heshlynk-Private under the Windows user profile, outside the site. Its worker/api.toml points to the account D1 binding and names the public app origin. To build an updated API-only module, set HESH_WORKER_FILE to an absolute output filename outside the checkout, run the assembly command, and deploy the resulting api.mjs using that separate API Worker config. Keep the server-only settings in place. To enable Cloudflare Assist on the private API, configure an AI binding named AI on Workers Free. The standard self-hosting sample is for a new installation. Keep all real accounts, deployment configuration, backups, credentials and API tokens outside the release ZIP.

### PC backup

The Windows task **Heshlynk SQLite Backup** runs at 19:30 local time and at sign-in, skipping a run when a verified backup is less than 22 hours old. The PC must be online and the user's Wrangler login valid to take a new backup. Check backups/status.txt after extended downtime. The first verified backup is preserved separately and seven generated daily slots rotate. The task downloads the SQL export to the private folder, builds SQLite, verifies its integrity and foreign keys, protects it with Windows DPAPI, and decrypts a test copy before publishing. Temporary files are removed at the end. Protect the folder, especially if the PC loses power during an export.

These are account and durable chat archives. Temporary media, disappearing messages, view-once data, active sessions, push grants, call signaling and server service keys are excluded. Ordinary encrypted messages still require the associated account keys. Preserve important downloaded files separately. The regular PC database is a separate installation. The task never overwrites it. DPAPI requires this user's Windows credentials and profile, so these archives alone are insufficient for recovery after loss of the PC.

From PowerShell 7 in Heshlynk-Private, run the following commands to check the newest archive. To extract a copy for recovery, use the last command with a fresh destination. The extracted database contains private account information. Protect it and never put it in a web root.

```powershell
$latest = Get-ChildItem ./backups -Filter *.sqlite.dpapi | Sort-Object LastWriteTimeUtc -Descending | Select-Object -First 1
./archive.ps1 -Verify $latest.FullName
./archive.ps1 -Restore $latest.FullName -Destination (Join-Path $PWD 'recovery.sqlite')
```

The backup scripts expect runtime/node.exe, deploy/node_modules/wrangler/bin/wrangler.js, account.txt containing the owner's account ID, and worker/api.toml in the private folder. All of these were configured locally. The script and check helper are included in the source package without private files.

### Optional portable copy

Keep `portable-backup.mjs` next to `archive.ps1` and `archive-check.mjs`. In an interactive PowerShell 7 window, set `HESHLYNK_BACKUP_COPY_DIR` to an absolute folder on a trusted second disk. Run the backup manually. The scheduled `-IfDue` task remains unattended and saves only DPAPI archives.

```powershell
$env:HESHLYNK_BACKUP_COPY_DIR = 'E:\Heshlynk-Backups'
./archive.ps1
```

Enter a long unique passphrase twice at the hidden prompt. It is never saved by the app. Keep it safe separately. The verified DPAPI copy is written first. If the optional copy fails, the DPAPI copy remains usable. Portable copies have unique names and no automatic deletion. Review available storage regularly.

The .hlb file has a newline-terminated authenticated JSON header, ciphertext and a 16-byte authentication tag. The header records version 1, scrypt parameters N=131072, r=8, p=1, a fresh 16-byte salt, a 32-byte key length, AES-256-GCM and a fresh 12-byte IV. Each portable copy is decrypted to a private temporary folder and checked with SQLite before publication. Temporary plaintext is removed on normal exit. Use a trusted encrypted disk with enough temporary space.

To verify on another computer with Node 24.2+ and the source package, run the first command from the project directory. The second command optionally extracts to a new private path after authentication and integrity checks. Use `node portable-backup.mjs check` in place of `npm run restore-check --` if working from the private scripts directory without package.json. Passphrases do not belong in arguments, environment variables or scripts.

```sh
npm run restore-check -- "/path/to/archive.hlb"
npm run restore-check -- "/path/to/archive.hlb" "/private/new-recovery.sqlite"
```

For a future domain move, follow [MIGRATION.md](MIGRATION.md). That plan does not change the current APK or origin.
