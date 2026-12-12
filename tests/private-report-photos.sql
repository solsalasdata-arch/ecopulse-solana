do $$
begin
  if exists (select from storage.buckets where id in ('report-photos', 'existing-report-photos', 'queued-report-photos') and public)
     or not exists (select from storage.buckets where id = 'unrelated-public' and public) then
    raise exception 'photo bucket migration did not preserve the expected visibility';
  end if;
end $$;

delete from public.reports where id = 'e0000000-0000-4000-8000-000000000018';
delete from public.report_photo_removals where bucket = 'queued-report-photos';
