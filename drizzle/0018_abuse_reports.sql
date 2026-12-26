CREATE TABLE abuse_reports (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 created INTEGER NOT NULL,
 reporter TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
 kind TEXT NOT NULL CHECK(kind IN ('user','group')),
 target TEXT NOT NULL,
 reason TEXT NOT NULL CHECK(reason IN ('spam','harassment','impersonation','scam','unsafe','other')),
 note TEXT NOT NULL DEFAULT '' CHECK(length(note)<=500),
 message_id INTEGER,
 message_author TEXT,
 message_text TEXT,
 CHECK((message_id IS NULL AND message_author IS NULL AND message_text IS NULL)
    OR (message_id IS NOT NULL AND message_author IS NOT NULL AND message_text IS NOT NULL AND length(message_text) BETWEEN 1 AND 10000))
);
--> statement-breakpoint
CREATE INDEX reports_by_reporter ON abuse_reports(reporter);
