begin;

update storage.buckets
set public = false
where id = 'report-photos'
   or id in (select bucket from public.report_photo_removals)
   or id in (
     select parts[1]
     from public.reports r
     cross join lateral regexp_matches(
       r.image_url,
       '^https?://[^/]+/storage/v1/object/public/([A-Za-z0-9._-]+)/[0-9]{4}-[0-9]{2}-[0-9]{2}/' || r.id::text || '\.[A-Za-z0-9.+-]+$'
     ) as parts
   );

commit;
