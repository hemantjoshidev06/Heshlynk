-- Same ordering as ra/rb and sa/sb. Existing messages remain visible.
ALTER TABLE letters ADD COLUMN hidden_a INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE letters ADD COLUMN hidden_b INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE sides ADD COLUMN hidden_revision INTEGER NOT NULL DEFAULT 0;
