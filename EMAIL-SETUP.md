# Heshlynk email verification

New public accounts need an eight-digit sign-up code, including when starting with Google. Missing mail configuration pauses registration. Existing unverified accounts can sign in with their password while mail is off. Once mail is configured, their next password sign-in also requires a login code. Existing signed-in sessions continue. The local SQLite preview can create offline test accounts.

The production setting is **LOGIN_REQUIRE_CODE=0**. Verified users log in with their username or email and password. A high-risk login can still require an email challenge after repeated failures. New sign-ups and the first login for an older unverified account require verification. The Gmail option below works without a custom domain.

In Settings → Security, an unlocked device can use **Reset by email** to rewrap its key and revoke other sessions. A fresh device needs a saved recovery key. By default it also needs an email code when delivery is enabled. A user can explicitly allow key-only reset when generating a new key. Protect it like a password. Resetting consumes that key. A mailbox by itself cannot unlock encrypted messages on a fresh device.

For deployments requiring a stricter login policy, set **LOGIN_REQUIRE_CODE=1** on the account Worker to require a new code on every password sign-in once delivery is configured. Email sign-in requests the first code automatically. With a username, enter the associated email after the password check. Test using a second browser while keeping your current session open. Sign-up, sign-in and recovery codes are separate.

## Gmail option without a custom domain

Use a dedicated sender when possible. Recipients can see the sending Gmail address. Google [MailApp](https://developers.google.com/apps-script/reference/mail/mail-app) can send mail without reading your inbox. [Apps Script quotas](https://developers.google.com/apps-script/guides/services/quotas) apply to all scripts under that account. Keep daily budgets below the quota. Do not enable both providers. Gmail takes priority.

1. Create a private [Apps Script project](https://script.google.com/home/projects/create). Replace the starter file with [Code.gs](gmail/Code.gs) and save it. Never put secrets in that file.
2. Under **Project Settings → Script properties**, set **MAIL_KEY** to a new random 32-byte base64url key. Use a different key from OTP_SECRET and the owner key.
3. Run **authorize** and approve sending from your chosen account. [Deploy as a web app](https://developers.google.com/apps-script/guides/web), execute as yourself and allow anyone to reach the endpoint. The handler only accepts freshly signed requests with fixed templates. Keep project edit access private.
4. Use Worker secrets **GOOGLE_MAIL_URL** for the deployment URL ending in /exec, **GOOGLE_MAIL_SECRET** for the same MAIL_KEY, and an independent **OTP_SECRET** of at least 32 characters. On this installation the account Worker is **heshlynk-api**. Keep the existing OTP_SECRET unchanged. In [Cloudflare](https://dash.cloudflare.com/) open **Workers & Pages → heshlynk-api → Settings → Variables and Secrets**. Add both GOOGLE_MAIL values as Secret and deploy together. Do this only after the authorize function succeeds and you confirm the sending address. The endpoint also supports a signed check with purpose **probe** to verify access and available quota without sending mail.
5. Confirm the live config returns mail enabled and try a real code. If delivery fails remove both GOOGLE_MAIL secrets to pause sign-ups and avoid locking out existing password users. Never share the signing keys, account passwords or verification codes.

## Resend option

## 1. Verify the sending domain

1. Sign in to [Resend Domains](https://resend.com/domains) and select **Add Domain**. Use a subdomain of a domain you control, such as `mail.example.com`. Substitute your domain wherever this example appears. A personal Gmail address or the shared `workers.dev` hostname cannot serve as the sender domain. The app can keep its current website address. [Resend domain requirements](https://resend.com/docs/dashboard/domains/introduction)
2. Choose the sending region. In the DNS provider for your domain, add the **sending** records exactly as Resend shows them. In Cloudflare, open the zone and go to **DNS → Records → Add record**.
3. Add the return-path MX record with its displayed name, target and priority. Add the SPF TXT record at the indicated return-path name. Add the DKIM TXT record at the displayed selector name. For a subdomain these names may look like `send.mail` and `resend._domainkey.mail`. Avoid appending the domain twice. Use Resend's actual records. Leave your existing inbox MX records intact and leave inbound receiving disabled. [Resend guide for Cloudflare DNS](https://resend.com/docs/guides/dns/cloudflare)
4. Select **Verify DNS Records** in Resend. Wait for **Verified** before enabling mail. In [API Keys](https://resend.com/api-keys), create a sending-only key restricted to this domain. Save it in a password manager. [Resend API key controls](https://resend.com/docs/dashboard/api-keys/introduction)

## 2. Set secrets on the account Worker

Open **Cloudflare → Workers & Pages → heshlynk-api → Settings → Variables and Secrets**. Add each missing item as a **Secret**. Deploy the changes together. The website Worker named `heshlynk` does not need these values. [Cloudflare Worker secrets](https://developers.cloudflare.com/workers/configuration/secrets/)

| Secret | Value |
|---|---|
| `OTP_SECRET` | Independent random secret, at least 32 random bytes encoded as base64. Leave the existing value in place. Rotating it invalidates outstanding codes. |
| `MAIL_FROM` | Sender on the verified domain, for example `Heshlynk <verify@mail.example.com>` |
| `RESEND_API_KEY` | The restricted sending key from Resend. Set it last if adding secrets separately. |

On the deployment PC, these PowerShell commands are an alternative to the dashboard. Wrangler prompts privately for each missing sender setting. Enter the values only in the secure prompt.

```powershell
$root = "$env:USERPROFILE/Heshlynk-Private"
Set-Location "$root/worker"
$cli = "$root/deploy/node_modules/wrangler/bin/wrangler.js"
node $cli secret put MAIL_FROM --config api.toml
node $cli secret put RESEND_API_KEY --config api.toml
```

Only for a fresh Worker with no OTP secret, run this once before the sender commands.

```powershell
node -e "process.stdout.write(require('node:crypto').randomBytes(32).toString('base64'))" | node $cli secret put OTP_SECRET --config api.toml
```

Keep values out of source control, the app, screenshots and chat. No new database migration is needed.

## 3. Confirm delivery

1. Reopen the app and choose **Create account → Send code** with an inbox you control. Use the eight digits within ten minutes. A wrong or missing code must leave you signed out. If the username is taken, retry with another username and the same unexpired code.
2. Sign in to an older unverified test account. A wrong password must fail. With the correct password the existing verification field opens. For a username login, also enter the registered email address. Select **Send code**, enter the login code and sign in again.
3. Sign out and back in. Verification should persist. The separate challenge for repeated failed sign-ins can still require another code. Reset, login and sign-up codes have different purposes.
4. Check [Resend logs](https://resend.com/emails) if delivery fails. Confirm the exact sender domain and the key's permission. Sending uses [Resend's email endpoint](https://resend.com/docs/api-reference/emails/send-email). The app's default daily budgets are 60 sign-up codes and 30 login or reset codes combined. Keep provider limits and any other uses of the same account in mind.
