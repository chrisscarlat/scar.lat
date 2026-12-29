-- Private storage for the city list (DB-IP Lite), read only by the scarlat-vote function.
insert into storage.buckets (id, name, public) values ('geo', 'geo', false) on conflict (id) do nothing;

-- Long-term storage: likes are kept for good, but after 24 months nothing in a row points to one visit any more.
-- Kept: image, project, like / dislike, country, city, language, device, month, comment.
-- Coarser: the time becomes the month, the viewing time is rounded to 30 seconds, a row with a comment loses its city.
create or replace function public.scarlat_votes_long_term() returns integer
language plpgsql security invoker set search_path = '' as $$
declare n integer;
begin
  update public.scarlat_votes v
     set created_at  = date_trunc('month', v.created_at, 'UTC'),
         client_ts   = null,
         time_open_s = least(1800, round(v.time_open_s / 30.0) * 30)::integer,
         city        = case when v.reason is null then v.city end,
         location    = case when v.reason is null or v.via_proxy then v.location else coalesce(v.country, 'Unknown') end
   where v.created_at < now() - interval '24 months'
     and (v.created_at <> date_trunc('month', v.created_at, 'UTC') or v.client_ts is not null);
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.scarlat_votes_long_term() from public, anon, authenticated;

-- every night at 03:20 UTC (same name = replaced, not added twice)
select cron.schedule('scarlat-votes-long-term', '20 3 * * *', 'select public.scarlat_votes_long_term()');
