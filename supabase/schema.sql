-- EcoPulse · esquema Supabase (tabla public.reports + bucket report-photos)
-- Coincide 1:1 con las columnas que usa lib/server/store.ts.

create table if not exists public.reports (
  id                    uuid primary key default gen_random_uuid(),
  category              text not null check (category in ('fire','frost','drought','flood')),
  severity              text not null check (severity in ('low','medium','high','critical')),
  description           text not null,
  lat                   double precision not null,
  lng                   double precision not null,
  location_name         text,
  image_url             text,
  image_sha256          text not null,
  wallet_address        text not null,  -- seeds de la red usan la treasury
  trust_score           integer not null default 50 check (trust_score between 0 and 100),
  verification_summary  text,
  verification_source   text,
  status                text not null default 'pending',  -- pending | verified | anchored
  confirmations         integer not null default 0,
  reward_sol            double precision default 0,
  tx_signature          text,
  explorer_url          text,
  created_at            timestamptz not null default now()
);

create index if not exists reports_created_at_idx on public.reports (created_at desc);
create index if not exists reports_sha256_idx on public.reports (image_sha256);

alter table public.reports enable row level security;

-- Dataset abierto: lectura pública (necesaria también para Realtime con la anon key).
drop policy if exists "reports are public" on public.reports;
create policy "reports are public" on public.reports for select using (true);

-- Las API routes escriben con SUPABASE_SERVICE_ROLE_KEY (bypassa RLS).
-- Si solo usás la anon key en el servidor, habilitá escritura explícita:
-- create policy "anon insert" on public.reports for insert with check (true);
-- create policy "anon update" on public.reports for update using (true);

-- Realtime: publicar la tabla.
do $$ begin
  alter publication supabase_realtime add table public.reports;
exception when duplicate_object then null; end $$;

-- Bucket público para las fotos.
insert into storage.buckets (id, name, public)
values ('report-photos', 'report-photos', true)
on conflict (id) do nothing;
