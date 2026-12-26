ALTER TABLE letters ADD COLUMN viewed INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE members ADD COLUMN alias_hash TEXT;
--> statement-breakpoint
ALTER TABLE members ADD COLUMN rescue_hash TEXT;
--> statement-breakpoint
ALTER TABLE members ADD COLUMN rescue_box TEXT;
--> statement-breakpoint
ALTER TABLE members ADD COLUMN verified INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE members ADD COLUMN photo_rev INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
CREATE TABLE ink (
 pair TEXT PRIMARY KEY REFERENCES links(pair) ON DELETE CASCADE,
 game TEXT NOT NULL, artist TEXT NOT NULL, board TEXT NOT NULL,
 guess TEXT DEFAULT '', revision INTEGER NOT NULL DEFAULT 1, expires INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX ink_expiry ON ink(expires);
--> statement-breakpoint
-- A missing relay copy inside the delivery window indicates a prior open.
-- Never expose a retroactive receipt to the sender.
UPDATE letters SET viewed=2 WHERE onceonly=1 AND media=1
 AND at > (unixepoch()-259200)*1000
 AND NOT EXISTS (SELECT 1 FROM parcels WHERE letter=letters.id);
