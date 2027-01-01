-- Monir Digital Center: additive payment ledger + monthly closing
-- Run manually in Supabase SQL Editor after reviewing. No existing table or record is changed.
begin;

create table if not exists public.payment_transactions (
  id uuid primary key default gen_random_uuid(),
  transaction_date date not null,
  source_type text not null check (source_type in ('birth','order','other_income','expense')),
  source_id uuid null,
  amount numeric(12,2) not null check (amount > 0),
  payment_method text not null check (payment_method in ('cash','other')),
  note text not null default '',
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

create index if not exists payment_transactions_date_idx
  on public.payment_transactions (transaction_date);
create index if not exists payment_transactions_source_idx
  on public.payment_transactions (source_type, source_id);

create table if not exists public.monthly_closings (
  id uuid primary key default gen_random_uuid(),
  month_start date not null unique
    check (extract(day from month_start) = 1),
  status text not null default 'closed' check (status = 'closed'),
  snapshot jsonb not null,
  closing_note text not null default '',
  closed_by uuid not null references auth.users(id),
  closed_at timestamptz not null default now()
);

create index if not exists monthly_closings_month_idx
  on public.monthly_closings (month_start desc);

alter table public.payment_transactions enable row level security;
alter table public.monthly_closings enable row level security;

drop policy if exists mdc_payment_select_own on public.payment_transactions;
create policy mdc_payment_select_own on public.payment_transactions
  for select to authenticated using (created_by = auth.uid());

drop policy if exists mdc_payment_insert_own on public.payment_transactions;
create policy mdc_payment_insert_own on public.payment_transactions
  for insert to authenticated with check (created_by = auth.uid());

drop policy if exists mdc_closing_select_own on public.monthly_closings;
create policy mdc_closing_select_own on public.monthly_closings
  for select to authenticated using (closed_by = auth.uid());

drop policy if exists mdc_closing_insert_own on public.monthly_closings;
create policy mdc_closing_insert_own on public.monthly_closings
  for insert to authenticated with check (closed_by = auth.uid());

commit;

-- Deliberately no UPDATE or DELETE policies: posted payments and closed snapshots
-- are append-only from the browser. Corrections should be represented by a new,
-- clearly documented transaction/adjustment after an audited workflow is added.
