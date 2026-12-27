# Heshlynk automatic translation brief

Implement opt-in translation for new direct and group messages. Keep the app language independent and selectable between English and Bahasa Indonesia. Allow only Hindi, English, Indonesian, German, Spanish and Nepali as source and target languages. Save the pair separately for each account on this device.

Check the specific pair using an on-device translator before enabling. Use the browser Translator API where supported and Android TranslationManager on API 31+ via the origin-checked WebMessagePort. Never transmit private text to a cloud translation service, log plaintext or introduce an API key. Explain any initial language download. Handle missing models, offline use, timeouts and oversized messages safely. Keep the draft unless the sender explicitly chooses to send the original.

Translate before encryption. Keep both versions and language codes inside the encrypted payload. Preserve URLs, mentions, line breaks, replies, edits, expiry and existing encrypted history. Render translated text first with an accessible Show original / Show translation toggle. Do not modify quoted authors, contact names or prior messages. Older clients must continue displaying the text field. Keep strict CSP and zero runtime dependencies.

Test direct messages and groups on two devices, including unsupported language pairs, offline sends, edited messages, expiry and user cancellation. Run node assemble.mjs and node --test *checks.mjs. Document device limits without promising support for every pair.
