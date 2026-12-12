update storage.buckets set public = true where id = 'report-photos';

insert into storage.buckets (id, name, public)
values ('existing-report-photos', 'existing-report-photos', true),
       ('queued-report-photos', 'queued-report-photos', true),
       ('unrelated-public', 'unrelated-public', true);

insert into public.reports (id, category, severity, description, lat, lng, image_url, image_sha256, wallet_address)
values ('e0000000-0000-4000-8000-000000000018', 'fire', 'high', 'migration fixture', 0, 0,
        'https://example.test/storage/v1/object/public/existing-report-photos/2026-01-01/e0000000-0000-4000-8000-000000000018.png',
        'migration-fixture', 'owner');

insert into public.report_photo_removals (bucket, object_path)
values ('queued-report-photos', '2026-01-01/e0000000-0000-4000-8000-000000000019.jpg');
