// =====================================================================
// mp-callback: el vendedor vuelve acá después de autorizar Mercado Pago.
// El parámetro "state" es un código de un solo uso generado por la base
// de datos para SU tienda (start_mp_connect), así nadie puede vincular
// su cuenta de cobro a la tienda de otro.
// Se despliega con --no-verify-jwt (es una redirección del navegador).
// =====================================================================
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const CLIENT_ID = Deno.env.get("MP_CLIENT_ID")!;
const CLIENT_SECRET = Deno.env.get("MP_CLIENT_SECRET")!;
const SITE_URL = (Deno.env.get("SITE_URL") ?? "").replace(/\/+$/, "");

const back = (q: string) => new Response(null, { status: 302, headers: { Location: `${SITE_URL}/#/mi-tienda${q}` } });

Deno.serve(async (req) => {
  try {
    const url = new URL(req.url);
    const code = url.searchParams.get("code");
    const state = url.searchParams.get("state") ?? "";
    if (!code || !/^[0-9a-f-]{36}$/i.test(state)) return back("");

    const db = createClient(SUPABASE_URL, SERVICE_KEY);
    const since = new Date(Date.now() - 15 * 60 * 1000).toISOString();
    const { data: st } = await db.from("mp_oauth_states").select("store_id").eq("state", state).gte("created_at", since).maybeSingle();
    if (!st) return back("");
    await db.from("mp_oauth_states").delete().eq("state", state); // un solo uso

    const res = await fetch("https://api.mercadopago.com/oauth/token", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        client_id: CLIENT_ID, client_secret: CLIENT_SECRET, grant_type: "authorization_code",
        code, redirect_uri: `${SUPABASE_URL}/functions/v1/mp-callback`,
      }),
    });
    const tok = await res.json();
    if (!res.ok || !tok.access_token) { console.error("OAuth MP:", JSON.stringify(tok)); return back(""); }

    await db.from("seller_mp").upsert({
      store_id: st.store_id, access_token: tok.access_token, refresh_token: tok.refresh_token ?? null,
      mp_user_id: String(tok.user_id ?? ""), updated_at: new Date().toISOString(),
    });
    await db.from("stores").update({ mp_connected: true }).eq("id", st.store_id);
    return back("");
  } catch (e) {
    console.error(e);
    return back("");
  }
});
