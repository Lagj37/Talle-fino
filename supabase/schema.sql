-- =====================================================================
-- TALLE FINO · Esquema de base de datos para Supabase
-- Pegalo ENTERO en: Supabase > SQL Editor > New query > Run
-- Se puede ejecutar una sola vez. Si lo ejecutás de nuevo dará errores
-- de "ya existe": es normal, no rompe nada.
-- =====================================================================

-- Permite crear las funciones antes que las tablas que mencionan
set check_function_bodies = off;

-- ---------- 1. PERFILES (uno por usuario registrado) ----------------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  role text not null default 'comprador'
    check (role in ('comprador','empresa','independiente','admin')),
  terms_accepted_at timestamptz,
  created_at timestamptz not null default now()
);

-- Cuando alguien se registra se crea su perfil. El rol "admin" NUNCA se
-- puede elegir desde la web: solo lo asignás vos por SQL.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare r text;
begin
  r := coalesce(new.raw_user_meta_data->>'role', 'comprador');
  if r not in ('comprador','empresa','independiente') then r := 'comprador'; end if;
  insert into public.profiles (id, email, full_name, role, terms_accepted_at)
  values (
    new.id, new.email,
    left(coalesce(new.raw_user_meta_data->>'full_name',''), 100),
    r,
    case when (new.raw_user_meta_data->>'terms') = 'true' then now() end
  );
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- 2. FUNCIONES AUXILIARES --------------------------------
create or replace function public.is_admin()
returns boolean language sql security definer stable set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
$$;

create or replace function public.owns_store(p_store uuid)
returns boolean language sql security definer stable set search_path = public as $$
  select exists (select 1 from public.stores where id = p_store and owner_id = auth.uid())
$$;

create or replace function public.owns_approved_store(p_store uuid)
returns boolean language sql security definer stable set search_path = public as $$
  select exists (select 1 from public.stores
                 where id = p_store and owner_id = auth.uid() and status = 'approved')
$$;

-- ---------- 3. TIENDAS ---------------------------------------------
create table public.stores (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('empresa','independiente')),
  name text not null check (char_length(name) between 2 and 80),
  description text check (char_length(description) <= 1000),
  category text,
  phone text check (char_length(phone) <= 30),
  address text not null check (char_length(address) <= 200),
  city text not null check (char_length(city) <= 80),
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  instagram text check (char_length(instagram) <= 40),
  web text check (char_length(web) <= 200),
  shipping_info text check (char_length(shipping_info) <= 500),
  pickup_info text check (char_length(pickup_info) <= 500),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  reject_reason text,
  mp_connected boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.stores (status);

-- Datos sensibles de verificación: NUNCA son públicos
create table public.store_private (
  store_id uuid primary key references public.stores(id) on delete cascade,
  legal_name text not null check (char_length(legal_name) between 2 and 150),
  tax_id text not null unique check (tax_id ~ '^[0-9]{11}$'),
  doc_paths jsonb not null default '{}'::jsonb,
  declared_at timestamptz not null default now()
);

-- Si una tienda aprobada cambia nombre o ubicación, vuelve a revisión
create or replace function public.stores_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin() and (
       new.name    is distinct from old.name
    or new.address is distinct from old.address
    or new.city    is distinct from old.city
    or new.lat     is distinct from old.lat
    or new.lng     is distinct from old.lng) then
    new.status := 'pending';
  end if;
  return new;
end $$;
create trigger stores_guard_trg before update on public.stores
  for each row execute function public.stores_guard();

-- ---------- 4. PRODUCTOS -------------------------------------------
create table public.products (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 120),
  description text check (char_length(description) <= 1000),
  price numeric(12,2) not null check (price > 0 and price <= 99999999),
  stock integer not null default 0 check (stock >= 0 and stock <= 100000),
  category text,
  image_path text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index on public.products (store_id);

-- ---------- 5. PEDIDOS ---------------------------------------------
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  buyer_id uuid references public.profiles(id) on delete set null,
  buyer_name text,
  buyer_email text,
  store_id uuid not null references public.stores(id) on delete cascade,
  total numeric(12,2) not null,
  fee numeric(12,2) not null,
  status text not null default 'pendiente'
    check (status in ('pendiente','pagado','entregado','cancelado')),
  delivery_method text not null check (delivery_method in ('envio','retiro')),
  delivery_note text check (char_length(delivery_note) <= 500),
  mp_preference_id text,
  mp_payment_id text,
  created_at timestamptz not null default now()
);
create index on public.orders (store_id);
create index on public.orders (buyer_id);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  name text not null,
  qty integer not null check (qty > 0),
  unit_price numeric(12,2) not null
);
create index on public.order_items (order_id);

-- ---------- 6. REPORTES --------------------------------------------
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid default auth.uid() references public.profiles(id) on delete set null,
  store_id uuid references public.stores(id) on delete set null,
  subject text not null check (subject in
    ('Estafa','Producto no recibido','Tienda falsa','Error de la web','Otro')),
  message text not null check (char_length(message) between 10 and 2000),
  status text not null default 'abierto' check (status in ('abierto','resuelto')),
  created_at timestamptz not null default now()
);

create or replace function public.limit_reports()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.reports
      where reporter_id = new.reporter_id and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'Enviaste demasiados reportes. Probá de nuevo más tarde.';
  end if;
  return new;
end $$;
create trigger limit_reports_trg before insert on public.reports
  for each row execute function public.limit_reports();

-- ---------- 7. MERCADO PAGO (solo accesible desde el servidor) -----
create table public.seller_mp (
  store_id uuid primary key references public.stores(id) on delete cascade,
  access_token text not null,
  refresh_token text,
  mp_user_id text,
  updated_at timestamptz not null default now()
);
create table public.mp_oauth_states (
  state uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- ---------- 8. PERMISOS Y REGLAS (RLS) -----------------------------
alter table public.profiles        enable row level security;
alter table public.stores          enable row level security;
alter table public.store_private   enable row level security;
alter table public.products        enable row level security;
alter table public.orders          enable row level security;
alter table public.order_items     enable row level security;
alter table public.reports         enable row level security;
alter table public.seller_mp       enable row level security;
alter table public.mp_oauth_states enable row level security;

-- Se quita todo permiso por defecto y se otorga solo lo necesario
revoke all on public.profiles, public.stores, public.store_private, public.products,
  public.orders, public.order_items, public.reports, public.seller_mp,
  public.mp_oauth_states from anon, authenticated;

-- profiles: cada uno ve el suyo; el admin ve todos. Nadie edita su rol.
grant select on public.profiles to authenticated;
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());

-- stores
grant select on public.stores to authenticated;
grant insert (owner_id, kind, name, description, category, phone, address, city,
              lat, lng, instagram, web, shipping_info, pickup_info)
  on public.stores to authenticated;
grant update (name, description, category, phone, address, city, lat, lng,
              instagram, web, shipping_info, pickup_info)
  on public.stores to authenticated;
create policy stores_select on public.stores for select to authenticated
  using (status = 'approved' or owner_id = auth.uid() or public.is_admin());
create policy stores_insert on public.stores for insert to authenticated
  with check (owner_id = auth.uid()
    and kind = (select role from public.profiles where id = auth.uid()));
create policy stores_update on public.stores for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- store_private
grant select on public.store_private to authenticated;
grant insert (store_id, legal_name, tax_id, doc_paths) on public.store_private to authenticated;
create policy sp_select on public.store_private for select to authenticated
  using (public.owns_store(store_id) or public.is_admin());
create policy sp_insert on public.store_private for insert to authenticated
  with check (public.owns_store(store_id));

-- products
grant select, insert, update, delete on public.products to authenticated;
create policy prod_select on public.products for select to authenticated
  using (
    (active and exists (select 1 from public.stores s where s.id = store_id and s.status = 'approved'))
    or public.owns_store(store_id) or public.is_admin());
create policy prod_insert on public.products for insert to authenticated
  with check (public.owns_approved_store(store_id));
create policy prod_update on public.products for update to authenticated
  using (public.owns_approved_store(store_id)) with check (public.owns_approved_store(store_id));
create policy prod_delete on public.products for delete to authenticated
  using (public.owns_store(store_id) or public.is_admin());

-- orders y order_items: solo lectura. Se crean desde el servidor (Edge Function).
grant select on public.orders, public.order_items to authenticated;
create policy orders_select on public.orders for select to authenticated
  using (buyer_id = auth.uid() or public.owns_store(store_id) or public.is_admin());
create policy items_select on public.order_items for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id));

-- reports
grant select on public.reports to authenticated;
grant insert (store_id, subject, message) on public.reports to authenticated;
grant update (status) on public.reports to authenticated;
create policy rep_select on public.reports for select to authenticated
  using (reporter_id = auth.uid() or public.is_admin());
create policy rep_insert on public.reports for insert to authenticated
  with check (reporter_id = auth.uid());
create policy rep_update on public.reports for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- seller_mp y mp_oauth_states: sin políticas = nadie desde la web, solo el servidor

-- ---------- 9. FUNCIONES (RPC) -------------------------------------
create or replace function public.admin_set_store_status(
  p_store uuid, p_status text, p_reason text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'No autorizado'; end if;
  if p_status not in ('approved','rejected','pending') then raise exception 'Estado inválido'; end if;
  update public.stores
     set status = p_status,
         reject_reason = case when p_status = 'rejected' then left(p_reason, 500) else null end
   where id = p_store;
end $$;

create or replace function public.mark_delivered(p_order uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.orders set status = 'entregado'
   where id = p_order and status = 'pagado' and public.owns_store(store_id);
end $$;

create or replace function public.start_mp_connect()
returns uuid language plpgsql security definer set search_path = public as $$
declare sid uuid; st uuid;
begin
  select id into sid from public.stores where owner_id = auth.uid() and status = 'approved';
  if sid is null then raise exception 'Tu tienda tiene que estar aprobada primero'; end if;
  delete from public.mp_oauth_states where created_at < now() - interval '1 hour';
  insert into public.mp_oauth_states (store_id) values (sid) returning state into st;
  return st;
end $$;

-- Solo el servidor confirma un pago (descuenta stock y marca pagado)
create or replace function public.fulfill_order(p_order uuid, p_payment text)
returns void language plpgsql security definer set search_path = public as $$
declare it record;
begin
  update public.orders set status = 'pagado', mp_payment_id = p_payment
   where id = p_order and status = 'pendiente';
  if not found then return; end if;
  for it in select product_id, qty from public.order_items where order_id = p_order loop
    update public.products set stock = greatest(stock - it.qty, 0) where id = it.product_id;
  end loop;
end $$;

revoke execute on function public.admin_set_store_status(uuid,text,text) from public, anon;
revoke execute on function public.mark_delivered(uuid)                   from public, anon;
revoke execute on function public.start_mp_connect()                     from public, anon;
revoke execute on function public.fulfill_order(uuid,text)               from public, anon, authenticated;
grant  execute on function public.admin_set_store_status(uuid,text,text) to authenticated;
grant  execute on function public.mark_delivered(uuid)                   to authenticated;
grant  execute on function public.start_mp_connect()                     to authenticated;
grant  execute on function public.fulfill_order(uuid,text)               to service_role;

-- ---------- 10. ARCHIVOS (Storage) ---------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('product-images', 'product-images', true,  2097152,
     array['image/jpeg','image/png','image/webp']),
  ('store-docs',     'store-docs',     false, 5242880,
     array['image/jpeg','image/png','application/pdf'])
on conflict (id) do nothing;

-- Fotos de productos: solo vendedores con tienda aprobada, en su propia carpeta
create policy pi_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'product-images'
    and (storage.foldername(name))[1] = auth.uid()::text
    and exists (select 1 from public.stores where owner_id = auth.uid() and status = 'approved'));
create policy pi_delete on storage.objects for delete to authenticated
  using (bucket_id = 'product-images' and (storage.foldername(name))[1] = auth.uid()::text);

-- Documentos de verificación: privados. Los sube el dueño; los ve el dueño y el admin.
create policy sd_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'store-docs' and (storage.foldername(name))[1] = auth.uid()::text);
create policy sd_select on storage.objects for select to authenticated
  using (bucket_id = 'store-docs'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

-- =====================================================================
-- LISTO. Para convertirte en ADMIN: registrate en la web con tu email
-- real y después ejecutá esto (cambiando el email):
--
--   update public.profiles set role = 'admin' where email = 'TU_EMAIL@ejemplo.com';
--
-- =====================================================================
