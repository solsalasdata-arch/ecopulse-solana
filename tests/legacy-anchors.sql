-- Run after the wallet and anchor migration, before the operational migration.
insert into public.reports (id, category, severity, description, lat, lng, image_url, image_sha256, wallet_address, status, photo_verified, confirmations)
values
  ('11111111-1111-4111-8111-111111111111', 'fire', 'high', 'Sponsored', -25, -65, '/test.jpg', repeat('c', 64), 'author', 'verified', true, 1),
  ('22222222-2222-4222-8222-222222222222', 'fire', 'high', 'Self-funded', -25, -65, '/test.jpg', repeat('d', 64), 'author', 'pending', true, 1);

select signature from public.reserve_eco_anchor('11111111-1111-4111-8111-111111111111', 'author', 'sponsored', 'bytes', 'block', 100, 5000000);
select public.finish_eco_anchor('11111111-1111-4111-8111-111111111111', 'sponsored', '/sponsored', 5000000);
select public.finish_eco_anchor('22222222-2222-4222-8222-222222222222', 'self-funded', '/self', 0);
