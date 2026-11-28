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
