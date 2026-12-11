begin;

-- Legacy self-paid anchors did not retain their prior verification status.
update public.reports r
set status = case when exists (
  select from public.treasury_anchors a
  where a.report_id = r.id and a.signature = r.tx_signature
    and a.state = 'finalized' and a.reward_lamports > 0
) then 'verified' else 'pending' end
where r.status = 'anchored';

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
    reward_sol = p_lamports / 1000000000.0
  where id = p_report;
end;
$$;

commit;
