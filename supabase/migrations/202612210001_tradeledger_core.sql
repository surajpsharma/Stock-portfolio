-- TradeLedger AI core schema. Apply to the linked Supabase project.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  timezone text not null default 'Asia/Kolkata',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.broker_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  broker text not null check (broker in ('groww','zerodha','upstox','angel_one','5paisa','dhan','other')),
  account_label text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists public.import_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  broker_account_id uuid references public.broker_accounts(id) on delete set null,
  source_type text not null check (source_type in ('screenshot','csv','contract_note','manual')),
  storage_path text,
  original_filename text,
  status text not null default 'uploaded' check (status in ('uploaded','processing','needs_review','completed','failed')),
  extracted_data jsonb not null default '{}'::jsonb,
  error_message text,
  created_at timestamptz not null default now(),
  processed_at timestamptz
);
create table if not exists public.instruments (
  id uuid primary key default gen_random_uuid(),
  exchange text not null,
  symbol text not null,
  name text,
  segment text not null check (segment in ('equity','futures','options','currency','commodity','other')),
  instrument_type text,
  expiry_date date,
  strike_price numeric(20,6),
  option_type text check (option_type in ('CE','PE') or option_type is null),
  lot_size numeric(20,6),
  created_at timestamptz not null default now(),
  unique(exchange, symbol, expiry_date, strike_price, option_type)
);
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  broker_account_id uuid references public.broker_accounts(id) on delete set null,
  import_job_id uuid references public.import_jobs(id) on delete set null,
  instrument_id uuid references public.instruments(id) on delete set null,
  broker_order_id text,
  exchange text,
  symbol text not null,
  segment text not null check (segment in ('equity','futures','options','currency','commodity','other')),
  product_type text not null check (product_type in ('intraday','delivery','carry_forward','unknown')),
  side text not null check (side in ('buy','sell')),
  order_type text,
  status text not null check (status in ('pending','open','partially_filled','filled','cancelled','rejected','unknown')),
  quantity numeric(24,8) not null check (quantity > 0),
  order_price numeric(24,8),
  order_time timestamptz,
  trade_date date not null,
  raw_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique(user_id, broker_account_id, broker_order_id)
);
create table if not exists public.executions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  order_id uuid references public.orders(id) on delete set null,
  broker_execution_id text,
  symbol text not null,
  exchange text,
  segment text not null check (segment in ('equity','futures','options','currency','commodity','other')),
  side text not null check (side in ('buy','sell')),
  quantity numeric(24,8) not null check (quantity > 0),
  price numeric(24,8) not null check (price >= 0),
  executed_at timestamptz not null,
  trade_date date not null,
  raw_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique(user_id, broker_execution_id)
);
create table if not exists public.trade_charges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  order_id uuid references public.orders(id) on delete cascade,
  execution_id uuid references public.executions(id) on delete cascade,
  trade_date date not null,
  charge_type text not null check (charge_type in ('brokerage','stt','exchange_txn','gst','sebi','stamp_duty','ipft','other')),
  amount numeric(24,8) not null,
  is_estimated boolean not null default true,
  source text not null default 'estimate',
  created_at timestamptz not null default now()
);
create table if not exists public.import_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  import_job_id uuid not null references public.import_jobs(id) on delete cascade,
  proposed_records jsonb not null default '[]'::jsonb,
  corrected_records jsonb,
  review_status text not null default 'pending' check (review_status in ('pending','approved','rejected')),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_broker_accounts_user on public.broker_accounts(user_id);
create index if not exists idx_import_jobs_user_created on public.import_jobs(user_id, created_at desc);
create index if not exists idx_import_jobs_broker_account on public.import_jobs(broker_account_id);
create index if not exists idx_import_reviews_import_job on public.import_reviews(import_job_id);
create index if not exists idx_import_reviews_user on public.import_reviews(user_id);
create index if not exists idx_orders_user_trade_date on public.orders(user_id, trade_date desc);
create index if not exists idx_orders_broker_account on public.orders(broker_account_id);
create index if not exists idx_orders_import_job on public.orders(import_job_id);
create index if not exists idx_orders_instrument on public.orders(instrument_id);
create index if not exists idx_executions_user_trade_date on public.executions(user_id, trade_date desc);
create index if not exists idx_executions_order on public.executions(order_id);
create index if not exists idx_charges_user_trade_date on public.trade_charges(user_id, trade_date desc);
create index if not exists idx_trade_charges_execution on public.trade_charges(execution_id);
create index if not exists idx_trade_charges_order on public.trade_charges(order_id);

alter table public.profiles enable row level security;
alter table public.broker_accounts enable row level security;
alter table public.import_jobs enable row level security;
alter table public.instruments enable row level security;
alter table public.orders enable row level security;
alter table public.executions enable row level security;
alter table public.trade_charges enable row level security;
alter table public.import_reviews enable row level security;

create policy "profile owner access" on public.profiles for all to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
create policy "broker accounts owner access" on public.broker_accounts for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "import jobs owner access" on public.import_jobs for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "instruments readable by authenticated" on public.instruments for select to authenticated using (true);
create policy "orders owner access" on public.orders for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "executions owner access" on public.executions for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "charges owner access" on public.trade_charges for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "import reviews owner access" on public.import_reviews for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('trade-imports','trade-imports',false,10485760,array['image/png','image/jpeg','image/webp','application/pdf','text/csv'])
on conflict (id) do nothing;
create policy "Users can view own trade imports" on storage.objects for select to authenticated using (bucket_id = 'trade-imports' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Users can upload own trade imports" on storage.objects for insert to authenticated with check (bucket_id = 'trade-imports' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Users can delete own trade imports" on storage.objects for delete to authenticated using (bucket_id = 'trade-imports' and (storage.foldername(name))[1] = (select auth.uid())::text);
