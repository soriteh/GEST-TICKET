-- GEST-TICKET — RÉINITIALISATION COMPLÈTE DU SCHÉMA PUBLIC
-- ATTENTION : supprime définitivement les données des tables applicatives listées ci-dessous.
-- Les schémas gérés par Neon Auth et les autres schémas PostgreSQL ne sont pas supprimés.
-- Vérifier le projet Neon sélectionné avant exécution.

begin;

drop view if exists public.commission_payment_balances cascade;
drop view if exists public.stock_balances cascade;

drop table if exists public.commission_payments cascade;
drop table if exists public.commissions cascade;
drop table if exists public.commission_rates cascade;
drop table if exists public.ticket_returns cascade;
drop table if exists public.supplier_remittances cascade;
drop table if exists public.seller_remittances cascade;
drop table if exists public.ticket_sales cascade;
drop table if exists public.stock_movements cascade;
drop table if exists public.stock_transfers cascade;
drop table if exists public.ticket_batches cascade;
drop table if exists public.ticket_products cascade;
drop table if exists public.party_user_access cascade;
drop table if exists public.parties cascade;
drop table if exists public.audit_log cascade;
drop table if exists public.app_users cascade;

create extension if not exists pgcrypto;

create table if not exists app_users (
  id uuid primary key default gen_random_uuid(),
  auth_subject text not null unique,
  full_name text not null,
  email text,
  role text not null check (role in ('super_admin','admin','supplier','receiver','seller','accountant','viewer')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists parties (
  id uuid primary key default gen_random_uuid(),
  party_type text not null check (party_type in ('supplier','receiver','seller')),
  display_name text not null,
  phone text,
  email text,
  address text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists party_user_access (
  party_id uuid not null references parties(id) on delete restrict,
  app_user_id uuid not null references app_users(id) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (party_id, app_user_id)
);

create table if not exists ticket_products (
  id uuid primary key default gen_random_uuid(),
  sku text not null unique,
  name text not null,
  duration_label text,
  validity_label text,
  face_value_gnf bigint not null check (face_value_gnf >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists ticket_batches (
  id uuid primary key default gen_random_uuid(),
  batch_code text not null unique,
  product_id uuid not null references ticket_products(id) on delete restrict,
  supplier_party_id uuid not null references parties(id) on delete restrict,
  received_quantity integer not null check (received_quantity > 0),
  received_at timestamptz not null default now(),
  purchase_cost_gnf bigint check (purchase_cost_gnf is null or purchase_cost_gnf >= 0),
  note text,
  created_by uuid references app_users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists stock_transfers (
  id uuid primary key default gen_random_uuid(),
  transfer_code text not null unique,
  batch_id uuid not null references ticket_batches(id) on delete restrict,
  from_party_id uuid not null references parties(id) on delete restrict,
  to_party_id uuid not null references parties(id) on delete restrict,
  quantity integer not null check (quantity > 0),
  status text not null default 'draft' check (status in ('draft','validated','cancelled')),
  transferred_at timestamptz not null default now(),
  validated_at timestamptz,
  note text,
  created_by uuid references app_users(id) on delete set null,
  validated_by uuid references app_users(id) on delete set null,
  created_at timestamptz not null default now(),
  check (from_party_id <> to_party_id),
  check ((status = 'validated' and validated_at is not null) or status <> 'validated')
);

create table if not exists stock_movements (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references ticket_batches(id) on delete restrict,
  party_id uuid not null references parties(id) on delete restrict,
  movement_type text not null check (movement_type in ('receipt','transfer_in','transfer_out','sale','return_in','loss','adjustment_in','adjustment_out')),
  quantity_delta integer not null check (quantity_delta <> 0),
  source_type text not null,
  source_id uuid not null,
  occurred_at timestamptz not null default now(),
  created_by uuid references app_users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (source_type, source_id, party_id, movement_type)
);

create table if not exists ticket_sales (
  id uuid primary key default gen_random_uuid(),
  sale_code text not null unique,
  seller_party_id uuid not null references parties(id) on delete restrict,
  batch_id uuid not null references ticket_batches(id) on delete restrict,
  quantity integer not null check (quantity > 0),
  unit_price_gnf bigint not null check (unit_price_gnf >= 0),
  gross_amount_gnf bigint generated always as (quantity::bigint * unit_price_gnf) stored,
  status text not null default 'draft' check (status in ('draft','validated','cancelled')),
  sold_at timestamptz not null default now(),
  validated_at timestamptz,
  note text,
  created_by uuid references app_users(id) on delete set null,
  validated_by uuid references app_users(id) on delete set null,
  created_at timestamptz not null default now(),
  check ((status = 'validated' and validated_at is not null) or status <> 'validated')
);

create table if not exists seller_remittances (
  id uuid primary key default gen_random_uuid(),
  remittance_code text not null unique,
  seller_party_id uuid not null references parties(id) on delete restrict,
  receiver_party_id uuid not null references parties(id) on delete restrict,
  amount_gnf bigint not null check (amount_gnf > 0),
  payment_method text not null check (payment_method in ('cash','orange_money','mobile_money','bank_transfer','other')),
  reference text,
  status text not null default 'pending' check (status in ('pending','validated','rejected','reversed')),
  paid_at timestamptz not null default now(),
  validated_at timestamptz,
  note text,
  created_by uuid references app_users(id) on delete set null,
  validated_by uuid references app_users(id) on delete set null,
  created_at timestamptz not null default now(),
  check (seller_party_id <> receiver_party_id),
  check ((status = 'validated' and validated_at is not null) or status <> 'validated')
);

create table if not exists supplier_remittances (
  id uuid primary key default gen_random_uuid(),
  remittance_code text not null unique,
  receiver_party_id uuid not null references parties(id) on delete restrict,
  supplier_party_id uuid not null references parties(id) on delete restrict,
  amount_gnf bigint not null check (amount_gnf > 0),
  payment_method text not null check (payment_method in ('cash','orange_money','mobile_money','bank_transfer','other')),
  reference text,
  status text not null default 'pending' check (status in ('pending','validated','rejected','reversed')),
  paid_at timestamptz not null default now(),
  validated_at timestamptz,
  note text,
  created_by uuid references app_users(id) on delete set null,
  validated_by uuid references app_users(id) on delete set null,
  created_at timestamptz not null default now(),
  check (receiver_party_id <> supplier_party_id),
  check ((status = 'validated' and validated_at is not null) or status <> 'validated')
);

create table if not exists commission_rates (
  id uuid primary key default gen_random_uuid(),
  party_type text not null check (party_type in ('receiver','seller')),
  party_id uuid references parties(id) on delete restrict,
  rate_percent numeric(7,4) not null check (rate_percent >= 0 and rate_percent <= 100),
  effective_from date not null,
  effective_to date,
  created_by uuid references app_users(id) on delete set null,
  created_at timestamptz not null default now(),
  check (effective_to is null or effective_to >= effective_from),
  check ((party_type = 'receiver' and party_id is not null) or (party_type = 'seller' and party_id is not null))
);

create table if not exists commissions (
  id uuid primary key default gen_random_uuid(),
  beneficiary_party_id uuid not null references parties(id) on delete restrict,
  beneficiary_type text not null check (beneficiary_type in ('receiver','seller')),
  source_type text not null check (source_type in ('sale','seller_remittance')),
  source_id uuid not null,
  base_amount_gnf bigint not null check (base_amount_gnf >= 0),
  rate_percent numeric(7,4) not null check (rate_percent >= 0 and rate_percent <= 100),
  commission_amount_gnf bigint not null check (commission_amount_gnf >= 0),
  status text not null default 'pending' check (status in ('pending','partially_paid','paid','cancelled')),
  calculated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (source_type, source_id, beneficiary_party_id)
);

create table if not exists commission_payments (
  id uuid primary key default gen_random_uuid(),
  payment_code text not null unique,
  commission_id uuid not null references commissions(id) on delete restrict,
  payer_party_id uuid not null references parties(id) on delete restrict,
  amount_gnf bigint not null check (amount_gnf > 0),
  payment_method text not null check (payment_method in ('cash','orange_money','mobile_money','bank_transfer','other')),
  reference text,
  paid_at timestamptz not null default now(),
  created_by uuid references app_users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists ticket_returns (
  id uuid primary key default gen_random_uuid(),
  return_code text not null unique,
  batch_id uuid not null references ticket_batches(id) on delete restrict,
  from_party_id uuid not null references parties(id) on delete restrict,
  to_party_id uuid not null references parties(id) on delete restrict,
  quantity integer not null check (quantity > 0),
  reason text not null,
  status text not null default 'pending' check (status in ('pending','validated','rejected')),
  returned_at timestamptz not null default now(),
  validated_at timestamptz,
  created_by uuid references app_users(id) on delete set null,
  validated_by uuid references app_users(id) on delete set null,
  created_at timestamptz not null default now(),
  check (from_party_id <> to_party_id)
);

create table if not exists audit_log (
  id bigserial primary key,
  actor_user_id uuid references app_users(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  before_data jsonb,
  after_data jsonb,
  ip_address inet,
  user_agent text,
  created_at timestamptz not null default now()
);

create index if not exists idx_parties_type_active on parties(party_type, is_active);
create index if not exists idx_batches_supplier_date on ticket_batches(supplier_party_id, received_at desc);
create index if not exists idx_movements_party_batch_date on stock_movements(party_id, batch_id, occurred_at desc);
create index if not exists idx_transfers_status_date on stock_transfers(status, transferred_at desc);
create index if not exists idx_sales_seller_date on ticket_sales(seller_party_id, sold_at desc);
create index if not exists idx_sales_status_date on ticket_sales(status, sold_at desc);
create index if not exists idx_seller_remittances_receiver_date on seller_remittances(receiver_party_id, paid_at desc);
create index if not exists idx_supplier_remittances_supplier_date on supplier_remittances(supplier_party_id, paid_at desc);
create index if not exists idx_commissions_beneficiary_status on commissions(beneficiary_party_id, status);
create index if not exists idx_commission_payments_commission on commission_payments(commission_id, paid_at desc);
create index if not exists idx_audit_entity_date on audit_log(entity_type, entity_id, created_at desc);

create or replace view stock_balances as
select m.party_id, m.batch_id, b.product_id,
       sum(m.quantity_delta)::bigint as quantity_available
from stock_movements m
join ticket_batches b on b.id = m.batch_id
group by m.party_id, m.batch_id, b.product_id;

create or replace view commission_payment_balances as
select c.id as commission_id, c.beneficiary_party_id, c.commission_amount_gnf,
       coalesce(sum(p.amount_gnf),0)::bigint as amount_paid_gnf,
       greatest(c.commission_amount_gnf - coalesce(sum(p.amount_gnf),0),0)::bigint as amount_due_gnf
from commissions c
left join commission_payments p on p.commission_id = c.id
group by c.id, c.beneficiary_party_id, c.commission_amount_gnf;



commit;
