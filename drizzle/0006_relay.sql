CREATE TABLE file_relay (
 object_key TEXT PRIMARY KEY,
 letter INTEGER UNIQUE REFERENCES letters(id) ON DELETE SET NULL,
 owner TEXT NOT NULL,
 bytes INTEGER NOT NULL,
 staged INTEGER NOT NULL DEFAULT 1,
 expires INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX file_relay_owner ON file_relay(owner);
--> statement-breakpoint
CREATE INDEX file_relay_expiry ON file_relay(expires);
