-- Monir Digital Center: secure initial Supabase schema (v2)
-- Run ONLY in the new, empty Monir Digital Center Supabase project.
-- Creates tables and RLS policies. Does NOT import, update, or delete business data.
-- IMPORTANT: Create the first Auth user, then bootstrap main_admin in a separate step
-- using that user's verified Auth UUID. Never expose service_role keys in browser code.

create extension if not exists pgcrypto;

-- User profile. New Auth users receive a least-privilege profile via trigger.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  role text not null default 'user' check (role in ('main_admin','admin','user')),
  permissions jsonb not null default '{"birth_read":true,"birth_write":false,"orders_read":true,"orders_write":false,"accounts_read":false,"accounts_write":false,"services_read":true,"services_manage":false,"reports_read":false,"users_manage":false}'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.birth_applications (
  id uuid primary key,
  application_date date not null,
  customer_name text not null,
  date_of_birth date,
  application_no text,
  application_type text not null default '',
  mobile text not null default '',
  village text not null default '',
  comment text not null default '',
  fee numeric(12,2) not null default 0 check (fee >= 0),
  total numeric(12,2) not null default 0 check (total >= 0),
  paid numeric(12,2) not null default 0 check (paid >= 0),
  delivery_status text not null default 'received',
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists birth_applications_date_idx on public.birth_applications(application_date desc);
create index if not exists birth_applications_application_no_idx on public.birth_applications(application_no);

create table if not exists public.orders (
  id uuid primary key,
  order_date date not null,
  customer_name text not null,
  mobile text not null default '',
  service_name text not null default '',
  total numeric(12,2) not null default 0 check (total >= 0),
  paid numeric(12,2) not null default 0 check (paid >= 0),
  comment text not null default '',
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists orders_date_idx on public.orders(order_date desc);

create table if not exists public.accounts (
  id uuid primary key,
  entry_date date not null,
  entry_type text not null check (entry_type in ('income','expense')),
  category text not null default '',
  amount numeric(12,2) not null check (amount >= 0),
  note text not null default '',
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists accounts_date_idx on public.accounts(entry_date desc);

create table if not exists public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  table_name text not null,
  record_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Security-definer helpers avoid recursive RLS lookups on profiles.
create or replace function public.current_user_is_active()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.is_active = true
  );
$$;

create or replace function public.current_user_is_main_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.is_active = true and p.role = 'main_admin'
  );
$$;

-- Only main_admin bypasses explicit per-feature permissions.
create or replace function public.has_permission(permission_name text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.is_active = true
      and (
        p.role = 'main_admin'
        or coalesce((p.permissions ->> permission_name)::boolean, false)
      )
  );
$$;

-- Automatically create a least-privilege profile for each newly registered Auth user.
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, role, permissions, is_active)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'display_name', ''),
    'user',
    '{"birth_read":true,"birth_write":false,"orders_read":true,"orders_write":false,"accounts_read":false,"accounts_write":false,"services_read":true,"services_manage":false,"reports_read":false,"users_manage":false}'::jsonb,
    true
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_mdc on auth.users;
create trigger on_auth_user_created_mdc
after insert on auth.users
for each row execute procedure public.handle_new_auth_user();

-- Enable RLS on every application table.
alter table public.profiles enable row level security;
alter table public.services enable row level security;
alter table public.birth_applications enable row level security;
alter table public.orders enable row level security;
alter table public.accounts enable row level security;
alter table public.audit_logs enable row level security;

-- Remove policies from a previous attempt before recreating this known policy set.
drop policy if exists profiles_read_self_or_main_admin on public.profiles;
drop policy if exists profiles_main_admin_manage on public.profiles;
drop policy if exists services_read_active on public.services;
drop policy if exists services_main_admin_manage on public.services;
drop policy if exists births_read on public.birth_applications;
drop policy if exists births_insert on public.birth_applications;
drop policy if exists births_update on public.birth_applications;
drop policy if exists births_delete on public.birth_applications;
drop policy if exists orders_read on public.orders;
drop policy if exists orders_insert on public.orders;
drop policy if exists orders_update on public.orders;
drop policy if exists orders_delete on public.orders;
drop policy if exists accounts_read on public.accounts;
drop policy if exists accounts_insert on public.accounts;
drop policy if exists accounts_update on public.accounts;
drop policy if exists accounts_delete on public.accounts;
drop policy if exists audit_logs_main_admin_read on public.audit_logs;
drop policy if exists audit_logs_insert_self on public.audit_logs;

-- Profiles: users may read only their own profile; ONLY main_admin can manage profiles.
-- No client-side self-update policy: users cannot promote themselves or edit permissions.
create policy profiles_read_self_or_main_admin
on public.profiles for select to authenticated
using (id = (select auth.uid()) or public.current_user_is_main_admin());
create policy profiles_main_admin_manage
on public.profiles for all to authenticated
using (public.current_user_is_main_admin())
with check (public.current_user_is_main_admin());

-- Services are visible only to active signed-in users; only main_admin manages the list.
create policy services_read_active
on public.services for select to authenticated
using (public.current_user_is_active() and public.has_permission('services_read'));
create policy services_main_admin_manage
on public.services for all to authenticated
using (public.current_user_is_main_admin())
with check (public.current_user_is_main_admin());

-- Business records: all access requires an explicit permission, except main_admin.
create policy births_read on public.birth_applications for select to authenticated
using (public.has_permission('birth_read'));
create policy births_insert on public.birth_applications for insert to authenticated
with check (public.has_permission('birth_write'));
create policy births_update on public.birth_applications for update to authenticated
using (public.has_permission('birth_write')) with check (public.has_permission('birth_write'));
create policy births_delete on public.birth_applications for delete to authenticated
using (public.has_permission('birth_write'));

create policy orders_read on public.orders for select to authenticated
using (public.has_permission('orders_read'));
create policy orders_insert on public.orders for insert to authenticated
with check (public.has_permission('orders_write'));
create policy orders_update on public.orders for update to authenticated
using (public.has_permission('orders_write')) with check (public.has_permission('orders_write'));
create policy orders_delete on public.orders for delete to authenticated
using (public.has_permission('orders_write'));

create policy accounts_read on public.accounts for select to authenticated
using (public.has_permission('accounts_read'));
create policy accounts_insert on public.accounts for insert to authenticated
with check (public.has_permission('accounts_write'));
create policy accounts_update on public.accounts for update to authenticated
using (public.has_permission('accounts_write')) with check (public.has_permission('accounts_write'));
create policy accounts_delete on public.accounts for delete to authenticated
using (public.has_permission('accounts_write'));

-- Audit logs: main_admin reads; signed-in users may append only their own actor_id.
create policy audit_logs_main_admin_read on public.audit_logs for select to authenticated
using (public.current_user_is_main_admin());
create policy audit_logs_insert_self on public.audit_logs for insert to authenticated
with check (actor_id = (select auth.uid()));

-- No anon/public policies: public website visitors cannot read private customer/business records.
-- User creation and privileged profile/permission changes must be done by a trusted server-side
-- function using the service_role key stored ONLY in server secrets, never in browser JavaScript.
-- Main-admin bootstrap is a separate controlled step after verifying the first Auth user's UUID.
