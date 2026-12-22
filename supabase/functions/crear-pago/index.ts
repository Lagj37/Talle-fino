// =====================================================================
// crear-pago: crea el pedido y la preferencia de pago en Mercado Pago.
// Los precios, talles y la comisión se calculan ACÁ (servidor) leyendo la
// base de datos. Nunca se confía en los precios que manda el navegador.
// =====================================================================
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const SITE_URL = (Deno.env.get("SITE_URL") ?? "").replace(/\/+$/, ""); // ej: https://lagj37.github.io/Talle-fino
const COMMISSION = Number(Deno.env.get("COMMISSION_PERCENT") ?? "10");
const EXTRA_ORIGINS = (Deno.env.get("EXTRA_ORIGINS") ?? "").split(",").map((s) => s.trim()).filter(Boolean);

const SITE_ORIGIN = SITE_URL ? new URL(SITE_URL).origin : "";
const ALLOWED = [SITE_ORIGIN, ...EXTRA_ORIGINS].filter(Boolean);
const round2 = (n: number) => Math.round(n * 100) / 100;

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
  if (!SITE_URL) return json({ error: "Falta configurar SITE_URL en el servidor" }, 500, cors);

  try {
    // 1) Quién es el usuario (se verifica el token, no se confía en el cliente)
    const userClient = createClient(SUPABASE_URL, ANON_KEY, {
      global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
    });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) return json({ error: "Tenés que iniciar sesión" }, 401, cors);

    // 2) Validar la entrada (producto + talle)
    const body = await req.json();
    const method = body?.delivery_method;
    const note = String(body?.delivery_note ?? "").slice(0, 500);
    if (method !== "envio" && method !== "retiro") return json({ error: "Elegí envío o retiro" }, 400, cors);
    if (!Array.isArray(body?.items) || body.items.length < 1 || body.items.length > 30) {
      return json({ error: "Carrito inválido" }, 400, cors);
    }
    const wanted = new Map<string, { id: string; size: string | null; qty: number }>();
    for (const it of body.items) {
      const id = String(it?.product_id ?? "");
      const qty = Number(it?.qty);
      const size = it?.size == null || it.size === "" ? null : String(it.size).slice(0, 10);
      if (!/^[0-9a-f-]{36}$/i.test(id) || !Number.isInteger(qty) || qty < 1 || qty > 50) {
        return json({ error: "Producto o cantidad inválidos" }, 400, cors);
      }
      const key = `${id}|${size ?? ""}`;
      const prev = wanted.get(key);
      wanted.set(key, { id, size, qty: (prev?.qty ?? 0) + qty });
    }

    const db = createClient(SUPABASE_URL, SERVICE_KEY);

    // 3) Productos reales desde la base de datos
    const ids = [...new Set([...wanted.values()].map((w) => w.id))];
    const { data: prods, error: pe } = await db.from("products")
      .select("id,store_id,name,price,stock,active,size_type,size_stock,duration_min").in("id", ids);
    if (pe || !prods || prods.length !== ids.length) return json({ error: "Algún producto ya no está disponible" }, 400, cors);
    const byId = new Map(prods.map((p) => [p.id, p]));
    const storeId = prods[0].store_id;
    if (prods.some((p) => p.store_id !== storeId)) return json({ error: "Solo podés comprar de una tienda por vez" }, 400, cors);

    // Stock total pedido por producto y por talle
    const totalPerProduct = new Map<string, number>();
    for (const w of wanted.values()) totalPerProduct.set(w.id, (totalPerProduct.get(w.id) ?? 0) + w.qty);
    for (const w of wanted.values()) {
      const p = byId.get(w.id)!;
      if (!p.active) return json({ error: `"${p.name}" ya no está disponible` }, 400, cors);
      if (p.duration_min) return json({ error: `"${p.name}" es un servicio: se reserva con turno, no se compra online` }, 400, cors);
      if (p.size_type !== "ninguno") {
        if (!w.size) return json({ error: `Elegí un talle para "${p.name}"` }, 400, cors);
        const avail = Number((p.size_stock ?? {})[w.size] ?? 0);
        if (avail < w.qty) return json({ error: `No hay stock suficiente de "${p.name}" en talle ${w.size}` }, 400, cors);
      } else {
        if (w.size) return json({ error: `"${p.name}" no lleva talle` }, 400, cors);
        if (p.stock < (totalPerProduct.get(w.id) ?? 0)) return json({ error: `No hay stock suficiente de "${p.name}"` }, 400, cors);
      }
    }

    // 4) Tienda válida y con Mercado Pago conectado
    const { data: store } = await db.from("stores")
      .select("id,owner_id,name,status,mp_connected").eq("id", storeId).single();
    if (!store || store.status !== "approved") return json({ error: "La tienda no está habilitada" }, 400, cors);
    if (!store.mp_connected) return json({ error: "La tienda todavía no habilitó pagos" }, 400, cors);
    if (store.owner_id === user.id) return json({ error: "No podés comprar en tu propia tienda" }, 400, cors);

    const { data: seller } = await db.from("seller_mp").select("access_token").eq("store_id", storeId).single();
    if (!seller) return json({ error: "La tienda no tiene Mercado Pago conectado" }, 400, cors);

    const { data: profile } = await db.from("profiles").select("full_name,email").eq("id", user.id).single();

    // 5) Totales calculados en el servidor
    const lines = [...wanted.values()].map((w) => {
      const p = byId.get(w.id)!;
      return { id: w.id, size: w.size, title: w.size ? `${p.name} (talle ${w.size})` : p.name, name: p.name, price: Number(p.price), qty: w.qty };
    });
    const total = round2(lines.reduce((a, l) => a + l.price * l.qty, 0));
    const fee = round2(total * COMMISSION / 100);

    const { data: order, error: oe } = await db.from("orders").insert({
      buyer_id: user.id, buyer_name: profile?.full_name ?? null, buyer_email: profile?.email ?? user.email ?? null,
      store_id: storeId, total, fee, delivery_method: method, delivery_note: note || null,
    }).select("id").single();
    if (oe || !order) return json({ error: "No se pudo crear el pedido" }, 500, cors);

    await db.from("order_items").insert(lines.map((l) => ({
      order_id: order.id, product_id: l.id, name: l.name, size: l.size, qty: l.qty, unit_price: l.price,
    })));

    // 6) Preferencia de pago con el token del VENDEDOR + comisión para la plataforma
    const mpRes = await fetch("https://api.mercadopago.com/checkout/preferences", {
      method: "POST",
      headers: { Authorization: `Bearer ${seller.access_token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        items: lines.map((l) => ({
          id: l.id, title: l.title.slice(0, 250), quantity: l.qty, unit_price: l.price, currency_id: "ARS",
        })),
        marketplace_fee: fee,
        external_reference: order.id,
        notification_url: `${SUPABASE_URL}/functions/v1/mp-webhook?order=${order.id}`,
        back_urls: { success: `${SITE_URL}/#/pedidos`, failure: `${SITE_URL}/#/pedidos`, pending: `${SITE_URL}/#/pedidos` },
        auto_return: "approved",
      }),
    });
    const pref = await mpRes.json();
    if (!mpRes.ok || !pref?.init_point) {
      console.error("Error de Mercado Pago:", JSON.stringify(pref));
      await db.from("orders").update({ status: "cancelado" }).eq("id", order.id);
      return json({ error: "Mercado Pago rechazó la operación. Probá de nuevo más tarde." }, 502, cors);
    }
    await db.from("orders").update({ mp_preference_id: pref.id }).eq("id", order.id);

    return json({ init_point: pref.init_point, order_id: order.id }, 200, cors);
  } catch (e) {
    console.error(e);
    return json({ error: "Error inesperado en el servidor" }, 500, cors);
  }
});
