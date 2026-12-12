begin;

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
  if p_actor is null or p_actor = '' then return true; end if;

  insert into public.api_quotas (action, actor, minute, hits) values (p_action, p_actor, p_window, 1)
  on conflict (action, actor, minute) do update set hits = api_quotas.hits + 1
    where api_quotas.hits < p_limit
  returning hits into used;
  if found then return true; end if;

  update public.api_quotas set hits = hits - 1 where (action, actor, minute) = (p_action, '', p_window);
  return false;
end;
$$;

commit;
