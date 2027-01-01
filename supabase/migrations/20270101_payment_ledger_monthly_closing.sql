-- Monir Digital Center: cash payment ledger and immutable monthly closings.
-- Additive migration. Legacy paid amounts are NOT backfilled because receipt dates are unknown.

create table if not exists public.payment_transactions (
  id uuid primary key default gen_random_uuid(),
  source_type text not null check (source_type in ('birth','order')),
  source_id uuid not null,
  amount numeric(12,2) not null check (amount > 0),
  payment_method text not null default 'cash' check (payment_method = 'cash'),
  received_on date not null default current_date,
  note text not null default '',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists payment_transactions_received_on_idx on public.payment_transactions(received_on);
create index if not exists payment_transactions_source_idx on public.payment_transactions(source_type,source_id);

create table if not exists public.monthly_closings (
  month_start date primary key check (extract(day from month_start) = 1),
  closed_at timestamptz not null default now(),
  closed_by uuid references auth.users(id) on delete set null,
  snapshot jsonb not null default '{}'::jsonb,
  note text not null default ''
);

alter table public.payment_transactions enable row level security;
alter table public.monthly_closings enable row level security;
revoke all on table public.payment_transactions, public.monthly_closings from anon, authenticated;
grant select,insert,update,delete on table public.payment_transactions to authenticated;
grant select,insert,update,delete on table public.monthly_closings to authenticated;

drop policy if exists payment_transactions_read on public.payment_transactions;
create policy payment_transactions_read on public.payment_transactions for select to authenticated using (has_permission('accounts_read'));
drop policy if exists payment_transactions_insert on public.payment_transactions;
create policy payment_transactions_insert on public.payment_transactions for insert to authenticated with check (has_permission('accounts_write') and created_by = (select auth.uid()));
drop policy if exists payment_transactions_update on public.payment_transactions;
create policy payment_transactions_update on public.payment_transactions for update to authenticated using (has_permission('accounts_write')) with check (has_permission('accounts_write'));
drop policy if exists payment_transactions_delete on public.payment_transactions;
create policy payment_transactions_delete on public.payment_transactions for delete to authenticated using (has_permission('accounts_write'));

drop policy if exists monthly_closings_read on public.monthly_closings;
create policy monthly_closings_read on public.monthly_closings for select to authenticated using (has_permission('accounts_read'));
drop policy if exists monthly_closings_insert on public.monthly_closings;
create policy monthly_closings_insert on public.monthly_closings for insert to authenticated with check (current_user_is_main_admin() and closed_by = (select auth.uid()));
drop policy if exists monthly_closings_update on public.monthly_closings;
create policy monthly_closings_update on public.monthly_closings for update to authenticated using (current_user_is_main_admin()) with check (current_user_is_main_admin());
drop policy if exists monthly_closings_delete on public.monthly_closings;
create policy monthly_closings_delete on public.monthly_closings for delete to authenticated using (current_user_is_main_admin());

create or replace function public.guard_payment_month_and_sync_paid()
returns trigger language plpgsql set search_path = '' as $$
declare
  v_total numeric(12,2);
  v_paid numeric(12,2);
  v_delta numeric(12,2);
  v_month date;
begin
  if tg_op = 'DELETE' then
    v_month := date_trunc('month',old.received_on)::date;
    if exists (select 1 from public.monthly_closings c where c.month_start=v_month) then raise exception 'এই মাসের হিসাব ক্লোজ করা হয়েছে; পেমেন্ট পরিবর্তন করা যাবে না'; end if;
    if old.source_type='birth' then update public.birth_applications set paid=greatest(0,coalesce(paid,0)-old.amount) where id=old.source_id;
    else update public.orders set paid=greatest(0,coalesce(paid,0)-old.amount) where id=old.source_id; end if;
    return old;
  end if;
  v_month := date_trunc('month',new.received_on)::date;
  if exists (select 1 from public.monthly_closings c where c.month_start=v_month) then raise exception 'এই মাসের হিসাব ক্লোজ করা হয়েছে; নতুন পেমেন্ট নেওয়া যাবে না'; end if;
  if tg_op='UPDATE' then
    if exists (select 1 from public.monthly_closings c where c.month_start=date_trunc('month',old.received_on)::date) then raise exception 'এই মাসের হিসাব ক্লোজ করা হয়েছে; পেমেন্ট পরিবর্তন করা যাবে না'; end if;
    if old.source_type=new.source_type and old.source_id=new.source_id then v_delta:=new.amount-old.amount;
    else
      if old.source_type='birth' then update public.birth_applications set paid=greatest(0,coalesce(paid,0)-old.amount) where id=old.source_id;
      else update public.orders set paid=greatest(0,coalesce(paid,0)-old.amount) where id=old.source_id; end if;
      v_delta:=new.amount;
    end if;
  else v_delta:=new.amount;
  end if;
  if new.source_type='birth' then
    select total,paid into v_total,v_paid from public.birth_applications where id=new.source_id for update;
    if not found then raise exception 'জন্ম নিবন্ধনের রেকর্ড পাওয়া যায়নি'; end if;
    if coalesce(v_paid,0)+v_delta>coalesce(v_total,0) then raise exception 'জমার পরিমাণ বাকি টাকার চেয়ে বেশি'; end if;
    update public.birth_applications set paid=greatest(0,coalesce(paid,0)+v_delta) where id=new.source_id;
  else
    select total,paid into v_total,v_paid from public.orders where id=new.source_id for update;
    if not found then raise exception 'কাজের রেকর্ড পাওয়া যায়নি'; end if;
    if coalesce(v_paid,0)+v_delta>coalesce(v_total,0) then raise exception 'জমার পরিমাণ বাকি টাকার চেয়ে বেশি'; end if;
    update public.orders set paid=greatest(0,coalesce(paid,0)+v_delta) where id=new.source_id;
  end if;
  return new;
end $$;
drop trigger if exists payment_transactions_sync_paid on public.payment_transactions;
create trigger payment_transactions_sync_paid before insert or update or delete on public.payment_transactions for each row execute function public.guard_payment_month_and_sync_paid();

create or replace function public.guard_closed_month_source_records()
returns trigger language plpgsql set search_path = '' as $$
declare
  v_old_date date; v_new_date date; v_source_type text; v_source_id uuid;
  v_payment_only boolean := false;
begin
  if tg_op <> 'INSERT' then
    if tg_table_name='birth_applications' then v_old_date:=old.application_date; v_source_type:='birth'; v_source_id:=old.id;
    elsif tg_table_name='orders' then v_old_date:=old.order_date; v_source_type:='order'; v_source_id:=old.id;
    else v_old_date:=old.entry_date; end if;
    if tg_op='UPDATE' and tg_table_name in ('birth_applications','orders') and pg_trigger_depth()>1
       and (to_jsonb(new)-'paid')=(to_jsonb(old)-'paid') then v_payment_only:=true; end if;
    if exists (select 1 from public.monthly_closings c where c.month_start=date_trunc('month',v_old_date)::date) and not v_payment_only then
      raise exception 'এই রেকর্ডের মাসিক হিসাব ক্লোজ করা হয়েছে; পরিবর্তন বা মুছে ফেলা যাবে না';
    end if;
    if tg_op='DELETE' and v_source_type is not null and exists (select 1 from public.payment_transactions p where p.source_type=v_source_type and p.source_id=v_source_id) then
      raise exception 'এই কাজের পেমেন্ট লেজার আছে; লেজার রেকর্ডসহ হিসাব যাচাই ছাড়া কাজ মুছবেন না';
    end if;
  end if;
  if tg_op <> 'DELETE' then
    if tg_table_name='birth_applications' then v_new_date:=new.application_date; if new.paid>new.total then raise exception 'জমার পরিমাণ মোট টাকার চেয়ে বেশি হতে পারবে না'; end if;
    elsif tg_table_name='orders' then v_new_date:=new.order_date; if new.paid>new.total then raise exception 'জমার পরিমাণ মোট টাকার চেয়ে বেশি হতে পারবে না'; end if;
    else v_new_date:=new.entry_date; end if;
    if exists (select 1 from public.monthly_closings c where c.month_start=date_trunc('month',v_new_date)::date) and not v_payment_only then
      raise exception 'এই রেকর্ডের মাসিক হিসাব ক্লোজ করা হয়েছে; নতুন বা পরিবর্তিত রেকর্ড যোগ করা যাবে না';
    end if;
  end if;
  if tg_op='DELETE' then return old; end if; return new;
end $$;
drop trigger if exists birth_applications_closed_month_guard on public.birth_applications;
create trigger birth_applications_closed_month_guard before insert or update or delete on public.birth_applications for each row execute function public.guard_closed_month_source_records();
drop trigger if exists orders_closed_month_guard on public.orders;
create trigger orders_closed_month_guard before insert or update or delete on public.orders for each row execute function public.guard_closed_month_source_records();
drop trigger if exists accounts_closed_month_guard on public.accounts;
create trigger accounts_closed_month_guard before insert or update or delete on public.accounts for each row execute function public.guard_closed_month_source_records();

create or replace function public.close_month(p_month_start date,p_note text default '')
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  v_start date:=date_trunc('month',p_month_start)::date;
  v_end date:=(date_trunc('month',p_month_start)+interval '1 month')::date;
  v_snapshot jsonb;
begin
  if not public.current_user_is_main_admin() then raise exception 'শুধু প্রধান প্রশাসক মাস ক্লোজ করতে পারবেন'; end if;
  if p_month_start is null or p_month_start<>v_start then raise exception 'মাসের প্রথম তারিখ নির্বাচন করুন'; end if;
  if v_start>date_trunc('month',current_date)::date then raise exception 'ভবিষ্যৎ মাস ক্লোজ করা যাবে না'; end if;
  if exists(select 1 from public.monthly_closings where month_start=v_start) then raise exception 'এই মাস ইতোমধ্যে ক্লোজ করা হয়েছে'; end if;
  select jsonb_build_object(
    'month_start',v_start,'month_end_exclusive',v_end,
    'jobs',(select count(*) from public.birth_applications where application_date>=v_start and application_date<v_end)+(select count(*) from public.orders where order_date>=v_start and order_date<v_end),
    'birth_work_total',(select coalesce(sum(greatest(total-fee,0)),0) from public.birth_applications where application_date>=v_start and application_date<v_end),
    'order_work_total',(select coalesce(sum(total),0) from public.orders where order_date>=v_start and order_date<v_end),
    'birth_legacy_paid',(select coalesce(sum(greatest(b.paid-coalesce(pt.paid_by_ledger,0),0)),0) from public.birth_applications b left join (select source_id,sum(amount) paid_by_ledger from public.payment_transactions where source_type='birth' group by source_id) pt on pt.source_id=b.id where b.application_date>=v_start and b.application_date<v_end),
    'order_legacy_paid',(select coalesce(sum(greatest(o.paid-coalesce(pt.paid_by_ledger,0),0)),0) from public.orders o left join (select source_id,sum(amount) paid_by_ledger from public.payment_transactions where source_type='order' group by source_id) pt on pt.source_id=o.id where o.order_date>=v_start and o.order_date<v_end),
    'ledger_cash_received',(select coalesce(sum(amount),0) from public.payment_transactions where received_on>=v_start and received_on<v_end),
    'other_income',(select coalesce(sum(amount),0) from public.accounts where entry_type='income' and entry_date>=v_start and entry_date<v_end),
    'expenses',(select coalesce(sum(amount),0) from public.accounts where entry_type='expense' and entry_date>=v_start and entry_date<v_end),
    'government_fees',(select coalesce(sum(least(fee,paid)),0) from public.birth_applications where application_date>=v_start and application_date<v_end),
    'outstanding_due',(select coalesce(sum(greatest(total-paid,0)),0) from public.birth_applications where application_date>=v_start and application_date<v_end)+(select coalesce(sum(greatest(total-paid,0)),0) from public.orders where order_date>=v_start and order_date<v_end),
    'basis_note','Legacy aggregate paid values are assigned to the work date. Government fees are assigned to the application month because separate fee-remittance dates are not stored. New ledger receipts use actual received_on dates.'
  ) into v_snapshot;
  insert into public.monthly_closings(month_start,closed_by,snapshot,note) values(v_start,(select auth.uid()),v_snapshot,coalesce(p_note,''));
  return v_snapshot;
end $$;
revoke all on function public.close_month(date,text) from public,anon;
grant execute on function public.close_month(date,text) to authenticated;

create or replace function public.prevent_monthly_closing_mutation()
returns trigger language plpgsql set search_path = '' as $$
begin raise exception 'মাসিক ক্লোজিং স্থায়ী; পরিবর্তন বা মুছে ফেলা যাবে না'; end $$;
drop trigger if exists monthly_closings_immutable on public.monthly_closings;
create trigger monthly_closings_immutable before update or delete on public.monthly_closings for each row execute function public.prevent_monthly_closing_mutation();

comment on table public.payment_transactions is 'Newly received instalments only. Legacy aggregate paid amounts are intentionally not backfilled because their actual receipt dates are unknown.';
comment on table public.monthly_closings is 'Immutable monthly report snapshots created when an authorized main administrator closes a month.';
