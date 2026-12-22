// =====================================================================
// crear-promo: cobra a una tienda por destacarse (publicidad).
// El precio lo calcula la base de datos según las ventas de la tienda
// y el valor de su stock. El dinero va a TU cuenta de Mercado Pago
// (la de la plataforma), usando el secreto MP_PLATFORM_TOKEN.
// =====================================================================
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const PLATFORM_TOKEN = Deno.env.get("MP_PLATFORM_TOKEN") ?? "";
const SITE_URL = (Deno.env.get("SITE_URL") ?? "").replace(/\/+$/, "");
const EXTRA_ORIGINS = (Deno.env.get("EXTRA_ORIGINS") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
const SITE_ORIGIN = SITE_URL ? new URL(SITE_URL).origin : "";
const ALLOWED = [SITE_ORIGIN, ...EXTRA_ORIGINS].filter(Boolean);

function json(body: unknown, status: number, cors: Record<string, string>) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin") ?? "";
  const cors = {
    "Access-Control-Allow-Origin": ALLOWED.includes(origin) ? origin : "null",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Método no permitido" }, 405, cors);
  if (!ALLOWED.includes(origin)) return json({ error: "Origen no permitido" }, 403, cors);
  if (!SITE_URL || !PLATFORM_TOKEN) return json({ error: "La publicidad todavía no está configurada" }, 500, cors);

  try {
    const userClient = createClient(SUPABASE_URL, ANON_KEY, {
      global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
    });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) return json({ error: "Tenés que iniciar sesión" }, 401, cors);

    const body = await req.json();
    const days = Number(body?.days);
    if (![7, 15, 30].includes(days)) return json({ error: "Duración inválida" }, 400, cors);

    const db = createClient(SUPABASE_URL, SERVICE_KEY);
    const { data: store } = await db.from("stores").select("id,name,status").eq("owner_id", user.id).maybeSingle();
    if (!store || store.status !== "approved") return json({ error: "Tu tienda tiene que estar aprobada" }, 400, cors);

    const { data: amount, error: qe } = await db.rpc("_promo_amount", { p_store: store.id, p_days: days });
    if (qe || !(Number(amount) > 0)) return json({ error: "No se pudo calcular el precio" }, 500, cors);

    const { data: promo, error: pe } = await db.from("promotions")
      .insert({ store_id: store.id, days, amount: Number(amount) }).select("id").single();
    if (pe || !promo) return json({ error: "No se pudo crear la promoción" }, 500, cors);

    const res = await fetch("https://api.mercadopago.com/checkout/preferences", {
      method: "POST",
      headers: { Authorization: `Bearer ${PLATFORM_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        items: [{ id: promo.id, title: `Talle Fino · Destacar "${store.name}" por ${days} días`.slice(0, 250), quantity: 1, unit_price: Number(amount), currency_id: "ARS" }],
        external_reference: promo.id,
        notification_url: `${SUPABASE_URL}/functions/v1/mp-webhook?promo=${promo.id}`,
        back_urls: { success: `${SITE_URL}/#/mi-tienda`, failure: `${SITE_URL}/#/mi-tienda`, pending: `${SITE_URL}/#/mi-tienda` },
        auto_return: "approved",
      }),
    });
    const pref = await res.json();
    if (!res.ok || !pref?.init_point) {
      console.error("Error de Mercado Pago:", JSON.stringify(pref));
      await db.from("promotions").update({ status: "cancelada" }).eq("id", promo.id);
      return json({ error: "Mercado Pago rechazó la operación. Probá de nuevo más tarde." }, 502, cors);
    }
    return json({ init_point: pref.init_point, amount: Number(amount) }, 200, cors);
  } catch (e) {
    console.error(e);
    return json({ error: "Error inesperado en el servidor" }, 500, cors);
  }
});
