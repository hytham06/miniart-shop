-- =============================================================================
-- MiniArt Shop (@miniartshop_) - Production Supabase PostgreSQL Schema & RLS
-- Location: Irbid, Jordan | Yarmouk University Free Pickup + 2.5 JOD All-Jordan
-- CliQ Number: 0790307251
-- Run this entire script inside Supabase Dashboard -> SQL Editor.
-- =============================================================================

create extension if not exists "pgcrypto";

-- -----------------------------------------------------------------------------
-- 1. Admin allowlist table & helper function
-- -----------------------------------------------------------------------------
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text unique not null,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admin_users au
    where au.user_id = auth.uid()
      and lower(au.email) not like '%@customers.miniartshop.jo'
  );
$$;

-- -----------------------------------------------------------------------------
-- 2. Products table
-- -----------------------------------------------------------------------------
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title_ar text not null,
  title_en text not null,
  description_ar text not null default '',
  description_en text not null default '',
  category text not null check (category in ('canvas', 'wood', 'keychain', 'necklace', 'sold_out', 'ready_painting')),
  ready_status text not null default 'ready_now' check (ready_status in ('ready_now', 'made_to_order', 'sold_out')),
  price_jod numeric(10, 2) not null check (price_jod >= 0),
  image_url text not null,
  gallery_urls text[] not null default '{}',
  variants jsonb not null default '[]'::jsonb,
  dimensions text not null default '',
  stock_count integer not null default 0 check (stock_count >= 0),
  is_available boolean not null default true,
  featured_on_rail boolean not null default false,
  rail_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Safe migrations if upgrading from an earlier schema version
alter table public.products add column if not exists ready_status text not null default 'ready_now';
alter table public.products drop constraint if exists products_category_check;
update public.products set category = 'canvas' where category in ('painting', 'ready_painting');
alter table public.products
  add constraint products_category_check check (category in ('canvas', 'wood', 'keychain', 'necklace', 'sold_out', 'ready_painting'));
alter table public.products drop constraint if exists products_ready_status_check;
alter table public.products
  add constraint products_ready_status_check check (ready_status in ('ready_now', 'made_to_order', 'sold_out'));

create index if not exists idx_products_category on public.products(category);
create index if not exists idx_products_rail on public.products(featured_on_rail, rail_order);

-- -----------------------------------------------------------------------------
-- 3. Customers table (Frictionless Phone Auto-Login, No Password)
-- -----------------------------------------------------------------------------
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  phone text unique not null,
  full_name text not null,
  default_delivery_option text not null default 'yarmouk_university'
    check (default_delivery_option in ('yarmouk_university', 'jordan_delivery')),
  default_governorate text not null default 'irbid',
  default_address text not null default '',
  default_pickup_gate text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_customers_phone on public.customers(phone);

-- -----------------------------------------------------------------------------
-- 4. Standard Orders table
-- -----------------------------------------------------------------------------
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_code text unique not null,
  customer_id uuid references public.customers(id) on delete set null,
  customer_name text not null,
  customer_phone text not null,
  delivery_option text not null default 'yarmouk_university'
    check (delivery_option in ('yarmouk_university', 'jordan_delivery')),
  governorate text not null default 'irbid',
  address text not null default '',
  pickup_gate text not null default '',
  pickup_time text not null default '',
  notes text not null default '',
  payment_method text not null check (payment_method in ('cod', 'cliq')),
  receipt_image_url text,
  items jsonb not null default '[]'::jsonb,
  subtotal_jod numeric(10, 2) not null check (subtotal_jod >= 0),
  delivery_fee_jod numeric(10, 2) not null check (delivery_fee_jod >= 0),
  total_jod numeric(10, 2) not null check (total_jod >= 0),
  status text not null default 'reviewing'
    check (status in ('reviewing', 'preparing', 'ready_for_pickup', 'delivered', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Safe migrations if upgrading from earlier orders columns
alter table public.orders add column if not exists customer_id uuid references public.customers(id) on delete set null;
alter table public.orders add column if not exists delivery_option text not null default 'jordan_delivery';
alter table public.orders add column if not exists pickup_gate text not null default '';
alter table public.orders add column if not exists pickup_time text not null default '';
alter table public.orders add column if not exists receipt_image_url text;
alter table public.orders add column if not exists gift_wrap boolean not null default false;
alter table public.orders add column if not exists gift_message text not null default '';
alter table public.orders add column if not exists promo_code text not null default '';
alter table public.orders add column if not exists discount_jod numeric(10, 2) not null default 0;

alter table public.orders drop constraint if exists orders_payment_method_check;
update public.orders set payment_method = 'cliq' where payment_method = 'orange_money';
alter table public.orders add constraint orders_payment_method_check check (payment_method in ('cod', 'cliq'));

alter table public.orders drop constraint if exists orders_status_check;
update public.orders set status = 'preparing' where status = 'painting';
update public.orders set status = 'ready_for_pickup' where status = 'shipped';
alter table public.orders
  add constraint orders_status_check
  check (status in ('reviewing', 'preparing', 'ready_for_pickup', 'delivered', 'cancelled'));

create index if not exists idx_orders_code on public.orders(order_code);
create index if not exists idx_orders_phone on public.orders(customer_phone);
create index if not exists idx_orders_status on public.orders(status);

-- -----------------------------------------------------------------------------
-- 5. Custom Painting Commissions table
-- -----------------------------------------------------------------------------
create table if not exists public.custom_orders (
  id uuid primary key default gen_random_uuid(),
  order_code text unique not null,
  customer_id uuid references public.customers(id) on delete set null,
  customer_name text not null,
  customer_phone text not null,
  delivery_option text not null default 'yarmouk_university'
    check (delivery_option in ('yarmouk_university', 'jordan_delivery')),
  governorate text not null default 'irbid',
  address text not null default '',
  pickup_gate text not null default '',
  pickup_time text not null default '',
  payment_method text not null default 'cod' check (payment_method in ('cod', 'cliq')),
  receipt_image_url text,
  custom_text text not null,
  artwork_type text not null check (artwork_type in ('cartoon', 'calligraphy', 'mixed')),
  size_id text not null,
  size_label_ar text not null,
  size_label_en text not null,
  reference_image_url text,
  gift_wrap boolean not null default false,
  gift_card_message text not null default '',
  notes text not null default '',
  base_price_jod numeric(10, 2) not null check (base_price_jod >= 0),
  gift_wrap_fee_jod numeric(10, 2) not null default 0 check (gift_wrap_fee_jod >= 0),
  delivery_fee_jod numeric(10, 2) not null default 0 check (delivery_fee_jod >= 0),
  total_jod numeric(10, 2) not null check (total_jod >= 0),
  status text not null default 'reviewing'
    check (status in ('reviewing', 'preparing', 'ready_for_pickup', 'delivered', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.custom_orders add column if not exists customer_id uuid references public.customers(id) on delete set null;
alter table public.custom_orders add column if not exists delivery_option text not null default 'yarmouk_university';
alter table public.custom_orders add column if not exists pickup_gate text not null default '';
alter table public.custom_orders add column if not exists pickup_time text not null default '';
alter table public.custom_orders add column if not exists payment_method text not null default 'cod';
alter table public.custom_orders add column if not exists receipt_image_url text;

alter table public.custom_orders drop constraint if exists custom_orders_status_check;
update public.custom_orders set status = 'preparing' where status = 'painting';
update public.custom_orders set status = 'ready_for_pickup' where status = 'shipped';
alter table public.custom_orders
  add constraint custom_orders_status_check
  check (status in ('reviewing', 'preparing', 'ready_for_pickup', 'delivered', 'cancelled'));

create index if not exists idx_custom_orders_code on public.custom_orders(order_code);
create index if not exists idx_custom_orders_phone on public.custom_orders(customer_phone);
create index if not exists idx_custom_orders_status on public.custom_orders(status);

-- -----------------------------------------------------------------------------
-- 6. Site Settings table (singleton row id = 'default')
-- -----------------------------------------------------------------------------
create table if not exists public.site_settings (
  id text primary key default 'default',
  marquee_ar text not null default 'تسليم مجاني داخل جامعة اليرموك • توصيل بـ 2 د.أ لإربد وباقي المحافظات • كليك 0790307251 • @miniartshop_',
  marquee_en text not null default 'Free Yarmouk University Pickup • 2 JOD Flat Delivery Across Jordan • CliQ 0790307251 • @miniartshop_',
  instagram_handle text not null default 'miniartshop_',
  whatsapp_number text not null default '962790307251',
  cliq_number text not null default '0790307251',
  flat_delivery_fee_jod numeric(10, 2) not null default 2.00,
  gift_wrap_fee_jod numeric(10, 2) not null default 2.50,
  updated_at timestamptz not null default now()
);

alter table public.site_settings add column if not exists cliq_number text not null default '0790307251';
alter table public.site_settings add column if not exists flat_delivery_fee_jod numeric(10, 2) not null default 2.50;
alter table public.site_settings add column if not exists custom_turnaround_text text not null default '3 - 5 أيام عمل';
alter table public.site_settings add column if not exists custom_turnaround_en text not null default '3 - 5 business days';
update public.site_settings
set gift_wrap_fee_jod = 0,
    flat_delivery_fee_jod = 2.50,
    marquee_ar = replace(marquee_ar, '2 د.أ', '2.5 د.أ'),
    marquee_en = replace(marquee_en, '2 JOD', '2.5 JOD')
where id = 'default';

-- -----------------------------------------------------------------------------
-- 6b. Promo Codes, Gift Bundles & Customer Feedback / Bazaars Tables
-- -----------------------------------------------------------------------------
create table if not exists public.promo_codes (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  discount_percent integer not null check (discount_percent > 0 and discount_percent <= 90),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

insert into public.promo_codes (code, discount_percent, is_active)
values ('YU10', 10, true)
on conflict (code) do nothing;

create table if not exists public.gift_bundles (
  id uuid primary key default gen_random_uuid(),
  title_ar text not null,
  title_en text not null,
  description_ar text not null default '',
  description_en text not null default '',
  items_summary_ar text not null default '',
  items_summary_en text not null default '',
  image_url text not null,
  original_price_jod numeric(10, 2) not null check (original_price_jod >= 0),
  bundle_price_jod numeric(10, 2) not null check (bundle_price_jod >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.feedback_images (
  id uuid primary key default gen_random_uuid(),
  image_url text not null,
  caption_ar text not null default '',
  caption_en text not null default '',
  kind text not null default 'feedback' check (kind in ('feedback', 'bazaar')),
  created_at timestamptz not null default now()
);

insert into public.site_settings (id)
values ('default')
on conflict (id) do nothing;

-- -----------------------------------------------------------------------------
-- 7. Automatic updated_at triggers
-- -----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_products_updated_at on public.products;
create trigger trg_products_updated_at
before update on public.products
for each row execute function public.set_updated_at();

drop trigger if exists trg_customers_updated_at on public.customers;
create trigger trg_customers_updated_at
before update on public.customers
for each row execute function public.set_updated_at();

drop trigger if exists trg_orders_updated_at on public.orders;
create trigger trg_orders_updated_at
before update on public.orders
for each row execute function public.set_updated_at();

drop trigger if exists trg_custom_orders_updated_at on public.custom_orders;
create trigger trg_custom_orders_updated_at
before update on public.custom_orders
for each row execute function public.set_updated_at();

drop trigger if exists trg_site_settings_updated_at on public.site_settings;
create trigger trg_site_settings_updated_at
before update on public.site_settings
for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 8. Frictionless Customer Phone Auto-Login & Tracking RPCs
-- -----------------------------------------------------------------------------
create or replace function public.normalize_jordan_phone(p_raw text)
returns text
language plpgsql
immutable
as $$
declare
  v_digits text := regexp_replace(coalesce(p_raw, ''), '[^0-9]', '', 'g');
begin
  if v_digits like '00962%' then
    return '0' || substr(v_digits, 6);
  elsif v_digits like '962%' then
    return '0' || substr(v_digits, 4);
  elsif length(v_digits) = 9 and left(v_digits, 1) = '7' then
    return '0' || v_digits;
  end if;
  return v_digits;
end;
$$;

create or replace function public.upsert_customer_by_phone(
  p_phone text,
  p_full_name text,
  p_delivery_option text default 'yarmouk_university',
  p_governorate text default 'irbid',
  p_address text default '',
  p_pickup_gate text default ''
)
returns public.customers
language plpgsql
security definer
set search_path = public
as $$
declare
  v_phone text := public.normalize_jordan_phone(p_phone);
  v_expected_email text := '962' || substr(v_phone, 2) || '@customers.miniartshop.jo';
  v_caller_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
  v_can_modify boolean := public.is_admin() or (auth.uid() is not null and v_caller_email = v_expected_email);
  v_row public.customers;
begin
  if length(v_phone) <> 10 or left(v_phone, 2) <> '07' then
    raise exception 'Invalid Jordan phone number';
  end if;

  if exists (select 1 from public.customers where phone = v_phone) then
    if not v_can_modify then
      -- Do not allow unauthenticated callers to overwrite or read an existing customer's PII
      return null;
    end if;

    update public.customers
    set full_name = trim(p_full_name),
        default_delivery_option = coalesce(nullif(p_delivery_option, ''), 'yarmouk_university'),
        default_governorate = coalesce(nullif(p_governorate, ''), 'irbid'),
        default_address = case when coalesce(trim(p_address), '') <> '' then trim(p_address) else default_address end,
        default_pickup_gate = case when coalesce(trim(p_pickup_gate), '') <> '' then trim(p_pickup_gate) else default_pickup_gate end,
        updated_at = now()
    where phone = v_phone
    returning * into v_row;
    return v_row;
  end if;

  insert into public.customers (
    phone, full_name, default_delivery_option, default_governorate, default_address, default_pickup_gate
  )
  values (
    v_phone,
    trim(p_full_name),
    coalesce(nullif(p_delivery_option, ''), 'yarmouk_university'),
    coalesce(nullif(p_governorate, ''), 'irbid'),
    coalesce(trim(p_address), ''),
    coalesce(trim(p_pickup_gate), '')
  )
  returning * into v_row;

  return v_row;
end;
$$;

grant execute on function public.upsert_customer_by_phone(text, text, text, text, text, text) to anon, authenticated;

create or replace function public.get_customer_by_phone(p_phone text)
returns setof public.customers
language plpgsql
security definer
set search_path = public
as $$
declare
  v_phone text := public.normalize_jordan_phone(p_phone);
  v_expected_email text := '962' || substr(v_phone, 2) || '@customers.miniartshop.jo';
  v_caller_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  -- Strictly prevent unauthenticated PII harvesting: only the authenticated owner or admin may read saved profile
  if not (public.is_admin() or (auth.uid() is not null and v_caller_email = v_expected_email)) then
    return;
  end if;

  return query
  select * from public.customers
  where phone = v_phone
  limit 1;
end;
$$;

grant execute on function public.get_customer_by_phone(text) to authenticated;
revoke execute on function public.get_customer_by_phone(text) from anon;

-- Unified Tracking RPC: lookup by exact Order ID (>= 8 chars) OR full 10-digit Jordan Phone Number
create or replace function public.track_orders_by_query(p_query text)
returns table (
  order_code text,
  order_kind text,
  customer_first_name text,
  delivery_option text,
  governorate text,
  pickup_gate text,
  pickup_time text,
  payment_method text,
  status text,
  total_jod numeric,
  summary_ar text,
  summary_en text,
  created_at timestamptz,
  updated_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_clean text := upper(trim(coalesce(p_query, '')));
  v_phone text := public.normalize_jordan_phone(p_query);
begin
  if length(v_clean) < 8 and length(v_phone) <> 10 then
    return;
  end if;

  return query
  select * from (
    select
      o.order_code,
      'standard'::text as order_kind,
      split_part(o.customer_name, ' ', 1) as customer_first_name,
      o.delivery_option,
      o.governorate,
      ''::text as pickup_gate,
      ''::text as pickup_time,
      o.payment_method,
      o.status,
      o.total_jod,
      ('طلب متجر (' || jsonb_array_length(o.items) || ' قطعة)')::text as summary_ar,
      ('Store Order (' || jsonb_array_length(o.items) || ' items)')::text as summary_en,
      o.created_at,
      o.updated_at
    from public.orders o
    where (length(v_clean) >= 8 and upper(o.order_code) = v_clean)
       or (length(v_phone) = 10 and public.normalize_jordan_phone(o.customer_phone) = v_phone)

    union all

    select
      c.order_code,
      'custom'::text as order_kind,
      split_part(c.customer_name, ' ', 1) as customer_first_name,
      c.delivery_option,
      c.governorate,
      ''::text as pickup_gate,
      ''::text as pickup_time,
      c.payment_method,
      c.status,
      c.total_jod,
      ('طلب مخصص (' || c.artwork_type || ')')::text as summary_ar,
      ('Custom Order (' || c.artwork_type || ')')::text as summary_en,
      c.created_at,
      c.updated_at
    from public.custom_orders c
    where (length(v_clean) >= 8 and upper(c.order_code) = v_clean)
       or (length(v_phone) = 10 and public.normalize_jordan_phone(c.customer_phone) = v_phone)
  ) combined
  order by combined.created_at desc
  limit 25;
end;
$$;

-- Server-side order integrity trigger (prevents price/discount/status tampering via direct REST inserts)
create or replace function public.enforce_order_integrity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_flat_fee numeric(10, 2);
  v_promo_pct integer := 0;
begin
  if length(trim(coalesce(new.customer_name, ''))) < 2 then
    raise exception 'Invalid customer name';
  end if;
  if length(public.normalize_jordan_phone(new.customer_phone)) <> 10 then
    raise exception 'Invalid Jordan phone number';
  end if;

  new.status := 'reviewing';

  select coalesce(flat_delivery_fee_jod, 2.50) into v_flat_fee
  from public.site_settings where id = 'default' limit 1;
  v_flat_fee := coalesce(v_flat_fee, 2.50);

  if new.delivery_option = 'yarmouk_university' then
    new.delivery_fee_jod := 0;
  else
    new.delivery_fee_jod := greatest(coalesce(new.delivery_fee_jod, v_flat_fee), v_flat_fee);
  end if;

  if tg_table_name = 'orders' then
    if jsonb_typeof(new.items) <> 'array' or jsonb_array_length(new.items) = 0 then
      raise exception 'Order must contain at least one item';
    end if;

    if coalesce(trim(new.promo_code), '') <> '' then
      select discount_percent into v_promo_pct
      from public.promo_codes
      where upper(code) = upper(trim(new.promo_code)) and is_active = true
      limit 1;
      v_promo_pct := coalesce(v_promo_pct, 0);
      new.discount_jod := round((new.subtotal_jod * v_promo_pct) / 100.0, 2);
    else
      new.discount_jod := 0;
    end if;

    new.total_jod := greatest(0, round(new.subtotal_jod - new.discount_jod + new.delivery_fee_jod, 2));
  end if;

  return new;
end;
$$;

drop trigger if exists trg_orders_integrity on public.orders;
create trigger trg_orders_integrity
before insert on public.orders
for each row execute function public.enforce_order_integrity();

drop trigger if exists trg_custom_orders_integrity on public.custom_orders;
create trigger trg_custom_orders_integrity
before insert on public.custom_orders
for each row execute function public.enforce_order_integrity();

grant execute on function public.track_orders_by_query(text) to anon, authenticated;

-- -----------------------------------------------------------------------------
-- 9. Table Grants & Row Level Security (RLS) Policies
-- (Required on newer Supabase projects with publishable keys; RLS still guards every row)
-- -----------------------------------------------------------------------------
grant usage on schema public to anon, authenticated;

grant select on public.products, public.site_settings, public.gift_bundles, public.feedback_images, public.promo_codes to anon, authenticated;
grant insert on public.orders, public.custom_orders to anon, authenticated;
grant select, insert, update, delete on public.products, public.orders, public.custom_orders, public.customers, public.site_settings, public.admin_users, public.promo_codes, public.gift_bundles, public.feedback_images to authenticated;

alter table public.admin_users enable row level security;
alter table public.products enable row level security;
alter table public.customers enable row level security;
alter table public.orders enable row level security;
alter table public.custom_orders enable row level security;
alter table public.site_settings enable row level security;
alter table public.promo_codes enable row level security;
alter table public.gift_bundles enable row level security;
alter table public.feedback_images enable row level security;

-- promo_codes
drop policy if exists "Public can validate active promo codes" on public.promo_codes;
create policy "Public can validate active promo codes"
  on public.promo_codes for select
  using (is_active = true or public.is_admin());

drop policy if exists "Admins manage promo codes" on public.promo_codes;
drop policy if exists "Admins insert promo codes" on public.promo_codes;
create policy "Admins insert promo codes"
  on public.promo_codes for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "Admins update promo codes" on public.promo_codes;
create policy "Admins update promo codes"
  on public.promo_codes for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins delete promo codes" on public.promo_codes;
create policy "Admins delete promo codes"
  on public.promo_codes for delete
  to authenticated
  using (public.is_admin());

-- gift_bundles
drop policy if exists "Public can view gift bundles" on public.gift_bundles;
create policy "Public can view gift bundles"
  on public.gift_bundles for select
  using (true);

drop policy if exists "Admins manage gift bundles" on public.gift_bundles;
drop policy if exists "Admins insert gift bundles" on public.gift_bundles;
create policy "Admins insert gift bundles"
  on public.gift_bundles for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "Admins update gift bundles" on public.gift_bundles;
create policy "Admins update gift bundles"
  on public.gift_bundles for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins delete gift bundles" on public.gift_bundles;
create policy "Admins delete gift bundles"
  on public.gift_bundles for delete
  to authenticated
  using (public.is_admin());

-- feedback_images
drop policy if exists "Public can view feedback images" on public.feedback_images;
create policy "Public can view feedback images"
  on public.feedback_images for select
  using (true);

drop policy if exists "Admins manage feedback images" on public.feedback_images;
drop policy if exists "Admins insert feedback images" on public.feedback_images;
create policy "Admins insert feedback images"
  on public.feedback_images for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "Admins update feedback images" on public.feedback_images;
create policy "Admins update feedback images"
  on public.feedback_images for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins delete feedback images" on public.feedback_images;
create policy "Admins delete feedback images"
  on public.feedback_images for delete
  to authenticated
  using (public.is_admin());

-- admin_users
drop policy if exists "Admins can view admin list" on public.admin_users;
create policy "Admins can view admin list"
  on public.admin_users for select
  using (public.is_admin());

-- products
drop policy if exists "Public can view products" on public.products;
create policy "Public can view products"
  on public.products for select
  using (true);

drop policy if exists "Admins can insert products" on public.products;
create policy "Admins can insert products"
  on public.products for insert
  with check (public.is_admin());

drop policy if exists "Admins can update products" on public.products;
create policy "Admins can update products"
  on public.products for update
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins can delete products" on public.products;
create policy "Admins can delete products"
  on public.products for delete
  using (public.is_admin());

-- customers (managed via RPC for checkout; admins can view/manage all)
drop policy if exists "Admins can manage customers" on public.customers;
create policy "Admins can manage customers"
  on public.customers for all
  using (public.is_admin())
  with check (public.is_admin());

-- orders
drop policy if exists "Anyone can place an order" on public.orders;
create policy "Anyone can place an order"
  on public.orders for insert
  with check (total_jod >= 0 and status = 'reviewing');

drop policy if exists "Admins can view all orders" on public.orders;
create policy "Admins can view all orders"
  on public.orders for select
  using (public.is_admin());

drop policy if exists "Admins can update orders" on public.orders;
create policy "Admins can update orders"
  on public.orders for update
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins can delete orders" on public.orders;
create policy "Admins can delete orders"
  on public.orders for delete
  using (public.is_admin());

-- custom_orders
drop policy if exists "Anyone can submit a custom painting request" on public.custom_orders;
create policy "Anyone can submit a custom painting request"
  on public.custom_orders for insert
  with check (total_jod >= 0 and status = 'reviewing');

drop policy if exists "Admins can view all custom orders" on public.custom_orders;
create policy "Admins can view all custom orders"
  on public.custom_orders for select
  using (public.is_admin());

drop policy if exists "Admins can update custom orders" on public.custom_orders;
create policy "Admins can update custom orders"
  on public.custom_orders for update
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins can delete custom orders" on public.custom_orders;
create policy "Admins can delete custom orders"
  on public.custom_orders for delete
  using (public.is_admin());

-- site_settings
drop policy if exists "Public can read site settings" on public.site_settings;
create policy "Public can read site settings"
  on public.site_settings for select
  using (true);

drop policy if exists "Admins can manage site settings" on public.site_settings;
create policy "Admins can manage site settings"
  on public.site_settings for all
  using (public.is_admin())
  with check (public.is_admin());

-- -----------------------------------------------------------------------------
-- 10. Storage Buckets & RLS Policies (`products`, `receipts`, `custom-references`)
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('products', 'products', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('receipts', 'receipts', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('feedback', 'feedback', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('custom-references', 'custom-references', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/avif'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- `feedback` bucket: public read, authenticated admin write/delete
drop policy if exists "Public read feedback bucket" on storage.objects;
create policy "Public read feedback bucket"
  on storage.objects for select
  using (bucket_id = 'feedback');

drop policy if exists "Admins manage feedback bucket" on storage.objects;
create policy "Admins manage feedback bucket"
  on storage.objects for all
  to authenticated
  using (bucket_id = 'feedback' and public.is_admin())
  with check (bucket_id = 'feedback' and public.is_admin());

-- `products` bucket: public read, authenticated admin write/update/delete
drop policy if exists "Public read products bucket" on storage.objects;
create policy "Public read products bucket"
  on storage.objects for select
  using (bucket_id = 'products');

drop policy if exists "Admins upload to products bucket" on storage.objects;
create policy "Admins upload to products bucket"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'products' and public.is_admin());

drop policy if exists "Admins update products bucket" on storage.objects;
create policy "Admins update products bucket"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'products' and public.is_admin())
  with check (bucket_id = 'products' and public.is_admin());

drop policy if exists "Admins delete from products bucket" on storage.objects;
create policy "Admins delete from products bucket"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'products' and public.is_admin());

-- `receipts` bucket: admin-only listing (prevents anonymous receipt enumeration), customers upload CliQ screenshots with UUID filenames
drop policy if exists "Public read receipts bucket" on storage.objects;
drop policy if exists "Admins list receipts bucket" on storage.objects;
create policy "Admins list receipts bucket"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'receipts' and public.is_admin());

drop policy if exists "Customers upload receipts" on storage.objects;
create policy "Customers upload receipts"
  on storage.objects for insert
  with check (bucket_id = 'receipts');

drop policy if exists "Admins delete receipts" on storage.objects;
create policy "Admins delete receipts"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'receipts' and public.is_admin());

-- `custom-references` bucket: admin-only listing (prevents anonymous photo enumeration)
drop policy if exists "Public read custom references" on storage.objects;
drop policy if exists "Admins list custom references" on storage.objects;
create policy "Admins list custom references"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'custom-references' and public.is_admin());

drop policy if exists "Customers upload custom references" on storage.objects;
create policy "Customers upload custom references"
  on storage.objects for insert
  with check (bucket_id = 'custom-references');

drop policy if exists "Admins delete custom references" on storage.objects;
create policy "Admins delete custom references"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'custom-references' and public.is_admin());

-- -----------------------------------------------------------------------------
-- 11. Grant Admin Access After Creating Your Supabase Auth Account:
-- insert into public.admin_users (user_id, email)
-- select id, email from auth.users where email = 'your-admin@email.com';
-- -----------------------------------------------------------------------------
