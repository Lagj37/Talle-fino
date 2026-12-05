// =====================================================================
// CONFIGURACIÓN PÚBLICA. Acá NUNCA van claves secretas.
// La "anon key" de Supabase es pública por diseño: la seguridad real
// la dan las reglas (RLS) que ya creaste con schema.sql.
// =====================================================================
window.APP_CONFIG = {
  // Supabase > Project Settings > API
  SUPABASE_URL: "https://TU-PROYECTO.supabase.co",
  SUPABASE_ANON_KEY: "TU_ANON_KEY",

  // Mercado Pago > Tus integraciones > tu aplicación > Credenciales de producción
  // (solo el "Client ID" / "App ID", que es público. El secreto va en Supabase.)
  MP_CLIENT_ID: "TU_MP_APP_ID",

  // Dónde se centra el mapa al entrar (latitud, longitud)
  DEFAULT_CENTER: [-24.7821, -65.4232],

  // Solo para mostrar en los textos de la web. El cobro real lo calcula el servidor.
  COMMISSION_PERCENT: 10
};
