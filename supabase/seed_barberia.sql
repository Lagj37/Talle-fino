-- =====================================================================
-- BARBERÍA DE PRUEBA (opcional). Ejecutar DESPUÉS de schema.sql.
-- Crea: barberia@prueba.test  (contraseña: Prueba-2026-ok)
-- Se borra junto con las demás al ejecutar borrar_pruebas.sql
-- (también borra las otras cuentas de prueba).
-- =====================================================================

do $$
begin
  delete from auth.users where email = 'barberia@prueba.test';

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, email_change, email_change_token_new, email_change_token_current,
    recovery_token, phone_change, phone_change_token, reauthentication_token)
  values (
    '00000000-0000-0000-0000-000000000000', '55555555-5555-5555-5555-555555555555',
    'authenticated', 'authenticated', 'barberia@prueba.test',
    extensions.crypt('Prueba-2026-ok', extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('full_name', 'Barbería de Prueba', 'role', 'independiente', 'terms', 'true'),
    now(), now(), '', '', '', '', '', '', '', '');

  insert into auth.identities (
    id, user_id, identity_data, provider, provider_id,
    last_sign_in_at, created_at, updated_at)
  values (
    gen_random_uuid(), '55555555-5555-5555-5555-555555555555',
    jsonb_build_object('sub', '55555555-5555-5555-5555-555555555555',
                       'email', 'barberia@prueba.test', 'email_verified', true),
    'email', '55555555-5555-5555-5555-555555555555', now(), now(), now());

  insert into public.stores
    (id, owner_id, kind, name, description, category, phone, address, city, lat, lng,
     shipping_info, pickup_info, status, mp_connected)
  values
    ('cccccccc-cccc-cccc-cccc-cccccccccccc', '55555555-5555-5555-5555-555555555555',
     'independiente', 'Barbería Prueba',
     'Barbería de ejemplo: cortes clásicos, barba y cuidado personal.', 'Barbería',
     '3876000000', 'Calle de Prueba 789', 'Salta', -24.7850, -65.4150,
     'No hacemos envíos: los servicios son en el local.',
     'Atendemos de martes a sábado de 10 a 20 hs.', 'approved', false);

  insert into public.products (store_id, name, description, price, stock, category) values
    ('cccccccc-cccc-cccc-cccc-cccccccccccc', 'Corte clásico', 'Corte con tijera o máquina.', 7000, 20, 'Barbería'),
    ('cccccccc-cccc-cccc-cccc-cccccccccccc', 'Perfilado de barba', 'Barba con toalla caliente.', 5000, 20, 'Barbería'),
    ('cccccccc-cccc-cccc-cccc-cccccccccccc', 'Corte + barba', 'El combo completo.', 11000, 15, 'Barbería'),
    ('cccccccc-cccc-cccc-cccc-cccccccccccc', 'Cera para peinar', 'Fijación fuerte, acabado mate.', 8500, 12, 'Cuidado personal');
end $$;
