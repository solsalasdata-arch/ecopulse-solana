begin;

drop policy if exists "reports are public" on public.reports;
revoke select on public.reports from public, anon, authenticated;
grant select on public.reports to service_role;

commit;
