begin;
insert into public.reports (id, category, severity, description, lat, lng, location_name, gps_accuracy, image_sha256, image_url, wallet_address, photo_verified, created_at, confirmed_by)
values
  ('e0000000-0000-4000-8000-000000000001', 'fire', 'high', 'sensitive', -25, -65, 'private', 10, 'delete-hash',
    'https://example.test/storage/v1/object/public/photos/2026-01-01/e0000000-0000-4000-8000-000000000001.jpg',
    'owner', true, now(), array['voter']),
  ('e0000000-0000-4000-8000-000000000002', 'fire', 'high', 'keep', -25, -65, null, null, 'expire-hash',
    'https://example.test/storage/v1/object/public/photos/2026-01-01/e0000000-0000-4000-8000-000000000002.png',
    'owner', true, now() - interval '91 days', '{}');

do $$
declare
  target constant uuid := 'e0000000-0000-4000-8000-000000000001';
  expired constant uuid := 'e0000000-0000-4000-8000-000000000002';
begin
  if has_function_privilege('anon', 'public.delete_eco_report(uuid,text)', 'execute')
     or has_table_privilege('anon', 'public.report_photo_removals', 'select') then
    raise exception 'deletion internals are publicly accessible';
  end if;
  if public.delete_eco_report(target, 'other') then raise exception 'non-owner could delete'; end if;
  update public.reports set status = 'verified' where id = target;
  if not exists (select from public.reserve_eco_anchor(target, 'owner', 'pending-delete-test', 'bytes', 'block', 100, 5000000)) then
    raise exception 'could not set up a pending sponsored anchor';
  end if;
  begin
    perform public.delete_eco_report(target, 'owner');
    raise exception 'deleted a report with a prepared sponsored anchor';
  exception when sqlstate 'PT409' then
    null;
  end;
  perform public.finish_eco_anchor(target, 'pending-delete-test', '/final', 5000000);
  if not public.delete_eco_report(target, 'owner') or public.delete_eco_report(target, 'owner') then
    raise exception 'author deletion failed or ran twice';
  end if;
  if not exists (select from public.reports where id = target and deleted_at is not null and lat = 0 and lng = 0
     and wallet_address = '' and description = '' and location_name is null and gps_accuracy is null
     and image_url is null and confirmed_by = '{}' and image_sha256 = 'delete-hash')
     or exists (select from public.confirm_eco_report(target, 'other')) then
    raise exception 'tombstone exposed personal fields or accepted confirmation';
  end if;
  if public.retire_eco_photos() <> 1 or public.retire_eco_photos() <> 0 then
    raise exception 'photo expiry failed or ran twice';
  end if;
  perform public.queue_eco_photo(expired, null);
  perform public.queue_eco_photo(expired, 'data:image/png;base64,YQ==');
  if not exists (select from public.reports where id = expired and deleted_at is null and image_url is null and description = 'keep')
     or not exists (select from public.report_photo_removals where bucket = 'photos' and object_path = '2026-01-01/' || expired::text || '.png')
     or (select count(*) from public.report_photo_removals where bucket = 'photos') <> 2 then
    raise exception 'photo cleanup queue lost an object or retired the report';
  end if;
  update public.reports set status = 'verified' where id = expired;
  if not exists (select from public.reserve_eco_anchor(expired, 'owner', 'retired-photo-test', 'bytes', 'block', 100, 5000000)) then
    raise exception 'a report with verified evidence and a retired photo lost sponsorship eligibility';
  end if;
  perform public.close_eco_anchor(expired, 'wrong-signature', 'failed');
  if not exists (select from public.treasury_anchors where report_id = expired and state = 'prepared') then
    raise exception 'the wrong signature closed a prepared reservation';
  end if;
  perform public.close_eco_anchor(expired, 'retired-photo-test', 'expired');
  if (select signature from public.reserve_eco_anchor(expired, 'owner', 'replacement', 'bytes', 'block', 101, 5000000))
      is distinct from 'retired-photo-test' then
    raise exception 'a closed reservation allowed a replacement';
  end if;
  perform public.finish_eco_anchor(expired, 'retired-photo-test', '/wrong', 5000000);
  if not exists (select from public.treasury_anchors where report_id = expired and state = 'expired')
     or exists (select from public.reports where id = expired and tx_signature is not null)
     or not public.delete_eco_report(expired, 'owner') then
    raise exception 'an expired reservation was finalized or still blocked deletion';
  end if;
end $$;
rollback;
