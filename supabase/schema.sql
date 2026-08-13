create extension if not exists pgcrypto;

create table if not exists public.suppliers (
  rut text primary key,
  name text not null,
  company_size text,
  region text,
  activity text,
  updated_at timestamptz not null default now()
);

create table if not exists public.purchase_orders (
  code text primary key,
  buyer_code integer not null default 100488 check (buyer_code = 100488),
  sent_at timestamptz,
  name text,
  description text,
  status text not null,
  mechanism text,
  currency text,
  net_amount_clp numeric(18,2),
  total_amount_clp numeric(18,2),
  purchasing_unit text,
  supplier_rut text references public.suppliers(rut),
  category_l1 text,
  source_updated_at timestamptz,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  data_hash text not null,
  source_url text
);

create table if not exists public.purchase_order_items (
  id bigint generated always as identity primary key,
  order_code text not null references public.purchase_orders(code) on delete cascade,
  line_key text not null,
  product_code text,
  product_name text,
  description text,
  quantity numeric(18,4),
  unit text,
  net_amount_clp numeric(18,2),
  unique(order_code, line_key)
);

create table if not exists public.procurements (
  code text primary key,
  buyer_code integer not null default 100488 check (buyer_code = 100488),
  name text,
  description text,
  status text not null,
  procurement_type text,
  published_at timestamptz,
  closes_at timestamptz,
  awarded_at timestamptz,
  estimated_amount_clp numeric(18,2),
  purchasing_unit text,
  supplier_rut text references public.suppliers(rut),
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  data_hash text not null,
  source_url text
);

create table if not exists public.entity_changes (
  id bigint generated always as identity primary key,
  entity_type text not null check (entity_type in ('purchase_order','procurement')),
  entity_code text not null,
  observed_at timestamptz not null default now(),
  old_status text,
  new_status text,
  old_amount_clp numeric(18,2),
  new_amount_clp numeric(18,2),
  old_supplier_rut text,
  new_supplier_rut text,
  changed_fields jsonb not null default '{}'::jsonb
);

create table if not exists public.sync_runs (
  id bigint generated always as identity primary key,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  mode text not null check (mode in ('historical','daily','recheck')),
  status text not null default 'running' check (status in ('running','success','partial','failed')),
  rows_seen integer not null default 0,
  rows_inserted integer not null default 0,
  rows_updated integer not null default 0,
  error_message text,
  metadata jsonb not null default '{}'::jsonb
);

create index if not exists purchase_orders_sent_at_idx on public.purchase_orders(sent_at desc);
create index if not exists purchase_orders_status_idx on public.purchase_orders(status);
create index if not exists purchase_orders_supplier_idx on public.purchase_orders(supplier_rut);
create index if not exists procurements_status_idx on public.procurements(status);
create index if not exists procurements_published_at_idx on public.procurements(published_at desc);
create index if not exists entity_changes_lookup_idx on public.entity_changes(entity_type, entity_code, observed_at desc);

create or replace view public.dashboard_orders as
select
  po.code,
  po.sent_at,
  po.name,
  po.status,
  po.mechanism,
  po.total_amount_clp,
  po.purchasing_unit,
  po.category_l1,
  s.rut as supplier_rut,
  s.name as supplier_name,
  s.company_size
from public.purchase_orders po
left join public.suppliers s on s.rut = po.supplier_rut;

alter table public.suppliers enable row level security;
alter table public.purchase_orders enable row level security;
alter table public.purchase_order_items enable row level security;
alter table public.procurements enable row level security;
alter table public.entity_changes enable row level security;
alter table public.sync_runs enable row level security;

drop policy if exists "Public read suppliers" on public.suppliers;
create policy "Public read suppliers" on public.suppliers for select using (true);
drop policy if exists "Public read orders" on public.purchase_orders;
create policy "Public read orders" on public.purchase_orders for select using (true);
drop policy if exists "Public read order items" on public.purchase_order_items;
create policy "Public read order items" on public.purchase_order_items for select using (true);
drop policy if exists "Public read procurements" on public.procurements;
create policy "Public read procurements" on public.procurements for select using (true);
drop policy if exists "Public read changes" on public.entity_changes;
create policy "Public read changes" on public.entity_changes for select using (true);
drop policy if exists "Public read completed syncs" on public.sync_runs;
create policy "Public read completed syncs" on public.sync_runs
  for select using (status in ('success','partial'));

comment on table public.purchase_orders is 'Órdenes de compra vigentes de la I. Municipalidad de La Cisterna (buyer 100488).';
comment on table public.entity_changes is 'Cambios observados; observed_at es la fecha de detección, no necesariamente la fecha exacta del cambio en ChileCompra.';
