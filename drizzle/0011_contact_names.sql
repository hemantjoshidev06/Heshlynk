-- One encrypted name for this owner only. Never change the peer's public profile.
ALTER TABLE sides ADD COLUMN saved_name TEXT NOT NULL DEFAULT '';
