begin;

alter table public.treasury_anchors drop constraint if exists treasury_anchors_state_check;
alter table public.treasury_anchors add constraint treasury_anchors_state_check
  check (state in ('prepared', 'finalized', 'failed', 'expired'));

create index if not exists reports_photo_expiry_idx on public.reports (created_at) where image_url is not null;

create table if not exists public.report_photo_removals (
  bucket text not null,
  object_path text not null,
  queued_at timestamptz not null default now(),
  primary key (bucket, object_path)
);
alter table public.report_photo_removals enable row level security;
revoke all on public.report_photo_removals from public, anon, authenticated;
grant select, insert, delete on public.report_photo_removals to service_role;

create or replace function public.queue_eco_photo(p_id uuid, p_image_url text)
returns void language sql set search_path = '' as $$
  insert into public.report_photo_removals (bucket, object_path)
  select parts[1], parts[2]
  from regexp_matches(p_image_url, '^https?://[^/]+/storage/v1/object/public/([A-Za-z0-9._-]+)/([0-9]{4}-[0-9]{2}-[0-9]{2}/' || p_id::text || '\.[A-Za-z0-9.+-]+)$') AS parts
  on conflict do nothing;
$$;

create or replace function public.delete_eco_report(p_report uuid, p_wallet text)
returns boolean language plpgsql set search_path = '' as $$
declare
  photo text;
begin
  select image_url into photo from public.reports
  where id = p_report and wallet_address = p_wallet and deleted_at is null
    and id::text not like '00000000-0000-4000-8000-%'
  for update;
  if not found then return false; end if;
  if exists (select from public.treasury_anchors where report_id = p_report and state = 'prepared') then
    raise exception 'Sponsored anchor has not been reconciled' using errcode = 'PT409';
  end if;
  perform public.queue_eco_photo(p_report, photo);
  update public.reports set deleted_at = now(), description = '', location_name = null,
    lat = 0, lng = 0, gps_accuracy = null, wallet_address = '', image_url = null,
    verification_summary = null, verification_source = null, confirmed_by = '{}', confirmations = 0
  where id = p_report;
  return true;
end;
$$;

create or replace function public.retire_eco_photos()
returns integer language plpgsql set search_path = '' as $$
declare
  photo record;
  retired integer := 0;
begin
  for photo in select id, image_url from public.reports
    where image_url is not null and created_at <= now() - interval '2160 hours'
      and id::text not like '00000000-0000-4000-8000-%'
    order by created_at limit 100 for update skip locked
  loop
    perform public.queue_eco_photo(photo.id, photo.image_url);
    update public.reports set image_url = null where id = photo.id;
    retired := retired + 1;
  end loop;
  return retired;
end;
$$;

create or replace function public.confirm_eco_report(p_report uuid, p_wallet text)
returns setof public.reports language sql set search_path = '' as $$
  update public.reports r
  set confirmations = r.confirmations + 1,
      confirmed_by = array_append(r.confirmed_by, p_wallet),
      trust_score = least(100, r.trust_score + case when r.confirmations < 5 then 6 else 2 end),
      status = case when r.status = 'pending' and
        r.trust_score + case when r.confirmations < 5 then 6 else 2 end >= 70
        then 'verified' else r.status end
  where r.id = p_report and r.deleted_at is null and r.wallet_address <> p_wallet and not (p_wallet = any(r.confirmed_by))
  returning r.*;
$$;

create or replace function public.reserve_eco_anchor(
  p_report uuid, p_wallet text, p_signature text, p_transaction text,
  p_blockhash text, p_last_valid_block_height bigint, p_reward_lamports bigint
)
returns setof public.treasury_anchors language plpgsql set search_path = '' as $$
declare
  report public.reports%rowtype;
begin
  select * into report from public.reports where id = p_report for update;
  if not found or report.deleted_at is not null or report.tx_signature is not null or report.wallet_address <> p_wallet
      or report.status <> 'verified' or not report.photo_verified then
    return;
  end if;
  insert into public.treasury_anchors (report_id, signature, transaction_b64, blockhash, last_valid_block_height, reward_lamports)
  values (p_report, p_signature, p_transaction, p_blockhash, p_last_valid_block_height, p_reward_lamports)
  on conflict (report_id) do nothing;
  return query select a.* from public.treasury_anchors a where a.report_id = p_report;
end;
$$;

create or replace function public.close_eco_anchor(p_report uuid, p_signature text, p_state text)
returns void language sql set search_path = '' as $$
  update public.treasury_anchors set state = p_state
  where report_id = p_report and signature = p_signature and state = 'prepared' and p_state in ('failed', 'expired');
$$;

create or replace function public.finish_eco_anchor(p_report uuid, p_signature text, p_url text, p_lamports bigint)
returns void language plpgsql set search_path = '' as $$
declare
  report public.reports%rowtype;
  anchor public.treasury_anchors%rowtype;
begin
  select * into report from public.reports where id = p_report for update;
  if not found or report.deleted_at is not null or report.tx_signature is not null then return; end if;
  select * into anchor from public.treasury_anchors where report_id = p_report for update;
  if found then
    if anchor.state <> 'prepared' or anchor.signature <> p_signature or anchor.reward_lamports <> p_lamports then return; end if;
    update public.treasury_anchors set state = 'finalized' where report_id = p_report;
  elsif p_lamports <> 0 then
    return;
  end if;
  update public.reports set tx_signature = p_signature, explorer_url = p_url,
    reward_sol = p_lamports / 1000000000.0
  where id = p_report;
end;
$$;

revoke all on function public.queue_eco_photo(uuid, text), public.delete_eco_report(uuid, text),
  public.retire_eco_photos(), public.close_eco_anchor(uuid, text, text) from public, anon, authenticated;
grant execute on function public.queue_eco_photo(uuid, text), public.delete_eco_report(uuid, text),
  public.retire_eco_photos(), public.close_eco_anchor(uuid, text, text) to service_role;

commit;
