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
