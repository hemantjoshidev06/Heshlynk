ALTER TABLE devices ADD COLUMN desk_grant TEXT;
--> statement-breakpoint
ALTER TABLE abuse_reports ADD COLUMN reviewed INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE abuse_reports ADD COLUMN closed INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
CREATE INDEX report_queue ON abuse_reports(closed,reviewed,id);
--> statement-breakpoint
CREATE TABLE help_threads (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 person TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
 topic TEXT NOT NULL CHECK(topic IN ('account','chat','call','translation','other')),
 updated INTEGER NOT NULL,
 staff_unread INTEGER NOT NULL DEFAULT 1,
 user_unread INTEGER NOT NULL DEFAULT 0,
 closed INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE INDEX help_person ON help_threads(person,user_unread,id);
--> statement-breakpoint
CREATE INDEX help_queue ON help_threads(closed,staff_unread,id);
--> statement-breakpoint
CREATE TABLE help_messages (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 receipt TEXT UNIQUE,
 ticket INTEGER NOT NULL REFERENCES help_threads(id) ON DELETE CASCADE,
 created INTEGER NOT NULL,
 staff INTEGER NOT NULL,
 body TEXT NOT NULL CHECK(length(body) BETWEEN 1 AND 1500)
);
--> statement-breakpoint
CREATE INDEX messages_by_thread ON help_messages(ticket,id);
--> statement-breakpoint
CREATE TABLE account_bans (
 person TEXT PRIMARY KEY REFERENCES members(id) ON DELETE CASCADE,
 started INTEGER NOT NULL,
 until_ms INTEGER NOT NULL,
 source INTEGER NOT NULL,
 action_id TEXT NOT NULL UNIQUE
);
--> statement-breakpoint
CREATE TABLE moderation_log (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 person TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
 at INTEGER NOT NULL,
 until_ms INTEGER,
 source INTEGER NOT NULL
);
