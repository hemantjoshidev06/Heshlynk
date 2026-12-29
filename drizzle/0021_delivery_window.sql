-- NULL means no delivery yet. Already delivered rows have no historical
-- timestamp, so migration cannot grant them a fresh recall period.
ALTER TABLE letters ADD COLUMN delivered_at INTEGER;
--> statement-breakpoint
ALTER TABLE circle_posts ADD COLUMN delivered_at INTEGER;
--> statement-breakpoint
UPDATE letters SET delivered_at=1 WHERE EXISTS (
 SELECT 1 FROM links l JOIN sides s ON s.peer=letters.author
 AND s.owner=CASE WHEN l.src=letters.author THEN l.dst ELSE l.src END
 WHERE l.pair=letters.pair AND max(coalesce(s.got,0),coalesce(s.opened,0))>=letters.at
);
--> statement-breakpoint
UPDATE circle_posts SET delivered_at=1 WHERE EXISTS (
 SELECT 1 FROM circle_members m WHERE m.room=circle_posts.room
 AND m.person<>circle_posts.author AND m.seen>=circle_posts.seq
);
--> statement-breakpoint
-- Both background notification acknowledgements and foreground sync move
-- the same delivery cursor. A later device cannot reset the first timestamp.
CREATE TRIGGER first_letter_delivery AFTER UPDATE OF got ON sides
WHEN NEW.got>coalesce(OLD.got,0)
BEGIN
 UPDATE letters SET delivered_at=CAST(round((julianday('now')-2440587.5)*86400000) AS INTEGER)
 WHERE pair=CASE WHEN NEW.owner<NEW.peer THEN NEW.owner||'.'||NEW.peer ELSE NEW.peer||'.'||NEW.owner END
 AND author=NEW.peer AND at>coalesce(OLD.got,0) AND at<=NEW.got AND delivered_at IS NULL;
END;
