begin;

alter table public.reports add column if not exists deleted_at timestamptz;

create index if not exists reports_feed_cursor_idx on public.reports (created_at desc, id desc);
create index if not exists reports_corroboration_idx on public.reports (category, created_at) where photo_verified;

create or replace function public.eco_corroborations(p_ids uuid[])
returns table(report_id uuid, corroborations integer)
language sql stable set search_path = '' as $$
  select r.id, count(distinct c.wallet_address)::integer
  from public.reports r
  join public.reports c on c.category = r.category
    and c.created_at between r.created_at - interval '6 hours' and r.created_at + interval '6 hours'
    and c.photo_verified and c.deleted_at is null
    and c.wallet_address <> r.wallet_address
    and not (c.wallet_address = any(r.confirmed_by))
    and c.id::text not like '00000000-0000-4000-8000-%'
    and abs(c.lat - r.lat) <= 0.05
    and 12742 * asin(sqrt(least(1, power(sin(radians(c.lat - r.lat) / 2), 2)
      + cos(radians(r.lat)) * cos(radians(c.lat)) * power(sin(radians(c.lng - r.lng) / 2), 2)))) <= 5
  where r.id = any(p_ids) and r.photo_verified and r.deleted_at is null
    and r.id::text not like '00000000-0000-4000-8000-%'
  group by r.id;
$$;

revoke all on function public.eco_corroborations(uuid[]) from public, anon, authenticated;
grant execute on function public.eco_corroborations(uuid[]) to service_role;

commit;
