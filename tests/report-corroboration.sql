begin;
insert into public.reports (id, category, severity, description, lat, lng, image_sha256, wallet_address, photo_verified, created_at, confirmed_by)
select id::uuid, category, 'high', '', lat, -65, md5(id), wallet, verified, now() - interval '30 days' + age, voters
from (values
  ('d0000000-0000-4000-8000-000000000001', 'fire', -25.00, 'owner', true, interval '0', array['voter']),
  ('d0000000-0000-4000-8000-000000000002', 'fire', -25.01, 'neighbor', true, interval '-1 hour', '{}'),
  ('d0000000-0000-4000-8000-000000000003', 'fire', -25.01, 'neighbor', true, interval '1 hour', '{}'),
  ('d0000000-0000-4000-8000-000000000004', 'fire', -25.01, 'voter', true, interval '1 hour', '{}'),
  ('d0000000-0000-4000-8000-000000000005', 'fire', -25.08, 'far', true, interval '1 hour', '{}'),
  ('d0000000-0000-4000-8000-000000000006', 'fire', -25.01, 'old', true, interval '-7 hours', '{}'),
  ('d0000000-0000-4000-8000-000000000007', 'frost', -25.01, 'other', true, interval '1 hour', '{}'),
  ('d0000000-0000-4000-8000-000000000008', 'fire', -25.01, 'owner', true, interval '1 hour', '{}'),
  ('d0000000-0000-4000-8000-000000000009', 'fire', -25.01, 'no-photo', false, interval '1 hour', '{}'),
  ('00000000-0000-4000-8000-000000000001', 'fire', -25.01, 'seed', true, interval '1 hour', '{}')
) as f(id, category, lat, wallet, verified, age, voters);

do $$
begin
  if (select corroborations from public.eco_corroborations(array['d0000000-0000-4000-8000-000000000001'::uuid])) is distinct from 1 then
    raise exception 'corroboration did not filter or deduplicate independent wallets';
  end if;
end $$;
rollback;
