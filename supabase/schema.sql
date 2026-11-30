-- Run this once in your Supabase project: SQL Editor -> New query -> Run

create table if not exists public.orders (
  id text primary key,
  created_at timestamptz not null default now(),
  status text not null default 'Pending',
  customer_id text,
  customer_name text,
  firm_name text,
  customer_phone text,
  delivery_date text,
  note text default '',
  items jsonb not null default '[]'::jsonb
);

create table if not exists public.customers (
  id text primary key,
  name text not null,
  firm_name text default '',
  phone text not null,
  email text default '',
  city text default '',
  gstin text default '',
  customer_type text not null default 'presentation',
  active boolean not null default true,
  created_at text
);

create table if not exists public.app_kv (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

-- Enable Row Level Security with open policies for the anon/publishable key
-- (This app uses mobile-number login in the frontend; tighten RLS if you add Supabase Auth later.)
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.orders to anon, authenticated;
grant select, insert, update, delete on public.customers to anon, authenticated;
grant select, insert, update, delete on public.app_kv to anon, authenticated;

alter table public.orders enable row level security;
alter table public.customers enable row level security;
alter table public.app_kv enable row level security;

drop policy if exists "orders_anon_all" on public.orders;
create policy "orders_anon_all" on public.orders
  for all to anon, authenticated
  using (true) with check (true);

drop policy if exists "customers_anon_all" on public.customers;
create policy "customers_anon_all" on public.customers
  for all to anon, authenticated
  using (true) with check (true);

drop policy if exists "app_kv_anon_all" on public.app_kv;
create policy "app_kv_anon_all" on public.app_kv
  for all to anon, authenticated
  using (true) with check (true);

-- Enable Realtime on orders and customers (optional, app also polls safely)
alter publication supabase_realtime add table public.orders;
alter publication supabase_realtime add table public.customers;
