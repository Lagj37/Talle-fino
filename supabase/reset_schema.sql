-- =====================================================================
-- REINICIAR EL ESQUEMA (solo si schema.sql falló a medias y te dice
-- "already exists"). Borra las tablas de Talle Fino y sus funciones.
-- Ejecutalo UNA vez, y después ejecutá schema.sql de nuevo.
-- Si ya tenés datos reales cargados, NO lo uses: se borrarían.
-- =====================================================================
drop trigger if exists on_auth_user_created on auth.users;

drop policy if exists pi_insert on storage.objects;
drop policy if exists pi_delete on storage.objects;
drop policy if exists sd_insert on storage.objects;
drop policy if exists sd_select on storage.objects;

drop table if exists public.mp_oauth_states, public.seller_mp, public.reports,
  public.order_items, public.orders, public.products, public.store_private,
  public.stores, public.profiles cascade;

drop function if exists public.handle_new_user() cascade;
drop function if exists public.is_admin() cascade;
drop function if exists public.owns_store(uuid) cascade;
drop function if exists public.owns_approved_store(uuid) cascade;
drop function if exists public.stores_guard() cascade;
drop function if exists public.limit_reports() cascade;
drop function if exists public.admin_set_store_status(uuid, text, text) cascade;
drop function if exists public.mark_delivered(uuid) cascade;
drop function if exists public.start_mp_connect() cascade;
drop function if exists public.fulfill_order(uuid, text) cascade;
