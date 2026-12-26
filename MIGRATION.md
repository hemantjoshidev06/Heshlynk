# Move Heshlynk to a domain you own

This is a runbook for a future release. The current APK and web deployment keep their existing origin. Replace `chat.example.com` with a hostname you control. Keep the same D1 database throughout.

## 1. Prepare and test recovery

1. Record the current Worker versions, DNS, public origin, database ID, private bucket binding, secret names, Android signing fingerprint and highest shipped version code. Secure the signing key offline. Keep secrets out of Git.
2. Verify a fresh DPAPI archive and a portable copy on another machine. Also record a D1 recovery point. The sanitized archives deliberately omit sessions, temporary media and expiring messages. They cannot restore this live state.
3. Check the actual D1 tables and indexes before applying missing migrations in order through 0014. A manually installed schema may be ahead of its migration ledger. Never replay an ALTER on an existing column. Rehearse with disposable accounts, a staging database and a private staging bucket.
4. Tell users to finish queued sends, save recovery keys and export important chats and downloaded files. Browser storage, push subscriptions, lock preferences and drafts belong to an origin. Users will sign in again and re-enable notifications. Never pass session tokens or private keys in a redirect.

## 2. Route the new origin

1. Use an active Cloudflare zone. For a Worker serving the whole hostname, attach a [Custom Domain](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/) to the public Worker in Settings → Domains & Routes. Cloudflare creates the DNS record and certificate. Wait for valid HTTPS. If a proxied origin already exists, configure a [Worker route](https://developers.cloudflare.com/workers/configuration/routing/routes/) for `chat.example.com/*` instead. Resolve overlapping routes before launch.
2. Deploy the full public build from `node assemble.mjs --upgrade` to the new edge. Do not expose the private backend-only bundle as the website. Initially use the same private upstream and gateway authentication as the existing public site. Keep `HESH_SITE` pointing at the current object relay while it still owns pending files. Verify server-to-server connectivity and the exact trusted origins. Keep browser requests same-origin under the existing CSP.
3. Before retiring the relay, prepare the target Worker with the same DB, AI binding, service secrets, private BUCKET and exactly one active cleanup schedule. In a single-Worker deployment omit `HESH_SITE` and `HESH_UPSTREAM` so the full build serves pages and handles the API directly. In a split deployment retain the gateway, set `HESH_SITE` to the new gateway only after moving objects, and keep `HESH_GATE` and `HESH_FILES` matched on both sides.
4. Update allowed OAuth callbacks if enabled, email links, QR destinations, install metadata and push click targets. Confirm that foreign origins cannot post and no API credentials appear in HTML, logs or service worker caches.

## 3. Move temporary attachments

1. Reuse the private bucket if the new Worker has access. Otherwise provision a private destination only after reviewing cost and account limits. Keep all public bucket access disabled.
2. Prefer a controlled drain. Pause new attachment uploads on both origins while text and calls keep working. Let undelivered transfers finish or expire under their original policy. Inspect live parcel and relay references. Switch when none remain. Never extend a view-once lifetime for migration.
3. If a drain is impossible, prepare a private migration tool before cutover. Freeze file mutations briefly, use the old authenticated relay or a permitted bucket binding, and copy only referenced, unexpired ciphertext under identical keys using the [R2 Workers API](https://developers.cloudflare.com/r2/api/workers/workers-api-reference/). Verify byte counts and SHA-256 on both copies. Reconcile acknowledgments and deletions before resuming. Keep D1 references, ownership, TTLs and one-use semantics intact. Never expose a public download path.
4. Switch all file reads, acknowledgments and cleanup together. Test normal delivery, offline delivery, one-time opening, deletion and expiry with two accounts. Already delivered device-only files cannot be moved from the server.

## 4. Rebuild and distribute Android

1. Update the fixed HOST in `android/Launcher.java` and review the other origin checks in the updater, native alerts and web assets. Continue to load only trusted HTTPS pages. Keep package `app.heshlynk.messenger` and the same release signing key. Increase versionCode above every distributed build and update versionName.
2. For verified HTTPS App Links, add a separate autoVerify VIEW intent filter with DEFAULT and BROWSABLE for the new HTTPS host. Retain the existing custom scheme and ignore untrusted paths and parameters. The current custom scheme alone does not register HTTPS links.
3. Follow `android/README.md` to build and sign using `./android/build.ps1 -Store <private-keystore>`. Check the signing certificate with apksigner. Verify the generated `android/assetlinks.json` contains the installed package and release SHA-256 fingerprint. Serve it at `https://chat.example.com/.well-known/assetlinks.json` as public HTTPS JSON with status 200, without authentication or redirects. Follow [Android Digital Asset Links](https://developer.android.com/training/app-links/configure-assetlinks).
4. Reassemble after signing so `release.json` matches the exact APK, version and hash. Offer the signed update from both origins before any navigation redirect. Test upgrading an existing installation and a clean install. On Android 12+ use [App Links verification](https://developer.android.com/training/app-links/verify-applinks) and inspect the result.

```sh
adb shell pm verify-app-links --re-verify app.heshlynk.messenger
adb shell pm get-app-links app.heshlynk.messenger
```

## 5. Redirect in stages and keep a rollback path

1. Test registration, login with existing keys, private history, group rotation, old posts, notifications, calls with and without relay, media and app updates on Wi-Fi and mobile data. Confirm the old APK can still update on its fixed origin.
2. Use a temporary redirect only for ordinary browser GET navigations to known landing pages. Strip sensitive query strings and fragments. Keep the old APK's WebView on a working upgrade page. Exempt the API, file relay, asset links, service worker, update metadata, APK, authentication callbacks and existing push endpoints. Adjust the old service worker so cached pages cannot trap users. Test recovery from an offline launch.
3. Monitor failed requests, decryption errors, expired objects and update adoption. Roll back by disabling redirects and restoring the prior Worker bindings and versions while keeping the same live D1 and active object store. Reconcile any new objects before changing storage back. Never replace newer messages with an old snapshot or revert to a server that ignores key versions.
4. Only after adoption, switch eligible browser navigations to permanent redirects. Keep the old update path while any old APK depends on it. Revoke retired service credentials and remove obsolete encrypted duplicates after verification.
