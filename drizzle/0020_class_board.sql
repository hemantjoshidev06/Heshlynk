ALTER TABLE circles ADD COLUMN board_owner_only INTEGER NOT NULL DEFAULT 0 CHECK(board_owner_only IN (0,1));
--> statement-breakpoint
CREATE TABLE circle_board (
 room TEXT NOT NULL, seq INTEGER NOT NULL, author TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
 version INTEGER NOT NULL, body TEXT NOT NULL, created INTEGER NOT NULL,
 PRIMARY KEY(room,seq), FOREIGN KEY(room,seq) REFERENCES circle_posts(room,seq) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE INDEX circle_board_author ON circle_board(author);
