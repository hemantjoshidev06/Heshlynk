ALTER TABLE circle_posts ADD COLUMN edited INTEGER;
--> statement-breakpoint
ALTER TABLE circle_members ADD COLUMN hidden_revision INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
CREATE UNIQUE INDEX circle_post_room_seq ON circle_posts(room,seq);
--> statement-breakpoint
CREATE TABLE circle_hidden (
 room TEXT NOT NULL,
 person TEXT NOT NULL,
 seq INTEGER NOT NULL,
 PRIMARY KEY(room,person,seq),
 FOREIGN KEY(room,person) REFERENCES circle_members(room,person) ON DELETE CASCADE,
 FOREIGN KEY(room,seq) REFERENCES circle_posts(room,seq) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE INDEX circle_hidden_post ON circle_hidden(room,seq);
--> statement-breakpoint
CREATE TRIGGER circle_post_hidden AFTER INSERT ON circle_hidden BEGIN
 UPDATE circle_members SET hidden_revision=hidden_revision+1 WHERE room=NEW.room AND person=NEW.person;
END;
--> statement-breakpoint
CREATE TRIGGER circle_post_edited AFTER UPDATE OF body ON circle_posts BEGIN
 UPDATE circles SET revision=revision+1 WHERE id=NEW.room;
END;
