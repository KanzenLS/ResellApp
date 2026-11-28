-- Resell: complete database setup. Paste everything into Supabase -> SQL Editor -> Run (once).

-- =====================================================================
-- Resell — initial schema
-- Single-owner reselling management app.
-- Money: numeric(14,2). Exchange rates: numeric(12,6) = RSD per 1 EUR,
-- stored on every money-bearing row at the time of the transaction so
-- historical results never change when the current rate changes.
-- =====================================================================

-- ---------- Enums ----------------------------------------------------
create type public.product_condition as enum ('brand_new', 'like_new', 'very_good', 'good', 'fair', 'damaged');
create type public.product_status as enum ('purchased', 'preparing', 'listed', 'reserved', 'sold');
create type public.currency_code as enum ('RSD', 'EUR');
create type public.app_language as enum ('en', 'sr');
create type public.app_theme as enum ('light', 'dark', 'system');

-- ---------- Helpers --------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------- profiles -------------------------------------------------
create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text check (char_length(display_name) <= 80),
  email        text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- ---------- user_settings --------------------------------------------
create table public.user_settings (
  user_id          uuid primary key references auth.users (id) on delete cascade,
  base_currency    public.currency_code not null default 'RSD',
  default_currency public.currency_code not null default 'RSD',
  eur_rate         numeric(12, 6) not null default 117.200000 check (eur_rate > 0 and eur_rate < 100000),
  language         public.app_language not null default 'sr',
  theme            public.app_theme not null default 'system',
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

-- ---------- categories -----------------------------------------------
create table public.categories (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null check (char_length(btrim(name)) between 1 and 60),
  color       text not null default '#64748b' check (color ~ '^#[0-9a-fA-F]{6}$'),
  icon        text not null default 'package' check (char_length(icon) between 1 and 40),
  sort_order  integer not null default 0,
  archived_at timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint categories_id_user_unique unique (id, user_id)
);
create unique index categories_user_name_unique on public.categories (user_id, lower(btrim(name)));
create index categories_user_idx on public.categories (user_id);

-- ---------- platforms ------------------------------------------------
create table public.platforms (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null check (char_length(btrim(name)) between 1 and 60),
  sort_order  integer not null default 0,
  archived_at timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint platforms_id_user_unique unique (id, user_id)
);
create unique index platforms_user_name_unique on public.platforms (user_id, lower(btrim(name)));
create index platforms_user_idx on public.platforms (user_id);

-- ---------- products -------------------------------------------------
create table public.products (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name            text not null check (char_length(btrim(name)) between 1 and 200),
  image_path      text check (image_path is null or char_length(image_path) <= 300),
  category_id     uuid not null,
  brand           text check (char_length(brand) <= 100),
  condition       public.product_condition not null default 'good',
  -- Currency + EUR rate for retail / purchase / expected prices.
  currency        public.currency_code not null default 'RSD',
  eur_rate        numeric(12, 6) not null check (eur_rate > 0),
  retail_price    numeric(14, 2) check (retail_price >= 0),
  purchase_price  numeric(14, 2) not null check (purchase_price >= 0),
  expected_price  numeric(14, 2) check (expected_price >= 0),
  -- Sale (realized) data — only present once sold.
  sale_price      numeric(14, 2) check (sale_price >= 0),
  sale_currency   public.currency_code,
  sale_eur_rate   numeric(12, 6) check (sale_eur_rate > 0),
  purchase_date   date not null,
  listing_date    date,
  sale_date       date,
  purchase_source text check (char_length(purchase_source) <= 120),
  platform_id     uuid,
  status          public.product_status not null default 'purchased',
  notes           text check (char_length(notes) <= 5000),
  archived_at     timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint products_id_user_unique unique (id, user_id),
  -- Composite FKs guarantee a product can only reference the owner's own rows.
  -- ON DELETE NO ACTION keeps historical sales intact (categories/platforms are archived, not deleted).
  constraint products_category_fk foreign key (category_id, user_id)
    references public.categories (id, user_id) on delete no action,
  constraint products_platform_fk foreign key (platform_id, user_id)
    references public.platforms (id, user_id) on delete no action,
  constraint products_sold_requires_sale_data check (
    status <> 'sold' or (sale_price is not null and sale_date is not null and sale_currency is not null and sale_eur_rate is not null)
  ),
  constraint products_sale_data_only_when_sold check (
    status = 'sold' or (sale_price is null and sale_date is null and sale_currency is null and sale_eur_rate is null)
  ),
  constraint products_sale_after_purchase check (sale_date is null or sale_date >= purchase_date)
);
create index products_user_status_idx on public.products (user_id, status);
create index products_user_sale_date_idx on public.products (user_id, sale_date) where sale_date is not null;
create index products_user_purchase_date_idx on public.products (user_id, purchase_date);
create index products_category_idx on public.products (category_id);
create index products_platform_idx on public.products (platform_id);

-- ---------- product_expenses -----------------------------------------
create table public.product_expenses (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  product_id   uuid not null,
  name         text not null check (char_length(btrim(name)) between 1 and 100),
  amount       numeric(14, 2) not null check (amount >= 0),
  currency     public.currency_code not null default 'RSD',
  eur_rate     numeric(12, 6) not null check (eur_rate > 0),
  expense_date date not null,
  description  text check (char_length(description) <= 1000),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint product_expenses_product_fk foreign key (product_id, user_id)
    references public.products (id, user_id) on delete cascade
);
create index product_expenses_product_idx on public.product_expenses (product_id);
create index product_expenses_user_date_idx on public.product_expenses (user_id, expense_date);

-- ---------- monthly_goals --------------------------------------------
create table public.monthly_goals (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  month         date not null check (extract(day from month) = 1),
  profit_target numeric(14, 2) check (profit_target >= 0),
  sales_target  integer check (sales_target >= 0 and sales_target <= 100000),
  currency      public.currency_code not null default 'RSD',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint monthly_goals_user_month_unique unique (user_id, month)
);

-- ---------- updated_at triggers --------------------------------------
create trigger profiles_updated_at before update on public.profiles for each row execute function public.set_updated_at();
create trigger user_settings_updated_at before update on public.user_settings for each row execute function public.set_updated_at();
create trigger categories_updated_at before update on public.categories for each row execute function public.set_updated_at();
create trigger platforms_updated_at before update on public.platforms for each row execute function public.set_updated_at();
create trigger products_updated_at before update on public.products for each row execute function public.set_updated_at();
create trigger product_expenses_updated_at before update on public.product_expenses for each row execute function public.set_updated_at();
create trigger monthly_goals_updated_at before update on public.monthly_goals for each row execute function public.set_updated_at();

-- =====================================================================
-- Row Level Security — every table is owner-only.
-- =====================================================================
alter table public.profiles enable row level security;
alter table public.user_settings enable row level security;
alter table public.categories enable row level security;
alter table public.platforms enable row level security;
alter table public.products enable row level security;
alter table public.product_expenses enable row level security;
alter table public.monthly_goals enable row level security;

revoke all on public.profiles, public.user_settings, public.categories, public.platforms,
  public.products, public.product_expenses, public.monthly_goals from anon;

create policy "profiles_owner_select" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "profiles_owner_update" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "settings_owner_select" on public.user_settings for select to authenticated using (user_id = (select auth.uid()));
create policy "settings_owner_insert" on public.user_settings for insert to authenticated with check (user_id = (select auth.uid()));
create policy "settings_owner_update" on public.user_settings for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

do $$
declare
  t text;
begin
  foreach t in array array['categories', 'platforms', 'products', 'product_expenses', 'monthly_goals'] loop
    execute format('create policy %I on public.%I for select to authenticated using (user_id = (select auth.uid()))', t || '_owner_select', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (user_id = (select auth.uid()))', t || '_owner_insert', t);
    execute format('create policy %I on public.%I for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t || '_owner_update', t);
    execute format('create policy %I on public.%I for delete to authenticated using (user_id = (select auth.uid()))', t || '_owner_delete', t);
  end loop;
end;
$$;

-- =====================================================================
-- Single-owner lock: only one auth user may ever exist.
-- This is enforced in the database, in addition to disabling sign-ups
-- in the Supabase dashboard (Authentication → Sign In / Providers).
-- =====================================================================
create or replace function public.enforce_single_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtext('resell_single_owner'));
  if exists (select 1 from auth.users) then
    raise exception 'Registration is closed: this Resell instance already has an owner.'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger enforce_single_owner
  before insert on auth.users
  for each row execute function public.enforce_single_owner();

-- Lets the login page know whether the one-time owner setup is still available.
create or replace function public.registration_open()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not exists (select 1 from auth.users);
$$;
revoke all on function public.registration_open() from public;
grant execute on function public.registration_open() to anon, authenticated;

-- Seed the owner's profile, settings, default categories and platforms.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, display_name)
  values (new.id, new.email, nullif(new.raw_user_meta_data ->> 'display_name', ''));

  insert into public.user_settings (user_id) values (new.id);

  insert into public.categories (user_id, name, color, icon, sort_order) values
    (new.id, 'Smartphones', '#2563eb', 'smartphone', 1),
    (new.id, 'Computers', '#4f46e5', 'laptop', 2),
    (new.id, 'Computer accessories', '#0891b2', 'mouse', 3),
    (new.id, 'Keyboards', '#7c3aed', 'keyboard', 4),
    (new.id, 'Gaming', '#db2777', 'gamepad', 5),
    (new.id, 'Audio equipment', '#ea580c', 'headphones', 6),
    (new.id, 'Cameras', '#0d9488', 'camera', 7),
    (new.id, 'Home appliances', '#65a30d', 'appliance', 8),
    (new.id, 'Furniture', '#a16207', 'sofa', 9),
    (new.id, 'Clothing', '#be123c', 'shirt', 10),
    (new.id, 'Other', '#64748b', 'package', 11);

  insert into public.platforms (user_id, name, sort_order) values
    (new.id, 'KupujemProdajem', 1),
    (new.id, 'Facebook Marketplace', 2),
    (new.id, 'Instagram', 3),
    (new.id, 'Limundo', 4),
    (new.id, 'Direct sale', 5),
    (new.id, 'Other', 6);

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- =====================================================================
-- Storage: private bucket, files live under "<user_id>/<file>".
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', false, 5242880, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy "product_images_owner_select" on storage.objects for select to authenticated
  using (bucket_id = 'product-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "product_images_owner_insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'product-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "product_images_owner_update" on storage.objects for update to authenticated
  using (bucket_id = 'product-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "product_images_owner_delete" on storage.objects for delete to authenticated
  using (bucket_id = 'product-images' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- =====================================================================
-- Transactional helpers. All are SECURITY INVOKER, so Row Level
-- Security applies exactly as for direct table access.
-- =====================================================================

-- Mark a product as sold and (optionally) record final expenses,
-- atomically. p_expenses: [{ "name", "amount", "currency", "eur_rate",
-- "expense_date", "description" }]
create or replace function public.mark_product_sold(
  p_product_id    uuid,
  p_sale_price    numeric,
  p_sale_currency public.currency_code,
  p_sale_eur_rate numeric,
  p_sale_date     date,
  p_platform_id   uuid,
  p_expenses      jsonb default '[]'::jsonb
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;

  update public.products
     set status        = 'sold',
         sale_price    = p_sale_price,
         sale_currency = p_sale_currency,
         sale_eur_rate = p_sale_eur_rate,
         sale_date     = p_sale_date,
         platform_id   = p_platform_id
   where id = p_product_id
     and user_id = v_uid;

  if not found then
    raise exception 'Product not found' using errcode = 'P0002';
  end if;

  insert into public.product_expenses (user_id, product_id, name, amount, currency, eur_rate, expense_date, description)
  select v_uid,
         p_product_id,
         e ->> 'name',
         (e ->> 'amount')::numeric,
         (e ->> 'currency')::public.currency_code,
         (e ->> 'eur_rate')::numeric,
         (e ->> 'expense_date')::date,
         nullif(e ->> 'description', '')
    from jsonb_array_elements(coalesce(p_expenses, '[]'::jsonb)) as e;
end;
$$;

revoke all on function public.mark_product_sold(uuid, numeric, public.currency_code, numeric, date, uuid, jsonb) from public, anon;
grant execute on function public.mark_product_sold(uuid, numeric, public.currency_code, numeric, date, uuid, jsonb) to authenticated;

-- Replace ALL of the owner's data with the content of a validated backup.
-- Runs in a single transaction: either everything is restored or nothing changes.
create or replace function public.restore_backup(p_backup jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_prefix text;
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;
  v_prefix := v_uid::text || '/';

  delete from public.product_expenses where user_id = v_uid;
  delete from public.products where user_id = v_uid;
  delete from public.categories where user_id = v_uid;
  delete from public.platforms where user_id = v_uid;
  delete from public.monthly_goals where user_id = v_uid;

  insert into public.categories (id, user_id, name, color, icon, sort_order, archived_at, created_at, updated_at)
  select (r ->> 'id')::uuid, v_uid, r ->> 'name', r ->> 'color', r ->> 'icon',
         coalesce((r ->> 'sort_order')::integer, 0),
         (r ->> 'archived_at')::timestamptz,
         coalesce((r ->> 'created_at')::timestamptz, now()),
         coalesce((r ->> 'updated_at')::timestamptz, now())
    from jsonb_array_elements(coalesce(p_backup -> 'categories', '[]'::jsonb)) r;

  insert into public.platforms (id, user_id, name, sort_order, archived_at, created_at, updated_at)
  select (r ->> 'id')::uuid, v_uid, r ->> 'name',
         coalesce((r ->> 'sort_order')::integer, 0),
         (r ->> 'archived_at')::timestamptz,
         coalesce((r ->> 'created_at')::timestamptz, now()),
         coalesce((r ->> 'updated_at')::timestamptz, now())
    from jsonb_array_elements(coalesce(p_backup -> 'platforms', '[]'::jsonb)) r;

  insert into public.products (
    id, user_id, name, image_path, category_id, brand, condition, currency, eur_rate,
    retail_price, purchase_price, expected_price, sale_price, sale_currency, sale_eur_rate,
    purchase_date, listing_date, sale_date, purchase_source, platform_id, status, notes,
    archived_at, created_at, updated_at)
  select (r ->> 'id')::uuid, v_uid, r ->> 'name',
         case when (r ->> 'image_path') like v_prefix || '%' then r ->> 'image_path' else null end,
         (r ->> 'category_id')::uuid, r ->> 'brand',
         (r ->> 'condition')::public.product_condition,
         (r ->> 'currency')::public.currency_code,
         (r ->> 'eur_rate')::numeric,
         (r ->> 'retail_price')::numeric,
         (r ->> 'purchase_price')::numeric,
         (r ->> 'expected_price')::numeric,
         (r ->> 'sale_price')::numeric,
         (r ->> 'sale_currency')::public.currency_code,
         (r ->> 'sale_eur_rate')::numeric,
         (r ->> 'purchase_date')::date,
         (r ->> 'listing_date')::date,
         (r ->> 'sale_date')::date,
         r ->> 'purchase_source',
         (r ->> 'platform_id')::uuid,
         (r ->> 'status')::public.product_status,
         r ->> 'notes',
         (r ->> 'archived_at')::timestamptz,
         coalesce((r ->> 'created_at')::timestamptz, now()),
         coalesce((r ->> 'updated_at')::timestamptz, now())
    from jsonb_array_elements(coalesce(p_backup -> 'products', '[]'::jsonb)) r;

  insert into public.product_expenses (id, user_id, product_id, name, amount, currency, eur_rate, expense_date, description, created_at, updated_at)
  select (r ->> 'id')::uuid, v_uid, (r ->> 'product_id')::uuid, r ->> 'name',
         (r ->> 'amount')::numeric,
         (r ->> 'currency')::public.currency_code,
         (r ->> 'eur_rate')::numeric,
         (r ->> 'expense_date')::date,
         r ->> 'description',
         coalesce((r ->> 'created_at')::timestamptz, now()),
         coalesce((r ->> 'updated_at')::timestamptz, now())
    from jsonb_array_elements(coalesce(p_backup -> 'product_expenses', '[]'::jsonb)) r;

  insert into public.monthly_goals (id, user_id, month, profit_target, sales_target, currency, created_at, updated_at)
  select (r ->> 'id')::uuid, v_uid, (r ->> 'month')::date,
         (r ->> 'profit_target')::numeric,
         (r ->> 'sales_target')::integer,
         (r ->> 'currency')::public.currency_code,
         coalesce((r ->> 'created_at')::timestamptz, now()),
         coalesce((r ->> 'updated_at')::timestamptz, now())
    from jsonb_array_elements(coalesce(p_backup -> 'monthly_goals', '[]'::jsonb)) r;

  if p_backup ? 'settings' and jsonb_typeof(p_backup -> 'settings') = 'object' then
    update public.user_settings s
       set base_currency    = coalesce((p_backup #>> '{settings,base_currency}')::public.currency_code, s.base_currency),
           default_currency = coalesce((p_backup #>> '{settings,default_currency}')::public.currency_code, s.default_currency),
           eur_rate         = coalesce((p_backup #>> '{settings,eur_rate}')::numeric, s.eur_rate),
           language         = coalesce((p_backup #>> '{settings,language}')::public.app_language, s.language),
           theme            = coalesce((p_backup #>> '{settings,theme}')::public.app_theme, s.theme)
     where s.user_id = v_uid;
  end if;
end;
$$;

revoke all on function public.restore_backup(jsonb) from public, anon;
grant execute on function public.restore_backup(jsonb) to authenticated;

-- =====================================================================
-- Serbian default categories and platforms.
-- 1) New owners are seeded with Serbian names.
-- 2) Existing rows that still carry the original English default name
--    are renamed (custom or already-renamed rows are left untouched).
-- Renaming is safe: products reference categories/platforms by id.
-- =====================================================================

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, display_name)
  values (new.id, new.email, nullif(new.raw_user_meta_data ->> 'display_name', ''));

  insert into public.user_settings (user_id) values (new.id);

  insert into public.categories (user_id, name, color, icon, sort_order) values
    (new.id, 'Mobilni telefoni', '#2563eb', 'smartphone', 1),
    (new.id, 'Računari', '#4f46e5', 'laptop', 2),
    (new.id, 'Računarska oprema', '#0891b2', 'mouse', 3),
    (new.id, 'Tastature', '#7c3aed', 'keyboard', 4),
    (new.id, 'Gejming', '#db2777', 'gamepad', 5),
    (new.id, 'Audio oprema', '#ea580c', 'headphones', 6),
    (new.id, 'Fotoaparati', '#0d9488', 'camera', 7),
    (new.id, 'Kućni aparati', '#65a30d', 'appliance', 8),
    (new.id, 'Nameštaj', '#a16207', 'sofa', 9),
    (new.id, 'Odeća', '#be123c', 'shirt', 10),
    (new.id, 'Ostalo', '#64748b', 'package', 11);

  insert into public.platforms (user_id, name, sort_order) values
    (new.id, 'KupujemProdajem', 1),
    (new.id, 'Facebook Marketplace', 2),
    (new.id, 'Instagram', 3),
    (new.id, 'Limundo', 4),
    (new.id, 'Direktna prodaja', 5),
    (new.id, 'Ostalo', 6);

  return new;
end;
$$;

with names(en, sr) as (
  values
    ('Smartphones', 'Mobilni telefoni'),
    ('Computers', 'Računari'),
    ('Computer accessories', 'Računarska oprema'),
    ('Keyboards', 'Tastature'),
    ('Gaming', 'Gejming'),
    ('Audio equipment', 'Audio oprema'),
    ('Cameras', 'Fotoaparati'),
    ('Home appliances', 'Kućni aparati'),
    ('Furniture', 'Nameštaj'),
    ('Clothing', 'Odeća'),
    ('Other', 'Ostalo')
)
update public.categories c
   set name = n.sr
  from names n
 where c.name = n.en
   and not exists (
     select 1 from public.categories x
      where x.user_id = c.user_id and lower(btrim(x.name)) = lower(n.sr)
   );

with names(en, sr) as (
  values
    ('Direct sale', 'Direktna prodaja'),
    ('Other', 'Ostalo')
)
update public.platforms p
   set name = n.sr
  from names n
 where p.name = n.en
   and not exists (
     select 1 from public.platforms x
      where x.user_id = p.user_id and lower(btrim(x.name)) = lower(n.sr)
   );

