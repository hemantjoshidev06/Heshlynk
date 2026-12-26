CREATE TABLE members (
 id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, handle TEXT UNIQUE NOT NULL,
 name TEXT NOT NULL, bio TEXT NOT NULL DEFAULT '', photo TEXT NOT NULL DEFAULT '',
 verifier TEXT NOT NULL, pub TEXT NOT NULL, wrapped TEXT NOT NULL, google TEXT UNIQUE,
 prefs TEXT NOT NULL DEFAULT '{}', seen INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE devices (
 token TEXT PRIMARY KEY, id TEXT UNIQUE NOT NULL, owner TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
 label TEXT NOT NULL, active INTEGER NOT NULL, expires INTEGER NOT NULL, endpoint TEXT UNIQUE
);
--> statement-breakpoint
CREATE INDEX own_devices ON devices(owner);
--> statement-breakpoint
CREATE TABLE links (
 pair TEXT PRIMARY KEY, src TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
 dst TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE, accepted INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE INDEX sent_links ON links(src);
--> statement-breakpoint
CREATE INDEX received_links ON links(dst);
--> statement-breakpoint
CREATE TABLE sides (
 owner TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE, peer TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
 blocked INTEGER DEFAULT 0, archived INTEGER DEFAULT 0, muted INTEGER DEFAULT 0,
 theme TEXT DEFAULT '', cleared INTEGER DEFAULT 0, typing INTEGER DEFAULT 0, got INTEGER DEFAULT 0, opened INTEGER DEFAULT 0,
 PRIMARY KEY(owner,peer)
);
--> statement-breakpoint
CREATE TABLE letters (
 id INTEGER PRIMARY KEY AUTOINCREMENT, pair TEXT NOT NULL REFERENCES links(pair) ON DELETE CASCADE,
 author TEXT NOT NULL, body TEXT NOT NULL, at INTEGER NOT NULL, expires INTEGER, edited INTEGER DEFAULT 0,
 flags INTEGER DEFAULT 0, silent INTEGER DEFAULT 0, pinned INTEGER DEFAULT 0, moment INTEGER DEFAULT 0, onceonly INTEGER DEFAULT 0, media INTEGER DEFAULT 0,
 ra TEXT DEFAULT '', rb TEXT DEFAULT '', sa INTEGER DEFAULT 0, sb INTEGER DEFAULT 0
);
--> statement-breakpoint
CREATE INDEX conversation ON letters(pair,at,id);
--> statement-breakpoint
CREATE INDEX disappearing ON letters(expires) WHERE expires IS NOT NULL;
--> statement-breakpoint
CREATE TABLE parcels (
 letter INTEGER NOT NULL REFERENCES letters(id) ON DELETE CASCADE, part INTEGER NOT NULL, payload TEXT NOT NULL,
 owner TEXT NOT NULL, expires INTEGER NOT NULL, bytes INTEGER NOT NULL, PRIMARY KEY(letter,part)
);
--> statement-breakpoint
CREATE INDEX parcel_expiry ON parcels(expires);
--> statement-breakpoint
CREATE TABLE calls (
 id TEXT PRIMARY KEY, pair TEXT NOT NULL REFERENCES links(pair) ON DELETE CASCADE, caller TEXT NOT NULL, video INTEGER NOT NULL,
 at INTEGER NOT NULL, status TEXT NOT NULL, offer TEXT, answer TEXT, updated INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX call_pair ON calls(pair,at);
--> statement-breakpoint
CREATE TABLE service_keys (id TEXT PRIMARY KEY, value TEXT NOT NULL);
