create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
-- Minimal Supabase-compatible schemas used only by the PostgreSQL migration smoke job.
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;

create schema auth;
create table auth.users (
  id uuid primary key,
  email text unique
);
grant usage on schema auth to authenticated, anon, service_role;
grant select on auth.users to authenticated, service_role;

create or replace function auth.uid()
returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;

create schema storage;
create table storage.buckets (
  id text primary key,
  name text not null,
  public boolean not null default false,
  file_size_limit bigint,
  allowed_mime_types text[]
);
create table storage.objects (
  id uuid primary key default gen_random_uuid(),
  bucket_id text not null references storage.buckets(id),
  name text not null,
  unique (bucket_id, name)
);
create or replace function storage.foldername(name text)
returns text[] language sql immutable as $$
  select string_to_array(name, '/')
$$;
grant usage on schema storage to authenticated, anon, service_role;
grant select, insert, update on storage.buckets, storage.objects to authenticated, service_role;
