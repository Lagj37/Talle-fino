-- =====================================================================
-- TALLE FINO · MIGRACIÓN VERSIÓN 3
-- Agrega: horarios, WhatsApp, talles, turnos de barbería, ranking,
-- tiendas destacadas (publicidad) y ajustes del sitio (Instagram).
--
-- Ejecutar UNA vez en: Supabase > SQL Editor > New query > Run.
-- No borra nada de lo que ya tenés. Se puede volver a ejecutar sin romper.
-- =====================================================================
set check_function_bodies = off;

-- ---------- 1. Tiendas: WhatsApp, horario y destacada ---------------
alter table public.stores add column if not exists whatsapp text check (char_length(whatsapp) <= 20);
alter table public.stores add column if not exists hours jsonb check (hours is null or jsonb_typeof(hours) = 'object');
alter table public.stores add column if not exists featured_until timestamptz;
grant insert (whatsapp, hours) on public.stores to authenticated;
grant update (whatsapp, hours) on public.stores to authenticated;

-- ---------- 2. Productos: talles y duración de servicios -----------
alter table public.products add column if not exists size_type text not null default 'ninguno'
  check (size_type in ('ninguno', 'ropa', 'calzado', 'anillo'));
alter table public.products add column if not exists size_stock jsonb not null default '{}'::jsonb;
alter table public.products add column if not exists duration_min integer check (duration_min between 10 and 480);
alter table public.order_items add column if not exists size text;

-- ---------- 3. Ajustes del sitio (Instagram, tarifas) --------------
create table if not exists public.site_settings (
  key text primary key check (key in ('instagram_url', 'promo_min', 'promo_pct_sales', 'promo_pct_stock')),
  value text not null default '' check (char_length(value) <= 300),
  updated_at timestamptz not null default now()
);
alter table public.site_settings enable row level security;
revoke all on public.site_settings from anon, authenticated;
grant select on public.site_settings to anon, authenticated;
grant insert, update on public.site_settings to authenticated;
drop policy if exists ss_select on public.site_settings;
drop policy if exists ss_insert on public.site_settings;
drop policy if exists ss_update on public.site_settings;
create policy ss_select on public.site_settings for select to anon, authenticated using (true);
create policy ss_insert on public.site_settings for insert to authenticated with check (public.is_admin());
create policy ss_update on public.site_settings for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
insert into public.site_settings (key, value) values
  ('instagram_url', ''), ('promo_min', '3000'), ('promo_pct_sales', '3'), ('promo_pct_stock', '0.5')
on conflict (key) do nothing;

-- ---------- 4. Visitas a tiendas (para el ranking) ------------------
create table if not exists public.store_views (
  store_id uuid not null references public.stores(id) on delete cascade,
  viewer uuid not null,
  day date not null default current_date,
  primary key (store_id, viewer, day)
);
alter table public.store_views enable row level security;
revoke all on public.store_views from anon, authenticated;

create or replace function public.track_store_view(p_store uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return; end if;
  insert into public.store_views (store_id, viewer)
  select s.id, auth.uid() from public.stores s
   where s.id = p_store and s.status = 'approved' and s.owner_id <> auth.uid()
  on conflict do nothing;
end $$;

-- ---------- 5. Rankings (solo datos agregados, nada personal) ------
create or replace function public.rank_views(p_days int default 30)
returns table (store_id uuid, name text, category text, city text, n bigint)
language sql security definer stable set search_path = public as $$
  select s.id, s.name, s.category, s.city, count(*)::bigint
    from public.store_views v join public.stores s on s.id = v.store_id
   where s.status = 'approved' and v.day > current_date - greatest(least(p_days, 365), 1)
   group by s.id order by count(*) desc, s.name limit 10
$$;

create or replace function public.rank_orders()
returns table (store_id uuid, name text, category text, city text, n bigint)
language sql security definer stable set search_path = public as $$
  select s.id, s.name, s.category, s.city, count(*)::bigint
    from public.orders o join public.stores s on s.id = o.store_id
   where s.status = 'approved' and o.status <> 'cancelado'
   group by s.id order by count(*) desc, s.name limit 10
$$;

create or replace function public.rank_sales()
returns table (store_id uuid, name text, category text, city text, n bigint)
language sql security definer stable set search_path = public as $$
  select s.id, s.name, s.category, s.city, sum(oi.qty)::bigint
    from public.order_items oi
    join public.orders o on o.id = oi.order_id
    join public.stores s on s.id = o.store_id
   where s.status = 'approved' and o.status in ('pagado', 'entregado')
   group by s.id order by sum(oi.qty) desc, s.name limit 10
$$;

create or replace function public.rank_products()
returns table (product_id uuid, product_name text, store_id uuid, store_name text, n bigint)
language sql security definer stable set search_path = public as $$
  select p.id, p.name, s.id, s.name, sum(oi.qty)::bigint
    from public.order_items oi
    join public.orders o on o.id = oi.order_id
    join public.products p on p.id = oi.product_id
    join public.stores s on s.id = p.store_id
   where s.status = 'approved' and o.status in ('pagado', 'entregado')
   group by p.id, s.id order by sum(oi.qty) desc, p.name limit 10
$$;

-- ---------- 6. Turnos de barbería -----------------------------------
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  service_name text not null,
  buyer_id uuid references public.profiles(id) on delete set null,
  buyer_name text,
  buyer_phone text check (char_length(buyer_phone) <= 30),
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at),
  status text not null default 'confirmado' check (status in ('confirmado', 'cancelado')),
  created_at timestamptz not null default now()
);
create index if not exists bookings_store_idx on public.bookings (store_id, starts_at);
alter table public.bookings enable row level security;
revoke all on public.bookings from anon, authenticated;
grant select on public.bookings to authenticated;
drop policy if exists bookings_select on public.bookings;
create policy bookings_select on public.bookings for select to authenticated
  using (buyer_id = auth.uid() or public.owns_store(store_id) or public.is_admin());

-- Horarios ocupados de un día (sin datos personales)
create or replace function public.busy_slots(p_store uuid, p_day date)
returns table (starts_at timestamptz, ends_at timestamptz)
language sql security definer stable set search_path = public as $$
  select b.starts_at, b.ends_at from public.bookings b
   where b.store_id = p_store and b.status = 'confirmado'
     and b.starts_at >= (p_day::timestamp at time zone 'America/Argentina/Buenos_Aires')
     and b.starts_at <  ((p_day + 1)::timestamp at time zone 'America/Argentina/Buenos_Aires')
$$;

create or replace function public.book_slot(p_product uuid, p_start timestamptz, p_phone text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  pr record; st record; me record; r jsonb; bid uuid;
  e timestamptz; l timestamp; dw text; mins int; ok boolean := false;
begin
  if auth.uid() is null then raise exception 'Tenés que iniciar sesión'; end if;
  select * into pr from public.products where id = p_product and active;
  if not found or pr.duration_min is null then raise exception 'Ese servicio no está disponible'; end if;
  select * into st from public.stores where id = pr.store_id and status = 'approved' and category = 'Barbería';
  if not found then raise exception 'La barbería no está disponible'; end if;
  if st.owner_id = auth.uid() then raise exception 'No podés sacar turno en tu propia barbería'; end if;
  if p_start < now() + interval '15 minutes' then raise exception 'Ese horario ya pasó'; end if;
  if p_start > now() + interval '30 days' then raise exception 'Solo se puede reservar con hasta 30 días de anticipación'; end if;
  if st.hours is null then raise exception 'La barbería todavía no cargó su horario'; end if;

  e := p_start + make_interval(mins => pr.duration_min);
  l := p_start at time zone 'America/Argentina/Buenos_Aires';
  dw := extract(dow from l)::int::text;
  mins := extract(hour from l)::int * 60 + extract(minute from l)::int;
  for r in select jsonb_array_elements(coalesce(st.hours -> dw, '[]'::jsonb)) loop
    if mins >= split_part(r ->> 0, ':', 1)::int * 60 + split_part(r ->> 0, ':', 2)::int
       and mins + pr.duration_min <= split_part(r ->> 1, ':', 1)::int * 60 + split_part(r ->> 1, ':', 2)::int then
      ok := true;
    end if;
  end loop;
  if not ok then raise exception 'La barbería no atiende en ese horario'; end if;

  perform pg_advisory_xact_lock(hashtext(st.id::text));
  if exists (select 1 from public.bookings
              where store_id = st.id and status = 'confirmado'
                and tstzrange(starts_at, ends_at) && tstzrange(p_start, e)) then
    raise exception 'Ese horario ya fue tomado. Elegí otro.';
  end if;
  if (select count(*) from public.bookings
       where buyer_id = auth.uid() and status = 'confirmado' and ends_at > now()) >= 3 then
    raise exception 'Ya tenés 3 turnos próximos. Cancelá uno para sacar otro.';
  end if;

  select full_name into me from public.profiles where id = auth.uid();
  insert into public.bookings (store_id, product_id, service_name, buyer_id, buyer_name, buyer_phone, starts_at, ends_at)
  values (st.id, pr.id, pr.name, auth.uid(), me.full_name, left(p_phone, 30), p_start, e)
  returning id into bid;
  return bid;
end $$;

create or replace function public.cancel_booking(p_id uuid)
returns void language sql security definer set search_path = public as $$
  update public.bookings set status = 'cancelado'
   where id = p_id and status = 'confirmado' and ends_at > now()
     and (buyer_id = auth.uid() or public.owns_store(store_id))
$$;

-- ---------- 7. Publicidad: tiendas destacadas ------------------------
create table if not exists public.promotions (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  days integer not null check (days in (7, 15, 30)),
  amount numeric(12,2) not null,
  status text not null default 'pendiente' check (status in ('pendiente', 'activa', 'cancelada')),
  starts_at timestamptz,
  ends_at timestamptz,
  mp_payment_id text,
  created_at timestamptz not null default now()
);
alter table public.promotions enable row level security;
revoke all on public.promotions from anon, authenticated;
grant select on public.promotions to authenticated;
drop policy if exists promo_select on public.promotions;
create policy promo_select on public.promotions for select to authenticated
  using (public.owns_store(store_id) or public.is_admin());

-- Precio: mayor entre el mínimo y (% de ventas 30 días + % del valor del stock)
create or replace function public._promo_amount(p_store uuid, p_days int)
returns numeric language plpgsql security definer stable set search_path = public as $$
declare sales numeric; stockv numeric; mn numeric; ps numeric; pv numeric; base30 numeric;
begin
  select coalesce(sum(total), 0) into sales from public.orders
   where store_id = p_store and status in ('pagado', 'entregado') and created_at > now() - interval '30 days';
  select coalesce(sum(price * case when size_type <> 'ninguno'
           then (select coalesce(sum(value::int), 0) from jsonb_each_text(size_stock))
           else stock end), 0)
    into stockv from public.products where store_id = p_store and active;
  select nullif(value, '')::numeric into mn from public.site_settings where key = 'promo_min';
  select nullif(value, '')::numeric into ps from public.site_settings where key = 'promo_pct_sales';
  select nullif(value, '')::numeric into pv from public.site_settings where key = 'promo_pct_stock';
  mn := coalesce(mn, 3000); ps := coalesce(ps, 3); pv := coalesce(pv, 0.5);
  base30 := least(greatest(mn, sales * ps / 100 + stockv * pv / 100), 1000000);
  return ceil(base30 * p_days / 30.0 / 10) * 10;
end $$;

create or replace function public.promo_quote(p_store uuid, p_days int)
returns numeric language plpgsql security definer stable set search_path = public as $$
begin
  if not (public.owns_store(p_store) or public.is_admin()) then raise exception 'No autorizado'; end if;
  if p_days not in (7, 15, 30) then raise exception 'Duración inválida'; end if;
  return public._promo_amount(p_store, p_days);
end $$;

create or replace function public.fulfill_promo(p_promo uuid, p_payment text)
returns void language plpgsql security definer set search_path = public as $$
declare pr record;
begin
  update public.promotions
     set status = 'activa', mp_payment_id = p_payment, starts_at = now(), ends_at = now() + make_interval(days => days)
   where id = p_promo and status = 'pendiente'
  returning * into pr;
  if not found then return; end if;
  update public.stores
     set featured_until = greatest(coalesce(featured_until, now()), now()) + make_interval(days => pr.days)
   where id = pr.store_id;
end $$;

create or replace function public.admin_set_promotion(p_store uuid, p_days int)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'No autorizado'; end if;
  if p_days not in (7, 15, 30) then raise exception 'Duración inválida'; end if;
  insert into public.promotions (store_id, days, amount, status, starts_at, ends_at)
  values (p_store, p_days, 0, 'activa', now(), now() + make_interval(days => p_days));
  update public.stores
     set featured_until = greatest(coalesce(featured_until, now()), now()) + make_interval(days => p_days)
   where id = p_store;
end $$;

-- ---------- 8. Compras con talle: descuenta stock del talle ---------
create or replace function public.fulfill_order(p_order uuid, p_payment text)
returns void language plpgsql security definer set search_path = public as $$
declare it record;
begin
  update public.orders set status = 'pagado', mp_payment_id = p_payment
   where id = p_order and status = 'pendiente';
  if not found then return; end if;
  for it in select product_id, qty, size from public.order_items where order_id = p_order loop
    if it.size is null then
      update public.products set stock = greatest(stock - it.qty, 0) where id = it.product_id;
    else
      update public.products
         set size_stock = jsonb_set(size_stock, array[it.size],
               to_jsonb(greatest(coalesce((size_stock ->> it.size)::int, 0) - it.qty, 0))),
             stock = greatest(stock - it.qty, 0)
       where id = it.product_id;
    end if;
  end loop;
end $$;

-- ---------- 9. Permisos de las funciones -----------------------------
revoke execute on function public.track_store_view(uuid)               from public, anon;
revoke execute on function public.rank_views(int)                      from public, anon;
revoke execute on function public.rank_orders()                        from public, anon;
revoke execute on function public.rank_sales()                         from public, anon;
revoke execute on function public.rank_products()                      from public, anon;
revoke execute on function public.busy_slots(uuid, date)               from public, anon;
revoke execute on function public.book_slot(uuid, timestamptz, text)   from public, anon;
revoke execute on function public.cancel_booking(uuid)                 from public, anon;
revoke execute on function public.promo_quote(uuid, int)               from public, anon;
revoke execute on function public.admin_set_promotion(uuid, int)       from public, anon;
revoke execute on function public._promo_amount(uuid, int)             from public, anon, authenticated;
revoke execute on function public.fulfill_promo(uuid, text)            from public, anon, authenticated;
revoke execute on function public.fulfill_order(uuid, text)            from public, anon, authenticated;

grant execute on function public.track_store_view(uuid)                to authenticated;
grant execute on function public.rank_views(int)                       to authenticated;
grant execute on function public.rank_orders()                         to authenticated;
grant execute on function public.rank_sales()                          to authenticated;
grant execute on function public.rank_products()                       to authenticated;
grant execute on function public.busy_slots(uuid, date)                to authenticated;
grant execute on function public.book_slot(uuid, timestamptz, text)    to authenticated;
grant execute on function public.cancel_booking(uuid)                  to authenticated;
grant execute on function public.promo_quote(uuid, int)                to authenticated;
grant execute on function public.admin_set_promotion(uuid, int)        to authenticated;
grant execute on function public._promo_amount(uuid, int)              to service_role;
grant execute on function public.fulfill_promo(uuid, text)             to service_role;
grant execute on function public.fulfill_order(uuid, text)             to service_role;

-- ---------- 10. Datos de ejemplo para las tiendas de prueba ----------
-- Horario de lunes a sábado a las tiendas que no tengan uno cargado
update public.stores set hours =
  '{"0":[],"1":[["09:00","13:00"],["16:00","20:00"]],"2":[["09:00","13:00"],["16:00","20:00"]],"3":[["09:00","13:00"],["16:00","20:00"]],"4":[["09:00","13:00"],["16:00","20:00"]],"5":[["09:00","13:00"],["16:00","20:00"]],"6":[["09:00","13:00"]]}'::jsonb
 where hours is null;

-- Campera de ejemplo con talles de ropa (solo si existe la tienda de prueba)
update public.products
   set size_type = 'ropa', size_stock = '{"M":2,"L":2,"XL":1}'::jsonb, stock = 5
 where name = 'Campera de cuero sintético'
   and store_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';

-- Servicios de la barbería de prueba (solo si la cargaste con seed_barberia.sql)
update public.products
   set duration_min = case name when 'Corte clásico' then 30 when 'Perfilado de barba' then 30 when 'Corte + barba' then 60 end
 where store_id = 'cccccccc-cccc-cccc-cccc-cccccccccccc'
   and name in ('Corte clásico', 'Perfilado de barba', 'Corte + barba');
