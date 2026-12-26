-- Bound unread counts and last-incoming checks to the relevant author.
CREATE INDEX IF NOT EXISTS incoming_letters ON letters(pair,author,at,id,silent,expires);
