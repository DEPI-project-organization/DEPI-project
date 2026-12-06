-- B-8: Safe Booking Deletion & History Preservation
-- Allows the terminal 'cancelled' booking status so cancellation becomes a
-- status change (history preserved) instead of a permanent DELETE.
--
-- This migration ONLY replaces the CHECK constraint on bookings.status.
-- It performs no INSERT, UPDATE, or DELETE on any row: all existing booking
-- records and statuses ('pending', 'approved', 'rejected') remain valid and
-- untouched.

ALTER TABLE bookings DROP CONSTRAINT IF EXISTS bookings_status_check;

ALTER TABLE bookings ADD CONSTRAINT bookings_status_check
  CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled'));
