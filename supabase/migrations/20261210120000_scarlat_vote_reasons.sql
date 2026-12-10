-- Optional one-line "why" a visitor gives after voting on a logo.
-- Sent as its own row with vote = 'none' so like/dislike counts stay unchanged.
alter table public.scarlat_votes
  add column if not exists reason      text check (char_length(reason) <= 140),
  add column if not exists reason_vote text check (reason_vote in ('like', 'dislike'));
