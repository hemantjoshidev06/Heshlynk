# Heshlynk email verification

New public accounts need an eight-digit sign-up code, including when starting with Google. Missing mail configuration pauses registration. Existing unverified accounts can sign in with their password while mail is off. Once mail is configured, their next password sign-in also requires a login code. Existing signed-in sessions continue. The local SQLite preview can create offline test accounts.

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
