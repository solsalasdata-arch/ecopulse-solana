begin;

drop policy if exists "anon insert" on public.reports;
drop policy if exists "anon update" on public.reports;
revoke insert, update on public.reports from public, anon, authenticated;

alter table public.reports
  add column if not exists gps_accuracy integer check (gps_accuracy between 0 and 100000),
  add column if not exists photo_verified boolean not null default false,
  add column if not exists confirmed_by text[] not null default '{}';

create unique index if not exists reports_verified_photo_sha256_key
  on public.reports (image_sha256) where photo_verified;

create table if not exists public.wallet_challenges (
  nonce uuid primary key,
  challenge jsonb not null,
  expires_at timestamptz not null
);
create index if not exists wallet_challenges_expiry_idx on public.wallet_challenges (expires_at);

create table if not exists public.api_quotas (
  action text not null,
  actor text not null,
  minute bigint not null,
  hits integer not null,
  primary key (action, actor, minute)
);
create index if not exists api_quotas_minute_idx on public.api_quotas (minute);

create table if not exists public.treasury_anchors (
  report_id uuid primary key references public.reports (id) on delete restrict,
  signature text not null unique,
  transaction_b64 text not null,
  blockhash text not null,
  last_valid_block_height bigint not null,
  reward_lamports bigint not null check (reward_lamports > 0),
  state text not null default 'prepared' check (state in ('prepared', 'finalized')),
  created_at timestamptz not null default now()
);

alter table public.wallet_challenges enable row level security;
alter table public.api_quotas enable row level security;
alter table public.treasury_anchors enable row level security;
revoke all on public.wallet_challenges, public.api_quotas, public.treasury_anchors from public, anon, authenticated;
grant select, insert, delete on public.wallet_challenges to service_role;
grant select, insert, update, delete on public.api_quotas to service_role;
grant select, insert, update on public.treasury_anchors to service_role;

create or replace function public.take_api_quota(p_action text, p_actor text, p_window bigint, p_limit integer, p_global_limit integer)
returns boolean language plpgsql set search_path = '' as $$
declare
  used integer;
begin
  delete from public.api_quotas where minute < p_window - 2;
  if p_action = 'challenge' then
    delete from public.wallet_challenges where expires_at <= now();
  end if;

  insert into public.api_quotas (action, actor, minute, hits) values (p_action, '', p_window, 1)
  on conflict (action, actor, minute) do update set hits = api_quotas.hits + 1
    where api_quotas.hits < p_global_limit
  returning hits into used;
  if not found then return false; end if;

  insert into public.api_quotas (action, actor, minute, hits) values (p_action, p_actor, p_window, 1)
  on conflict (action, actor, minute) do update set hits = api_quotas.hits + 1
    where api_quotas.hits < p_limit
  returning hits into used;
  if found then return true; end if;

  update public.api_quotas set hits = hits - 1 where (action, actor, minute) = (p_action, '', p_window);
  return false;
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
  where r.id = p_report and r.wallet_address <> p_wallet and not (p_wallet = any(r.confirmed_by))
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
  if not found or report.tx_signature is not null or report.wallet_address <> p_wallet
      or report.status <> 'verified' or not report.photo_verified or report.image_url is null then
    return;
  end if;
  insert into public.treasury_anchors (report_id, signature, transaction_b64, blockhash, last_valid_block_height, reward_lamports)
  values (p_report, p_signature, p_transaction, p_blockhash, p_last_valid_block_height, p_reward_lamports)
  on conflict (report_id) do nothing;
  return query select a.* from public.treasury_anchors a where a.report_id = p_report;
end;
$$;

create or replace function public.finish_eco_anchor(p_report uuid, p_signature text, p_url text, p_lamports bigint)
returns void language plpgsql set search_path = '' as $$
declare
  report public.reports%rowtype;
  anchor public.treasury_anchors%rowtype;
begin
  select * into report from public.reports where id = p_report for update;
  if not found or report.tx_signature is not null then return; end if;
  select * into anchor from public.treasury_anchors where report_id = p_report;
  if found then
    if anchor.signature <> p_signature or anchor.reward_lamports <> p_lamports then return; end if;
    update public.treasury_anchors set state = 'finalized' where report_id = p_report;
  elsif p_lamports <> 0 then
    return;
  end if;
  update public.reports set tx_signature = p_signature, explorer_url = p_url,
    reward_sol = p_lamports / 1000000000.0, status = 'anchored'
  where id = p_report;
end;
$$;

revoke all on function public.take_api_quota(text, text, bigint, integer, integer),
  public.confirm_eco_report(uuid, text),
  public.reserve_eco_anchor(uuid, text, text, text, text, bigint, bigint),
  public.finish_eco_anchor(uuid, text, text, bigint) from public, anon, authenticated;
grant execute on function public.take_api_quota(text, text, bigint, integer, integer),
  public.confirm_eco_report(uuid, text),
  public.reserve_eco_anchor(uuid, text, text, text, text, bigint, bigint),
  public.finish_eco_anchor(uuid, text, text, bigint) to service_role;

commit;
