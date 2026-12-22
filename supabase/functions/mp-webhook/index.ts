// =====================================================================
// mp-webhook: Mercado Pago avisa acá cuando un pago cambia de estado.
// Sirve para compras (?order=ID) y para publicidad (?promo=ID).
// NO confiamos en lo que llega: volvemos a consultar el pago a la API de
// Mercado Pago y comparamos monto y referencia.
// Se despliega SIN verificación JWT (MP no envía token de Supabase).
// =====================================================================
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const WEBHOOK_SECRET = Deno.env.get("MP_WEBHOOK_SECRET") ?? ""; // opcional pero recomendado
const PLATFORM_TOKEN = Deno.env.get("MP_PLATFORM_TOKEN") ?? "";

const isUuid = (s: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

async function validSignature(req: Request, dataId: string): Promise<boolean> {
  const sig = req.headers.get("x-signature") ?? "";
  const requestId = req.headers.get("x-request-id") ?? "";
  const parts = Object.fromEntries(sig.split(",").map((p) => p.trim().split("=") as [string, string]));
  if (!parts.ts || !parts.v1) return false;
  const id = /^[a-z0-9]+$/i.test(dataId) ? dataId.toLowerCase() : dataId;
  const manifest = `id:${id};request-id:${requestId};ts:${parts.ts};`;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(WEBHOOK_SECRET),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(manifest));
  const hex = [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return hex === parts.v1;
}

Deno.serve(async (req) => {
  try {
    const url = new URL(req.url);
    const orderId = url.searchParams.get("order") ?? "";
    const promoId = url.searchParams.get("promo") ?? "";
    let body: any = {};
    try { body = await req.json(); } catch { /* algunas notificaciones vienen sin cuerpo */ }

    const type = url.searchParams.get("type") ?? body?.type ?? url.searchParams.get("topic");
    const paymentId = String(url.searchParams.get("data.id") ?? body?.data?.id ?? url.searchParams.get("id") ?? "");
    if (type !== "payment" || !paymentId || (!isUuid(orderId) && !isUuid(promoId))) return new Response("ignored", { status: 200 });

    if (WEBHOOK_SECRET && !(await validSignature(req, paymentId))) {
      return new Response("firma inválida", { status: 401 });
    }

    const db = createClient(SUPABASE_URL, SERVICE_KEY);

    // ---------- Publicidad (tienda destacada) ----------
    if (isUuid(promoId)) {
      if (!PLATFORM_TOKEN) return new Response("sin token", { status: 200 });
      const { data: promo } = await db.from("promotions").select("id,amount,status").eq("id", promoId).maybeSingle();
      if (!promo || promo.status !== "pendiente") return new Response("ok", { status: 200 });
      const res = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(paymentId)}`, {
        headers: { Authorization: `Bearer ${PLATFORM_TOKEN}` },
      });
      if (!res.ok) return new Response("reintentar", { status: 500 });
      const pay = await res.json();
      if (pay.external_reference !== promo.id) return new Response("no coincide", { status: 200 });
      if (pay.status === "approved" && Number(pay.transaction_amount) === Number(promo.amount)) {
        const { error } = await db.rpc("fulfill_promo", { p_promo: promo.id, p_payment: String(pay.id) });
        if (error) { console.error(error); return new Response("error", { status: 500 }); }
      }
      return new Response("ok", { status: 200 });
    }

    // ---------- Compra ----------
    const { data: order } = await db.from("orders").select("id,store_id,total,status").eq("id", orderId).maybeSingle();
    if (!order || order.status !== "pendiente") return new Response("ok", { status: 200 });

    const { data: seller } = await db.from("seller_mp").select("access_token").eq("store_id", order.store_id).maybeSingle();
    if (!seller) return new Response("sin token", { status: 200 });

    const res = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(paymentId)}`, {
      headers: { Authorization: `Bearer ${seller.access_token}` },
    });
    if (!res.ok) return new Response("reintentar", { status: 500 }); // MP vuelve a avisar
    const pay = await res.json();

    if (pay.external_reference !== order.id) return new Response("no coincide", { status: 200 });
    if (pay.status === "approved" && Number(pay.transaction_amount) === Number(order.total)) {
      const { error } = await db.rpc("fulfill_order", { p_order: order.id, p_payment: String(pay.id) });
      if (error) { console.error(error); return new Response("error", { status: 500 }); }
    } else if (pay.status === "rejected" || pay.status === "cancelled") {
      await db.from("orders").update({ status: "cancelado" }).eq("id", order.id).eq("status", "pendiente");
    }
    return new Response("ok", { status: 200 });
  } catch (e) {
    console.error(e);
    return new Response("error", { status: 500 });
  }
});
