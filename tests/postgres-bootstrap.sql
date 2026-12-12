-- Minimal Supabase roles and Storage metadata for a disposable PostgreSQL fixture.
create role anon;
create role authenticated;
create role service_role bypassrls;
alter default privileges in schema public grant all on tables to anon, authenticated;
create schema storage;
create table storage.buckets (id text primary key, name text not null, public boolean not null);
