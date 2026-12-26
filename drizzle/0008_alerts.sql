ALTER TABLE devices ADD COLUMN alert_hash TEXT;
--> statement-breakpoint
CREATE UNIQUE INDEX alert_device ON devices(alert_hash) WHERE alert_hash IS NOT NULL;
--> statement-breakpoint
ALTER TABLE devices ADD COLUMN via_android INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
CREATE TABLE alert_links (
 ticket TEXT PRIMARY KEY, device TEXT NOT NULL UNIQUE REFERENCES devices(id) ON DELETE CASCADE, expires INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE alert_queue (
 proof TEXT NOT NULL,
 device TEXT NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
 letter INTEGER NOT NULL REFERENCES letters(id) ON DELETE CASCADE,
 expires INTEGER NOT NULL, PRIMARY KEY(device,letter)
);
--> statement-breakpoint
CREATE INDEX alert_expiry ON alert_queue(expires);
--> statement-breakpoint
CREATE INDEX alert_letter ON alert_queue(letter);
