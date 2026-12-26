-- Only pending notifications keep a sealed excerpt. Delivery ACK deletes it.
ALTER TABLE alert_queue ADD COLUMN preview TEXT;
--> statement-breakpoint
CREATE INDEX live_incoming_call ON calls(at DESC) WHERE status='ringing';
