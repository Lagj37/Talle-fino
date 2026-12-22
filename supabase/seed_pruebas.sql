-- =====================================================================
-- CUENTAS DE PRUEBA (una por rol). Ejecutar DESPUÉS de schema.sql.
-- Contraseña de todas: Prueba-2026-ok
--
--   comprador@prueba.test        -> Comprador
--   empresa@prueba.test          -> Empresa (tienda ya aprobada)
--   independiente@prueba.test    -> Emprendedor independiente (tienda aprobada)
--   admin@prueba.test            -> Administrador
--
-- Para borrarlo todo después: ejecutá borrar_pruebas.sql
-- =====================================================================

do $$
declare
  u record;
begin
  -- Si ya habías corrido este script antes, borra las cuentas viejas y las crea de nuevo
  delete from auth.users where email like '%@prueba.test';

  for u in
    select * from (values
      ('11111111-1111-1111-1111-111111111111'::uuid, 'comprador@prueba.test',     'comprador',     'Comprador de Prueba'),
      ('22222222-2222-2222-2222-222222222222'::uuid, 'empresa@prueba.test',       'empresa',       'Empresa de Prueba'),
      ('33333333-3333-3333-3333-333333333333'::uuid, 'independiente@prueba.test', 'independiente', 'Emprendedor de Prueba'),
      ('44444444-4444-4444-4444-444444444444'::uuid, 'admin@prueba.test',         'comprador',     'Admin de Prueba')
    ) as t(id, email, rol, nombre)
  loop
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, email_change, email_change_token_new, email_change_token_current,
      recovery_token, phone_change, phone_change_token, reauthentication_token)
    values (
      '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated',
      u.email, extensions.crypt('Prueba-2026-ok', extensions.gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object('full_name', u.nombre, 'role', u.rol, 'terms', 'true'),
      now(), now(), '', '', '', '', '', '', '', '');

    insert into auth.identities (
      id, user_id, identity_data, provider, provider_id,
      last_sign_in_at, created_at, updated_at)
    values (
      gen_random_uuid(), u.id,
      jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
      'email', u.id::text, now(), now(), now());
  end loop;

  update public.profiles set role = 'admin'
   where id = '44444444-4444-4444-4444-444444444444';

  -- Tiendas de ejemplo ya aprobadas (coordenadas de ejemplo en el centro de Salta)
  insert into public.stores
    (id, owner_id, kind, name, description, category, phone, address, city, lat, lng,
     shipping_info, pickup_info, status, mp_connected)
  values
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '22222222-2222-2222-2222-222222222222',
     'empresa', 'Casa Prueba Hombre',
     'Tienda de ejemplo: camperas, remeras, gorras y accesorios.', 'Ropa',
     '3874000000', 'Calle de Prueba 123', 'Salta', -24.7893, -65.4107,
     'Envíos a todo Salta capital con costo a coordinar con el local.',
     'Retiro por el local de lunes a sábado de 10 a 20 hs.', 'approved', false),
    ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '33333333-3333-3333-3333-333333333333',
     'independiente', 'Cartas y Mangas Prueba',
     'Emprendimiento de ejemplo: cartas coleccionables y mangas.', 'Cartas y TCG',
     '3875000000', 'Avenida de Prueba 456', 'Salta', -24.7821, -65.4232,
     'Envío por correo a todo el país a cargo del comprador.',
     'Retiro en punto de encuentro a coordinar.', 'approved', false);

  insert into public.products (store_id, name, description, price, stock, category) values
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Campera de cuero sintético', 'Talles M a XL.', 85000, 5, 'Ropa'),
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Gorra negra lisa', 'Ajustable.', 12000, 20, 'Accesorios'),
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Cinturón de cuero', 'Hebilla metálica.', 18500, 10, 'Accesorios'),
    ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Sobre de cartas (pack x10)', 'Edición de ejemplo.', 9000, 40, 'Cartas y TCG'),
    ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Manga tomo 1', 'Edición en español.', 14000, 8, 'Mangas y cómics');
end $$;
