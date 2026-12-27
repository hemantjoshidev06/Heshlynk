ALTER TABLE circle_posts ADD COLUMN media INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE file_relay ADD COLUMN post INTEGER REFERENCES circle_posts(seq) ON DELETE SET NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX relay_group_post ON file_relay(post) WHERE post IS NOT NULL;
--> statement-breakpoint
CREATE TABLE circle_parts (
 seq INTEGER NOT NULL REFERENCES circle_posts(seq) ON DELETE CASCADE,
 part INTEGER NOT NULL, payload TEXT NOT NULL, owner TEXT NOT NULL,
 expires INTEGER NOT NULL, bytes INTEGER NOT NULL, PRIMARY KEY(seq,part)
);
--> statement-breakpoint
CREATE INDEX circle_parts_expiry ON circle_parts(expires);
--> statement-breakpoint
CREATE TABLE circle_downloads (
 seq INTEGER NOT NULL REFERENCES circle_posts(seq) ON DELETE CASCADE,
 person TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
 PRIMARY KEY(seq,person)
);
--> statement-breakpoint
CREATE TABLE circle_reactions (
 seq INTEGER NOT NULL REFERENCES circle_posts(seq) ON DELETE CASCADE,
 person TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
 version INTEGER NOT NULL, body TEXT NOT NULL, PRIMARY KEY(seq,person)
);
--> statement-breakpoint
CREATE INDEX circle_reaction_author ON circle_reactions(person);
