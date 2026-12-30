# Heshlynk beta checks

## What the tests establish

| Check | Evidence | Limit |
| --- | --- | --- |
| Concurrent messaging | [100 authenticated local sessions](launch-checks.mjs) in ten groups, 100 direct messages, 100 encrypted group messages retried with the same identifiers, nine eligible group notifications per member | Uses a local Worker harness and SQLite. No production traffic or handset delivery measurement. |
| Call signaling | 50 pairs exchange setup, answer and hang-up events in the same test | No live audio, video or mobile radio traffic in this test. |
| Notifications | [Group tests](group-alert-checks.mjs) check membership, mute, quiet hours, disabled alerts, duplicate delivery and provider failures | Provider simulations cannot prove that a locked phone will wake. |
| Media | [Large-file check](verify-large.mjs) verifies direct and group transfers with synthetic 500 MiB content and checks cleanup | Temporary space is shared across users. |
| Translation | [Model checks](model-checks.mjs) use installed language files for twenty directions | Examples cover common sentences. Review translated text before relying on it. |

## Deployment checks

- Apply D1 migration 0023 after 0022, once. Back up before migrating. Keep the HUB binding, the existing VAPID keys and the authenticated gateway.
- Configure `FCM_SERVICE_ACCOUNT` only on the private API Worker. Use a sender with permission to create FCM messages. The Android client configuration must belong to that project. Browsers use Web Push.
- Configure `TURN_KEY_ID` and `TURN_API_TOKEN` on the private Worker. Check a relay connection on different networks. [Cloudflare pricing](https://developers.cloudflare.com/realtime/sfu/platform/pricing/) includes 1,000 GB of shared monthly TURN and SFU egress, then $0.05 per additional GB.
- For the Android 3.1 release, verify the signing certificate, build with `node assemble.mjs --fcm` and compare the public APK hash with the signed local file. Test the downloaded APK as an in-place upgrade. Cold-start three times and check the login screen or inbox. Avoid rolling back to 3.0, which has a startup crash.
- Before expanding, watch Worker requests and CPU errors, D1 rows read and written, Durable Object usage, pending file bytes, relay egress, mail errors and notification failures. Keep message text, credentials and device identifiers out of diagnostics.

## Invite in waves

The default app limits are 60 sign-up emails per UTC day, 40 per public IP per day, and a separate 30 for existing accounts. Resends count. Start with about 30 invitations per day, especially on shared Wi-Fi. Leave room for retries and account recovery. Check the [mail provider quota](https://developers.google.com/apps-script/guides/services/quotas), [Workers limits](https://developers.cloudflare.com/workers/platform/limits/), [D1 limits](https://developers.cloudflare.com/d1/platform/limits/) and [Durable Object pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/) before increasing traffic.

For object storage, the application allows 500 MiB per upload, 2 GiB pending per sender and 4 GiB pending across the relay. Files waiting for delivery still use space. Pause invitations if quota errors, delayed delivery or failed calls appear.

## Check on two phones and a third group account

1. Upgrade over the previous APK without uninstalling. Open the app once, sign in and allow notifications. Verify a fresh email sign-up and a second password login.
2. Use one phone on Wi-Fi and the other on mobile data. With the receiving screen locked, send a direct message and a group post. Check for one alert each. Repeat with a muted group, quiet hours and notifications off. Check a browser with the app tab closed.
3. Call in both directions. Answer from the lock screen, decline a second call and check that ringing stops. Try Bluetooth and switch networks. Check the Direct or Relay label, sound and video on both ends.
4. Retry an offline text after reconnecting. Send an original photo and a file, confirm the downloaded bytes and verify that delivery releases pending storage.
5. If something fails, send the device model, app version, network type, local time and steps through **Settings → Help**. Leave out passwords, codes and private conversations.
