-- Comments from visitors may now be up to 280 characters (was 140).
-- Run in the Supabase SQL editor of the Front Style project, before deploying the new scarlat-vote function.
alter table public.scarlat_votes drop constraint if exists scarlat_votes_reason_check;
alter table public.scarlat_votes add constraint scarlat_votes_reason_check check (char_length(reason) <= 280);
