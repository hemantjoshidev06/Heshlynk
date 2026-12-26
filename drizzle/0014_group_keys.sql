ALTER TABLE circles ADD COLUMN version INTEGER NOT NULL DEFAULT 1;
--> statement-breakpoint
ALTER TABLE circles ADD COLUMN roster INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE circles ADD COLUMN pending INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE circles ADD COLUMN mutation TEXT;
--> statement-breakpoint
ALTER TABLE circle_posts ADD COLUMN version INTEGER NOT NULL DEFAULT 1;
--> statement-breakpoint
CREATE TABLE circle_keys (
 room TEXT NOT NULL,
 person TEXT NOT NULL,
 version INTEGER NOT NULL,
 pub TEXT NOT NULL,
 envelope TEXT NOT NULL,
 PRIMARY KEY(room,person,version),
 FOREIGN KEY(room,person) REFERENCES circle_members(room,person) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE INDEX circle_pending ON circles(creator) WHERE pending=1;
--> statement-breakpoint
-- The previous public key stays with its envelope until the successor rotates it.
UPDATE circles SET creator=(SELECT person FROM circle_members WHERE room=circles.id ORDER BY joined DESC,person LIMIT 1),pending=1 WHERE creator IS NULL OR NOT EXISTS(SELECT 1 FROM circle_members WHERE room=circles.id AND person=circles.creator);
--> statement-breakpoint
CREATE TRIGGER circle_departure AFTER DELETE ON circle_members BEGIN
 UPDATE circles SET roster=roster+1,pending=1,
  creator=CASE WHEN creator IS NULL OR creator=OLD.person THEN
   (SELECT person FROM circle_members WHERE room=OLD.room ORDER BY joined DESC,person LIMIT 1)
   ELSE creator END WHERE id=OLD.room;
 DELETE FROM circles WHERE id=OLD.room AND NOT EXISTS(SELECT 1 FROM circle_members WHERE room=OLD.room);
END;
