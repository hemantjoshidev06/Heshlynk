CREATE TABLE rooms (
 id TEXT PRIMARY KEY NOT NULL,
 owner_token TEXT NOT NULL,
 owner_key TEXT NOT NULL,
 guest_token TEXT,
 guest_key TEXT,
 opened INTEGER NOT NULL DEFAULT 0,
 created INTEGER NOT NULL,
 expires INTEGER NOT NULL,
 owner_ack TEXT,
 guest_ack TEXT
);
--> statement-breakpoint
CREATE INDEX rooms_expiry ON rooms(expires);
--> statement-breakpoint
CREATE TABLE events (
 seq INTEGER PRIMARY KEY AUTOINCREMENT,
 room TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
 sender INTEGER NOT NULL,
 sent INTEGER NOT NULL,
 payload TEXT NOT NULL,
 size INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX events_room ON events(room,seq);
--> statement-breakpoint
CREATE TABLE quotas (
 bucket TEXT PRIMARY KEY NOT NULL,
 count INTEGER NOT NULL,
 expires INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX quota_expiry ON quotas(expires);
