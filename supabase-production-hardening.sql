-- Monir Digital Center: production data persistence and security hardening
-- Run AFTER monir-digital-center-supabase-schema-v2.sql AND supabase-profile-self-service.sql.
-- This migration does not delete or rewrite business records.

begin;

-- Ensure the schema has the fields expected by the browser data adapter.
alter table public.birth_applications
  add column if not exists application_type text not null default '',
  add column if not exists delivery_status text not null default 'received',
  add column if not exists created_by uuid references auth.users(id) on delete set null,
  add column if not exists updated_by uuid references auth.users(id) on delete set null,
  add column if not exists updated_at timestamptz not null default now();

alter table public.orders
  add column if not exists service_name text not null default '',
  add column if not exists created_by uuid references auth.users(id) on delete set null,
  add column if not exists updated_by uuid references auth.users(id) on delete set null,
  add column if not exists updated_at timestamptz not null default now();

alter table public.accounts
  add column if not exists created_by uuid references auth.users(id) on delete set null,
  add column if not exists updated_by uuid references auth.users(id) on delete set null,
  add column if not exists updated_at timestamptz not null default now();

-- Seed the service catalog only where a name does not already exist.
insert into public.services(name, sort_order) values
 ('প্রত্যয়ন সেবা',1),('জন্ম নিবন্ধন',2),('অনলাইন আবেদন',3),('ছবি তোলা',4),('অন্যান্য অনলাইন সেবা',5)
on conflict (name) do nothing;

-- A service manager must also be able to read the catalog they manage.
drop policy if exists services_read_active on public.services;
create policy services_read_active on public.services for select to authenticated
using (public.current_user_is_active() and (public.has_permission('services_read') or public.has_permission('services_manage')));

-- Services can be managed only by users with the explicit services_manage permission.
drop policy if exists services_main_admin_manage on public.services;
drop policy if exists services_manage_permission on public.services;
create policy services_manage_permission on public.services for all to authenticated
using (public.has_permission('services_manage'))
with check (public.has_permission('services_manage'));

-- Restrict direct table access to authenticated sessions; RLS still decides each row/action.
revoke all on table public.profiles, public.services, public.birth_applications,
  public.orders, public.accounts, public.audit_logs from anon;
grant select, insert, update, delete on table public.profiles, public.services,
  public.birth_applications, public.orders, public.accounts to authenticated;
grant select on table public.audit_logs to authenticated;
revoke insert, update, delete on table public.audit_logs from authenticated;

-- Remove client-written audit records; audit rows are created only by database triggers.
drop policy if exists audit_logs_insert_self on public.audit_logs;

-- Keep security helper functions callable by authenticated users for RLS evaluation only.
revoke all on function public.current_user_is_active() from public, anon;
revoke all on function public.current_user_is_main_admin() from public, anon;
revoke all on function public.has_permission(text) from public, anon;
grant execute on function public.current_user_is_active() to authenticated;
grant execute on function public.current_user_is_main_admin() to authenticated;
grant execute on function public.has_permission(text) to authenticated;

-- Stamp creator/updater fields inside the database; never trust browser-supplied actor IDs.
create or replace function public.mdc_stamp_record()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := coalesce(new.created_by, auth.uid());
  end if;
  new.updated_by := auth.uid();
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function public.mdc_stamp_record() from public, anon, authenticated;

-- Automatically write minimal audit metadata; never copy customer PII into the log.
create or replace function public.mdc_write_audit_log()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  record_key text;
begin
  if tg_op = 'DELETE' then record_key := old.id::text;
  else record_key := new.id::text;
  end if;
  insert into public.audit_logs(actor_id, action, table_name, record_id, details)
  values (auth.uid(), lower(tg_op), tg_table_name, record_key, '{}'::jsonb);
  if tg_op = 'DELETE' then return old; else return new; end if;
end;
$$;
revoke all on function public.mdc_write_audit_log() from public, anon, authenticated;

drop trigger if exists mdc_stamp_births on public.birth_applications;
create trigger mdc_stamp_births before insert or update on public.birth_applications
for each row execute function public.mdc_stamp_record();
drop trigger if exists mdc_audit_births on public.birth_applications;
create trigger mdc_audit_births after insert or update or delete on public.birth_applications
for each row execute function public.mdc_write_audit_log();
drop trigger if exists mdc_stamp_orders on public.orders;
create trigger mdc_stamp_orders before insert or update on public.orders
for each row execute function public.mdc_stamp_record();
drop trigger if exists mdc_audit_orders on public.orders;
create trigger mdc_audit_orders after insert or update or delete on public.orders
for each row execute function public.mdc_write_audit_log();
drop trigger if exists mdc_stamp_accounts on public.accounts;
create trigger mdc_stamp_accounts before insert or update on public.accounts
for each row execute function public.mdc_stamp_record();
drop trigger if exists mdc_audit_accounts on public.accounts;
create trigger mdc_audit_accounts after insert or update or delete on public.accounts
for each row execute function public.mdc_write_audit_log();
drop trigger if exists mdc_audit_services on public.services;
create trigger mdc_audit_services after insert or update or delete on public.services
for each row execute function public.mdc_write_audit_log();

-- Public website: expose ONLY the explicitly approved birth-list columns.
-- Never return mobile, fee, total, paid, comment, UUID, or audit fields here.
create or replace function public.public_birth_application_list()
returns table (
  application_date date,
  customer_name text,
  date_of_birth date,
  application_no text,
  application_type text,
  village text,
  delivery_status text
)
language sql
stable
security definer
set search_path = public
as $$
  select b.application_date, b.customer_name, b.date_of_birth,
         b.application_no, b.application_type, b.village, b.delivery_status
  from public.birth_applications b
  order by b.application_date desc, b.created_at desc;
$$;
revoke all on function public.public_birth_application_list() from public;
grant execute on function public.public_birth_application_list() to anon, authenticated;

-- Ensure the avatar bucket is private. The browser stores the object path, not a public URL.
update storage.buckets set public = false where id = 'profile-avatars';
drop policy if exists profile_avatars_public_read on storage.objects;
drop policy if exists profile_avatars_owner_read on storage.objects;
create policy profile_avatars_owner_read on storage.objects for select to authenticated
using (bucket_id = 'profile-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

commit;

-- FIRST ADMIN BOOTSTRAP (run separately after creating the first Auth user):
-- Replace the UUID with the verified id from Authentication > Users.
-- update public.profiles set role='main_admin', permissions='{}'::jsonb, is_active=true
-- where id='YOUR-VERIFIED-AUTH-USER-UUID';
-- select id, role, is_active from public.profiles where id='YOUR-VERIFIED-AUTH-USER-UUID';
