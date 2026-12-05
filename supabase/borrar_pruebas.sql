-- =====================================================================
-- BORRAR CUENTAS DE PRUEBA
-- Elimina los 4 usuarios de prueba y, en cascada, sus perfiles, tiendas,
-- productos y pedidos. No toca a ningún usuario real.
-- =====================================================================
delete from auth.users where email like '%@prueba.test';
