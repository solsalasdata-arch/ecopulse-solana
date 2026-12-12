-- Run after schema.sql and all migrations on a disposable database.
begin;

insert into public.reports (id, category, severity, description, lat, lng, image_url, image_sha256, wallet_address, status, photo_verified, gps_accuracy)
values
  ('9865d468-b3d7-4066-80f0-0be07f83043b', 'fire', 'high', 'Test', -25, -65, '/test.jpg', repeat('a', 64), 'author', 'verified', true, 0),
  ('7dea1e4d-313f-42b1-aeca-ff7ab2283dea', 'fire', 'high', 'Test', -25, -65, '/test.jpg', repeat('b', 64), 'author', 'verified', false, null);

do $$
declare
  report_id_under_test constant uuid := '9865d468-b3d7-4066-80f0-0be07f83043b';
  legacy constant uuid := '7dea1e4d-313f-42b1-aeca-ff7ab2283dea';
begin
  if not exists (select from public.reports where tx_signature = 'sponsored' and status = 'verified' and confirmations = 1 and reward_sol = 0.005)
     or not exists (select from public.reports where tx_signature = 'self-funded' and status = 'pending' and reward_sol = 0) then
    raise exception 'operational migration did not preserve verified sponsorship and pending self-funded evidence';
  end if;

  if has_any_column_privilege('anon', 'public.reports', 'insert, update')
     or has_any_column_privilege('authenticated', 'public.reports', 'insert, update')
     or exists (select from pg_policies where schemaname = 'public' and tablename = 'reports'
                and policyname in ('anon insert', 'anon update')) then
    raise exception 'client roles can write reports directly';
  end if;

  if has_any_column_privilege('anon', 'public.reports', 'select')
     or has_any_column_privilege('authenticated', 'public.reports', 'select')
     or not has_table_privilege('service_role', 'public.reports', 'select') then
    raise exception 'report row reads are not restricted to the service role';
  end if;
  if has_table_privilege('anon', 'public.reports', 'truncate')
     or has_table_privilege('authenticated', 'public.reports', 'delete, truncate, trigger, references') then
    raise exception 'client roles retain unnecessary report table privileges';
  end if;

  if has_function_privilege('anon', 'public.reserve_eco_anchor(uuid,text,text,text,text,bigint,bigint)', 'execute')
     or has_table_privilege('anon', 'public.treasury_anchors', 'select') then
    raise exception 'payment journal is public';
  end if;

  begin
    update public.reports set image_sha256 = repeat('a', 64), photo_verified = true where reports.id = legacy;
    raise exception 'duplicate hash admitted';
  exception when unique_violation then
    null;
  end;

  if exists (select from public.reserve_eco_anchor(report_id_under_test, 'other', 'wrong-owner', 'bytes', 'block', 100, 5000000)) then
    raise exception 'non-owner reserve allowed';
  end if;
  if exists (select from public.reserve_eco_anchor(legacy, 'author', 'legacy', 'bytes', 'block', 100, 5000000)) then
    raise exception 'legacy photo reserve allowed';
  end if;

  if (select signature from public.reserve_eco_anchor(report_id_under_test, 'author', 'first', 'first-bytes', 'block', 100, 5000000)) is distinct from 'first'
     or (select signature from public.reserve_eco_anchor(report_id_under_test, 'author', 'second', 'second-bytes', 'block', 100, 5000000)) is distinct from 'first' then
    raise exception 'reservation was replaced';
  end if;

  perform public.finish_eco_anchor(report_id_under_test, 'self-paid', '/wrong', 0);
  if exists (select from public.reports r where r.id = report_id_under_test and r.tx_signature is not null) then
    raise exception 'self-paid finalization displaced a reserved payment';
  end if;

  if not exists (select from public.confirm_eco_report(report_id_under_test, 'voter')) or exists (select from public.confirm_eco_report(report_id_under_test, 'voter')) then
    raise exception 'confirmation did not deduplicate';
  end if;

  if (select gps_accuracy from public.reports where id = report_id_under_test) is distinct from 0
     or (select gps_accuracy from public.reports where id = legacy) is not null then
    raise exception 'GPS accuracy did not persist or missing accuracy was overwritten';
  end if;

  perform public.finish_eco_anchor(report_id_under_test, 'first', '/final', 5000000);
  if not exists (select from public.reports r where r.id = report_id_under_test and r.tx_signature = 'first' and r.confirmations = 1 and r.status = 'verified')
     or not exists (select from public.treasury_anchors a where a.report_id = report_id_under_test and a.state = 'finalized') then
    raise exception 'finalization did not persist atomically';
  end if;

  update public.reports set status = 'pending' where id = legacy;
  perform public.finish_eco_anchor(legacy, 'self-paid', '/self', 0);
  if not exists (select from public.reports r where r.id = legacy and r.tx_signature = 'self-paid' and r.status = 'pending') then
    raise exception 'self-paid anchor changed verification status';
  end if;

  if not public.take_api_quota('test', 'one', 100, 1, 2)
     or public.take_api_quota('test', 'one', 100, 1, 2)
     or not public.take_api_quota('test', 'two', 100, 1, 2)
     or public.take_api_quota('test', 'three', 100, 1, 2) then
    raise exception 'quota did not enforce actor and global limits';
  end if;

  if not public.take_api_quota('global-only', null, 100, 1, 3)
     or not public.take_api_quota('global-only', null, 100, 1, 3)
     or not public.take_api_quota('global-only', 'one', 100, 1, 3)
     or public.take_api_quota('global-only', null, 100, 1, 3) then
    raise exception 'unidentified clients must use only the same global budget';
  end if;
end;
$$;

rollback;
