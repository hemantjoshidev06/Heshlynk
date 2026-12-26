CREATE TABLE circles (
 id TEXT PRIMARY KEY,
 creator TEXT REFERENCES members(id) ON DELETE SET NULL,
 creator_pub TEXT NOT NULL,
 title TEXT NOT NULL,
 created INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE circle_members (
 room TEXT NOT NULL REFERENCES circles(id) ON DELETE CASCADE,
 person TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
 envelope TEXT NOT NULL,
 joined INTEGER NOT NULL DEFAULT 0,
 seen INTEGER NOT NULL DEFAULT 0,
 PRIMARY KEY(room,person)
);
--> statement-breakpoint
CREATE INDEX circle_directory ON circle_members(person,room);
--> statement-breakpoint
CREATE TABLE circle_posts (
 seq INTEGER PRIMARY KEY AUTOINCREMENT,
 room TEXT NOT NULL REFERENCES circles(id) ON DELETE CASCADE,
 author TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
 nonce TEXT NOT NULL,
 body TEXT NOT NULL,
 created INTEGER NOT NULL,
 UNIQUE(room,author,nonce)
);
--> statement-breakpoint
CREATE INDEX circle_timeline ON circle_posts(room,seq);
