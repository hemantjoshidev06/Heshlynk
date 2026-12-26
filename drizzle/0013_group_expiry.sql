ALTER TABLE circles ADD COLUMN ttl INTEGER NOT NULL DEFAULT 0 CHECK(ttl IN (0,3600,86400,604800));
--> statement-breakpoint
ALTER TABLE circles ADD COLUMN revision INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE circle_posts ADD COLUMN expires INTEGER;
--> statement-breakpoint
CREATE INDEX circle_expiry ON circle_posts(expires) WHERE expires IS NOT NULL;
--> statement-breakpoint
CREATE TRIGGER circle_post_removed AFTER DELETE ON circle_posts BEGIN
 UPDATE circles SET revision=revision+1 WHERE id=OLD.room;
END;
