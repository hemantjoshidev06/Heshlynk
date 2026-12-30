-- A group notification is a wake-up only. No text, preview, file or room key.
ALTER TABLE circle_members ADD COLUMN muted INTEGER NOT NULL DEFAULT 0 CHECK(muted IN (0,1));
--> statement-breakpoint
ALTER TABLE devices ADD COLUMN group_fid TEXT;
--> statement-breakpoint
CREATE UNIQUE INDEX group_installation ON devices(group_fid) WHERE group_fid IS NOT NULL;
--> statement-breakpoint
CREATE TABLE circle_alerts (
 device TEXT NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
 proof TEXT NOT NULL,
 seq INTEGER NOT NULL REFERENCES circle_posts(seq) ON DELETE CASCADE,
 room TEXT NOT NULL,
 person TEXT NOT NULL,
 expires INTEGER NOT NULL,
 PRIMARY KEY(device,seq),
 FOREIGN KEY(room,person) REFERENCES circle_members(room,person) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE INDEX circle_alerts_expiry ON circle_alerts(expires);
--> statement-breakpoint
CREATE INDEX circle_alerts_members ON circle_alerts(room,person);
--> statement-breakpoint
CREATE INDEX circle_alerts_posts ON circle_alerts(seq);
--> statement-breakpoint
CREATE TRIGGER clear_group_subscription AFTER UPDATE OF alert_hash,endpoint ON devices
 WHEN NEW.alert_hash IS NOT OLD.alert_hash OR NEW.endpoint IS NOT OLD.endpoint
 BEGIN
 DELETE FROM circle_alerts WHERE device=NEW.id;
 UPDATE devices SET group_fid=NULL WHERE id=NEW.id AND group_fid IS NOT NULL;
 END;
