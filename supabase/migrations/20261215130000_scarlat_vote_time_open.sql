-- How long a case was open on scar.lat when the vote was cast, in seconds.
-- Measured in the browser without cookies or storage: paused while the tab is hidden, capped at 30 minutes.
-- Null for older votes and for votes from the logo page (no case viewer there).
alter table public.scarlat_votes
  add column if not exists time_open_s integer check (time_open_s between 0 and 1800);
