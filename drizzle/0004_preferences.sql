ALTER TABLE sides ADD COLUMN receipt INTEGER;
--> statement-breakpoint
ALTER TABLE sides ADD COLUMN favorite INTEGER NOT NULL DEFAULT 0;
