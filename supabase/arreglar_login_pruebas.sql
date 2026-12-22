-- =====================================================================
-- ARREGLAR EL LOGIN DE LAS CUENTAS DE PRUEBA
-- Ejecutar solo si las cuentas @prueba.test ya existen pero no dejan entrar.
-- Vuelve a poner la contraseña Prueba-2026-ok, confirma el email y
-- completa los campos internos que a veces dejan el login roto.
-- =====================================================================
update auth.users set
  encrypted_password = extensions.crypt('Prueba-2026-ok', extensions.gen_salt('bf')),
  email_confirmed_at = coalesce(email_confirmed_at, now()),
  confirmation_token = coalesce(confirmation_token, ''),
  email_change = coalesce(email_change, ''),
  email_change_token_new = coalesce(email_change_token_new, ''),
  email_change_token_current = coalesce(email_change_token_current, ''),
  recovery_token = coalesce(recovery_token, ''),
  phone_change = coalesce(phone_change, ''),
  phone_change_token = coalesce(phone_change_token, ''),
  reauthentication_token = coalesce(reauthentication_token, '')
where email like '%@prueba.test';

-- Resultado: tiene que listar tus cuentas de prueba
select email, email_confirmed_at is not null as confirmado
from auth.users where email like '%@prueba.test' order by email;
