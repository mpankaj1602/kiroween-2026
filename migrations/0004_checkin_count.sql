-- Spec 4: how many times the owner has checked in (POST /api/checkin or a check-in link).
-- Pings do not count. Existing owners start at 0; the marigolds on the owner screens grow from here.
ALTER TABLE checkin_state ADD COLUMN checkin_count INTEGER NOT NULL DEFAULT 0;
