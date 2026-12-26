ALTER TABLE letters ADD COLUMN nonce TEXT;
--> statement-breakpoint
CREATE UNIQUE INDEX delivery_once ON letters(author,nonce) WHERE nonce IS NOT NULL;
--> statement-breakpoint
ALTER TABLE links ADD COLUMN ttl INTEGER;
--> statement-breakpoint
ALTER TABLE links ADD COLUMN space TEXT;
--> statement-breakpoint
ALTER TABLE links ADD COLUMN revision INTEGER NOT NULL DEFAULT 0;
