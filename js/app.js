(() => {
'use strict';

/* =====================================================================
   TALLE FINO · App completa (SPA con rutas por #)
   ===================================================================== */
const cfg = window.APP_CONFIG || {};
const $app = document.getElementById('app');
const $nav = document.getElementById('nav');
const $tab = document.getElementById('tabbar');

if (!cfg.SUPABASE_URL || cfg.SUPABASE_URL.includes('TU-PROYECTO') || !cfg.SUPABASE_ANON_KEY || cfg.SUPABASE_ANON_KEY === 'TU_ANON_KEY') {
  $app.innerHTML = '<div class="notice error wide"><h2>Falta configurar el sitio</h2><p>Abrí <code>js/config.js</code> y pegá la URL y la clave anon de tu proyecto de Supabase.</p></div>';
  return;
}
if (!window.supabase) {
  $app.innerHTML = '<div class="notice error wide"><h2>No se pudo cargar Supabase</h2><p>Revisá tu conexión a internet y recargá la página.</p></div>';
  return;
}

const sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
const COMMISSION = Number(cfg.COMMISSION_PERCENT || 10);

const CATEGORIES = ['Ropa', 'Calzado', 'Accesorios', 'Relojes y joyas', 'Cartas y TCG', 'Mangas y cómics',
  'Figuras y coleccionables', 'Videojuegos', 'Cuidado personal', 'Barbería', 'Otros'];

const DOCS = {
  independiente: [
    ['dni_frente', 'DNI (frente)'],
    ['dni_dorso', 'DNI (dorso)'],
    ['selfie', 'Selfie sosteniendo tu DNI'],
    ['afip', 'Constancia de inscripción (Monotributo / ARCA)'],
    ['domicilio', 'Comprobante de domicilio a tu nombre']
  ],
  empresa: [
    ['dni_frente', 'DNI del responsable (frente)'],
    ['dni_dorso', 'DNI del responsable (dorso)'],
    ['selfie', 'Selfie del responsable sosteniendo su DNI'],
    ['afip', 'Constancia de inscripción de la empresa (ARCA)'],
    ['habilitacion', 'Habilitación comercial municipal'],
    ['estatuto', 'Contrato social o estatuto']
  ]
};

const S = {
  session: null, profile: null, myStore: null, stores: [],
  cart: loadCart(), map: null, markers: null, pos: null
};

/* ---------- Utilidades ---------- */
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (n) => new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS' }).format(Number(n || 0));
const dateAR = (d) => new Date(d).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' });
const isSeller = () => S.profile && (S.profile.role === 'empresa' || S.profile.role === 'independiente');
const isAdmin = () => S.profile && S.profile.role === 'admin';
const $ = (sel, root = document) => root.querySelector(sel);

const ICONS = {
  home: '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
  grid: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>',
  pin: '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
  scissors: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><line x1="20" y1="4" x2="8.12" y2="15.88"/><line x1="14.47" y1="14.48" x2="20" y2="20"/><line x1="8.12" y1="8.12" x2="12" y2="12"/>',
  cart: '<circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>',
  search: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>'
};
const ico = (n) => `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n]}</svg>`;

function toast(msg, type = '') {
  const box = document.getElementById('toasts');
  const t = document.createElement('div');
  t.className = 'toast ' + type;
  t.textContent = msg;
  box.appendChild(t);
  setTimeout(() => t.remove(), 5000);
}

function loadCart() {
  try {
    const c = JSON.parse(sessionStorage.getItem('vitrina_cart') || 'null');
    if (c && Array.isArray(c.items)) return c;
  } catch (e) { /* ignorar */ }
  return { store_id: null, items: [] };
}
function saveCart() {
  try { sessionStorage.setItem('vitrina_cart', JSON.stringify(S.cart)); } catch (e) { /* ignorar */ }
  renderNav();
}
function clearCart() { S.cart = { store_id: null, items: [] }; saveCart(); }

async function fnError(error) {
  try { const j = await error.context.json(); return j.error || error.message; } catch (e) { return error.message || 'Ocurrió un error inesperado.'; }
}

function badge(status) {
  const m = {
    pending: ['En revisión', 'warn'], approved: ['Aprobada', 'ok'], rejected: ['Rechazada', 'bad'],
    pendiente: ['Pendiente de pago', 'warn'], pagado: ['Pagado', 'ok'], entregado: ['Entregado', 'ok'],
    cancelado: ['Cancelado', 'bad'], abierto: ['Abierto', 'warn'], resuelto: ['Resuelto', 'ok']
  };
  const [t, c] = m[status] || [status, ''];
  return `<span class="badge ${c}">${esc(t)}</span>`;
}

function categoryOptions(selected = '') {
  return CATEGORIES.map((c) => `<option ${c === selected ? 'selected' : ''}>${esc(c)}</option>`).join('');
}

function fileExt(file) {
  const m = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' };
  return m[file.type] || null;
}

function cuitOk(raw) {
  const c = String(raw).replace(/\D/g, '');
  if (c.length !== 11) return false;
  const mult = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
  let sum = 0;
  for (let i = 0; i < 10; i++) sum += mult[i] * Number(c[i]);
  let d = 11 - (sum % 11);
  if (d === 11) d = 0;
  return d !== 10 && d === Number(c[10]);
}

function haversine(a, b) {
  const R = 6371, rad = (x) => x * Math.PI / 180;
  const dLat = rad(b[0] - a[0]), dLng = rad(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function safeInstagram(v) {
  const h = String(v || '').replace(/^@/, '').trim();
  return /^[A-Za-z0-9._]{1,30}$/.test(h) ? h : null;
}
function safeWeb(v) {
  try { const u = new URL(String(v || '')); return u.protocol === 'https:' ? u.href : null; } catch (e) { return null; }
}
function productImage(path) {
  if (!path) return null;
  return sb.storage.from('product-images').getPublicUrl(path).data.publicUrl;
}

/* ---------- Mapa ---------- */
function destroyMaps() {
  if (S.map) { S.map.remove(); S.map = null; S.markers = null; }
}
function newMap(el, center, zoom) {
  const m = L.map(el, { scrollWheelZoom: false }).setView(center, zoom);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19, attribution: '&copy; Colaboradores de OpenStreetMap'
  }).addTo(m);
  setTimeout(() => m.invalidateSize(), 150);
  return m;
}

/* ---------- Términos y condiciones ---------- */
const TERMS_HTML = `
<div class="terms">
<h2>Términos y condiciones de uso</h2>
<p class="hint">Leé este documento completo antes de usar Talle Fino.</p>
<ol>
<li><strong>Qué es Talle Fino.</strong> Talle Fino es una plataforma que conecta a compradores con tiendas y emprendedores independientes. Talle Fino no vende productos propios ni es parte de la relación de compra entre comprador y vendedor.</li>
<li><strong>Responsabilidad de Talle Fino.</strong> Talle Fino no se hace responsable por estafas, fraudes, incumplimientos, productos falsificados, defectuosos, no entregados o distintos a lo publicado, ni por daños derivados de operaciones entre usuarios, en la máxima medida permitida por la ley. Cada comprador debe actuar con cautela y juicio propio.</li>
<li><strong>Verificación de vendedores.</strong> Pedimos documentación para reducir riesgos, pero la aprobación de una tienda no es una garantía de su conducta, ni un aval de sus productos o servicios.</li>
<li><strong>Productos, precios y stock.</strong> Cada tienda es la única responsable de la veracidad de sus publicaciones, precios, stock, garantías, facturación e impuestos.</li>
<li><strong>Envíos y retiros.</strong> El envío o el retiro en el local lo define y lo gestiona cada tienda, y corre por su cuenta y costo. Talle Fino no organiza, ni asegura, ni controla los envíos. Coordiná siempre los detalles con la tienda.</li>
<li><strong>Devoluciones y reclamos.</strong> Las devoluciones, cambios y garantías se resuelven con la tienda, sin perjuicio de los derechos que la ley reconozca al consumidor.</li>
<li><strong>Comisión.</strong> Por cada venta realizada a través de Talle Fino se cobra una comisión del ${COMMISSION}% sobre el valor de la compra, que se descuenta al vendedor al momento del pago.</li>
<li><strong>Pagos.</strong> Los pagos se procesan a través de Mercado Pago. Talle Fino no almacena datos de tarjetas. Pagá siempre dentro de la web; nunca transfieras dinero por fuera a un vendedor que conociste acá.</li>
<li><strong>Datos personales.</strong> Al comprar, tu nombre, email y la nota de entrega se comparten con la tienda para que pueda gestionar tu pedido. Los documentos de verificación de los vendedores son privados y solo los ve el administrador.</li>
<li><strong>Conducta prohibida.</strong> Está prohibido publicar productos ilegales, falsificados o robados, suplantar identidades, engañar a otros usuarios o intentar vulnerar el sitio. Podemos suspender o eliminar cuentas y tiendas sin previo aviso.</li>
<li><strong>Reportes.</strong> Podés reportar problemas desde la sección “Reportar”. Revisaremos los reportes, pero no podemos garantizar un resultado particular.</li>
<li><strong>Edad.</strong> Tenés que ser mayor de 18 años para usar Talle Fino.</li>
<li><strong>Cambios.</strong> Podemos modificar estos términos. Si seguís usando el sitio, aceptás la versión vigente.</li>
</ol>
<p class="hint">Fin del documento. Al aceptar confirmás que lo leíste y que lo entendés.</p>
</div>`;

function openTerms(onAccept) {
  const m = document.createElement('div');
  m.className = 'modal';
  m.innerHTML = `<div class="modal-box" role="dialog" aria-modal="true" aria-label="Términos y condiciones">
    <div class="modal-body" id="tbody">${TERMS_HTML}</div>
    <div class="modal-foot">
      <p class="hint" id="thint">Bajá hasta el final para poder aceptar.</p>
      <button type="button" class="btn ghost" data-close>Cerrar</button>
      <button type="button" class="btn" id="tok" disabled>Leí y acepto</button>
    </div></div>`;
  document.body.appendChild(m);
  const body = $('#tbody', m), ok = $('#tok', m);
  const check = () => { if (body.scrollTop + body.clientHeight >= body.scrollHeight - 10) { ok.disabled = false; $('#thint', m).textContent = 'Ya podés aceptar.'; } };
  body.addEventListener('scroll', check);
  setTimeout(check, 100);
  m.addEventListener('click', (e) => { if (e.target === m || e.target.hasAttribute('data-close')) m.remove(); });
  ok.addEventListener('click', () => { m.remove(); onAccept(); });
}

/* ---------- Sesión y perfil ---------- */
async function loadProfile() {
  S.profile = null; S.myStore = null;
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return;
  const { data: p, error } = await sb.from('profiles').select('*').eq('id', user.id).maybeSingle();
  if (error || !p) { await sb.auth.signOut(); return; }
  S.profile = p;
  if (isSeller()) {
    const { data: st } = await sb.from('stores').select('*').eq('owner_id', user.id).maybeSingle();
    S.myStore = st || null;
  }
}

function go(path) {
  if (location.hash === '#' + path) route(); else location.hash = path;
}

/* ---------- Navegación ---------- */
function renderNav() {
  const n = S.cart.items.reduce((acc, i) => acc + i.qty, 0);
  const cur = (location.hash.slice(1) || '/inicio').split('?')[0].split('/').filter(Boolean)[0] || 'inicio';
  const link = (name, label) => `<a href="#/${name}"${cur === name ? ' aria-current="page"' : ''}>${label}</a>`;
  if (S.session && S.profile) {
    let html = link('inicio', 'Inicio') + link('tiendas', 'Tiendas') + link('mapa', 'Mapa') + link('barberias', 'Barberías');
    if (S.profile.role === 'comprador') html += link('pedidos', 'Mis pedidos');
    if (isSeller()) html += link('mi-tienda', 'Mi tienda');
    if (isAdmin()) html += link('admin', 'Admin');
    html += link('carrito', 'Carrito' + (n ? ` (${n})` : ''));
    html += link('reportar', 'Reportar');
    html += '<button type="button" class="link" id="btn-logout">Salir</button>';
    $nav.innerHTML = html;
    const tl = (name, label, icon) => `<a href="#/${name}"${cur === name ? ' aria-current="page"' : ''}>${ico(icon)}<span>${label}</span>${name === 'carrito' && n ? `<b class="nbadge">${n}</b>` : ''}</a>`;
    $tab.innerHTML = tl('inicio', 'Inicio', 'home') + tl('tiendas', 'Tiendas', 'grid') + tl('mapa', 'Mapa', 'pin') + tl('barberias', 'Barbería', 'scissors') + tl('carrito', 'Carrito', 'cart');
    $tab.hidden = false;
  } else {
    $nav.innerHTML = '<a href="#/login">Ingresar</a><a href="#/registro">Crear cuenta</a>';
    $tab.innerHTML = ''; $tab.hidden = true;
  }
}

document.getElementById('menu-btn').addEventListener('click', (e) => {
  const open = $nav.classList.toggle('open');
  e.currentTarget.setAttribute('aria-expanded', String(open));
});
$nav.addEventListener('click', async (e) => {
  $nav.classList.remove('open');
  if (e.target.id === 'btn-logout') {
    await sb.auth.signOut();
    S.session = null; S.profile = null; S.myStore = null;
    clearCart();
    go('/login');
  }
});

/* ---------- Router ---------- */
const views = {};
async function route() {
  destroyMaps();
  $app.onclick = null; $app.onsubmit = null; $app.onchange = null; $app.oninput = null;
  const raw = (location.hash.slice(1) || '/inicio');
  const [pathPart] = raw.split('?');
  const parts = pathPart.split('/').filter(Boolean);
  const name = parts[0] || 'inicio';
  const arg = parts[1];
  const open = ['login', 'registro', 'terminos'];

  if (S.session && !S.profile) await loadProfile();
  renderNav();
  if (!S.session || !S.profile) {
    if (!open.includes(name)) return go('/login');
  } else if (name === 'login' || name === 'registro') {
    return go('/inicio');
  }

  const view = views[name];
  $app.innerHTML = '<div class="loading">Cargando…</div>';
  try {
    if (!view) $app.innerHTML = '<div class="empty"><h2>Página no encontrada</h2><a class="btn" href="#/inicio">Ir al inicio</a></div>';
    else await view(arg);
  } catch (err) {
    console.error(err);
    $app.innerHTML = '<div class="notice error wide"><h2>Algo salió mal</h2><p>No pudimos cargar esta página. Probá de nuevo en unos segundos.</p><a class="btn" href="#/inicio">Ir al inicio</a></div>';
  }
  window.scrollTo(0, 0);
}

/* =====================================================================
   VISTAS
   ===================================================================== */

/* ---------- Login ---------- */
views.login = async () => {
  $app.innerHTML = `
  <div class="card narrow">
    <h2>Ingresá a Talle Fino</h2>
    <p class="muted">Para ver las tiendas y comprar necesitás una cuenta.</p>
    <div id="msg"></div>
    <form id="f" novalidate>
      <div class="field"><label for="email">Email</label><input id="email" type="email" autocomplete="email" required></div>
      <div class="field"><label for="pass">Contraseña</label><input id="pass" type="password" autocomplete="current-password" required></div>
      <button class="btn" type="submit" style="width:100%">Ingresar</button>
    </form>
    <p style="margin-top:1rem">¿No tenés cuenta? <a href="#/registro">Creá una acá</a></p>
  </div>`;
  $app.onsubmit = async (e) => {
    e.preventDefault();
    const btn = $('button[type=submit]'); btn.disabled = true;
    const { data, error } = await sb.auth.signInWithPassword({ email: $('#email').value.trim(), password: $('#pass').value });
    if (error) {
      const m = String(error.message || '');
      const txt = m.includes('Email not confirmed') ? 'Confirmá tu email: te enviamos un enlace al registrarte.'
        : m.includes('Invalid login credentials') ? 'Email o contraseña incorrectos.'
        : 'No pudimos ingresar: ' + m;
      $('#msg').innerHTML = `<div class="notice error">${esc(txt)}</div>`;
      btn.disabled = false; return;
    }
    S.session = data.session;
    await loadProfile();
    go(isSeller() && !S.myStore ? '/mi-tienda' : '/inicio');
  };
};

/* ---------- Registro ---------- */
views.registro = async () => {
  let accepted = false;
  $app.innerHTML = `
  <div class="card wide">
    <h2>Creá tu cuenta</h2>
    <div id="msg"></div>
    <form id="f" novalidate>
      <div class="row two">
        <div class="field"><label for="name">Nombre completo</label><input id="name" type="text" maxlength="100" autocomplete="name" required></div>
        <div class="field"><label for="email">Email</label><input id="email" type="email" autocomplete="email" required></div>
      </div>
      <div class="field"><label for="pass">Contraseña (mínimo 10 caracteres)</label><input id="pass" type="password" minlength="10" autocomplete="new-password" required></div>
      <fieldset class="roles">
        <legend>¿Cómo vas a usar Talle Fino?</legend>
        <label class="role"><input type="radio" name="role" value="comprador" checked><span><strong>Comprador</strong>Quiero encontrar tiendas y comprar.</span></label>
        <label class="role"><input type="radio" name="role" value="empresa"><span><strong>Empresa</strong>Tengo un local o empresa registrada y quiero vender.</span></label>
        <label class="role"><input type="radio" name="role" value="independiente"><span><strong>Emprendedor independiente</strong>Vendo por mi cuenta (monotributista) y quiero publicar mi tienda.</span></label>
      </fieldset>
      <div class="notice" id="roleNote" hidden>Las tiendas pasan por una verificación de identidad y documentación antes de publicarse. Lo vas a completar después de crear la cuenta.</div>
      <div class="field">
        <label class="check"><input type="checkbox" id="terms" disabled><span id="tlabel">Para continuar tenés que leer los términos y condiciones.</span></label>
        <button type="button" class="btn ghost small" id="readTerms" style="margin-top:.5rem">Leer términos y condiciones</button>
      </div>
      <button class="btn" type="submit" style="width:100%">Crear cuenta</button>
    </form>
    <p style="margin-top:1rem">¿Ya tenés cuenta? <a href="#/login">Ingresá</a></p>
  </div>`;
  $app.onchange = (e) => {
    if (e.target.name === 'role') $('#roleNote').hidden = e.target.value === 'comprador';
  };
  $app.onclick = (e) => {
    if (e.target.id === 'readTerms') openTerms(() => {
      accepted = true; $('#terms').checked = true;
      $('#tlabel').textContent = 'Leí y acepto los términos y condiciones, incluido que Talle Fino no se hace cargo de estafas.';
    });
  };
  $app.onsubmit = async (e) => {
    e.preventDefault();
    const msg = $('#msg');
    const name = $('#name').value.trim(), email = $('#email').value.trim(), pass = $('#pass').value;
    const role = $('input[name=role]:checked').value;
    if (name.length < 2) { msg.innerHTML = '<div class="notice error">Escribí tu nombre completo.</div>'; return; }
    if (!/^\S+@\S+\.\S+$/.test(email)) { msg.innerHTML = '<div class="notice error">Ingresá un email válido.</div>'; return; }
    if (pass.length < 10) { msg.innerHTML = '<div class="notice error">La contraseña debe tener al menos 10 caracteres.</div>'; return; }
    if (!accepted) { msg.innerHTML = '<div class="notice error">Tenés que leer y aceptar los términos y condiciones.</div>'; return; }
    const btn = $('button[type=submit]'); btn.disabled = true;
    const { data, error } = await sb.auth.signUp({
      email, password: pass,
      options: { data: { full_name: name, role, terms: 'true' }, emailRedirectTo: location.origin + location.pathname }
    });
    if (error) { msg.innerHTML = `<div class="notice error">${esc(error.message)}</div>`; btn.disabled = false; return; }
    if (data.session) {
      S.session = data.session; await loadProfile();
      go(isSeller() ? '/mi-tienda' : '/inicio');
    } else {
      $app.innerHTML = '<div class="card narrow"><h2>Revisá tu correo</h2><p>Te enviamos un enlace para confirmar tu cuenta. Después de confirmarlo, ingresá con tu email y contraseña.</p><a class="btn" href="#/login">Ir a ingresar</a></div>';
    }
  };
};

/* ---------- Términos (página) ---------- */
views.terminos = async () => {
  $app.innerHTML = `<div class="card wide">${TERMS_HTML}<a class="btn" href="#/inicio">Volver al inicio</a></div>`;
};

/* ---------- Inicio ---------- */
const storeCard = (s) => `<a class="scard" href="#/tienda/${esc(s.id)}">
  <span class="scard-name">${esc(s.name)}</span>
  <span class="chip tiny">${esc(s.category || 'Tienda')}</span>
  <span class="tag">${esc(s.address)}, ${esc(s.city)}</span></a>`;

views.inicio = async () => {
  const { data, error } = await sb.from('stores').select('id,name,category,city,address')
    .eq('status', 'approved').order('created_at', { ascending: false }).limit(6);
  if (error) throw error;
  const first = (S.profile.full_name || '').split(' ')[0];

  $app.innerHTML = `
  <section class="hero"><div class="hero-in">
    <h1>Vestite fino.<br>Comprá local.</h1>
    <p>${first ? 'Hola, ' + esc(first) + '. ' : ''}Ropa, accesorios, cartas, mangas y barberías de tu ciudad en un solo lugar. Mirá qué hay, cuánto sale y dónde queda.</p>
    <div class="actions">
      <a class="btn big" href="#/tiendas">${ico('grid')} Ver tiendas</a>
      <a class="btn big ghost-light" href="#/mapa">${ico('pin')} Abrir el mapa</a>
      <a class="btn big ghost-light" href="#/barberias">${ico('scissors')} Barberías</a>
    </div></div></section>

  <section aria-label="Rubros"><h2 style="margin-top:.5rem">Buscá por rubro</h2>
    <div class="chips wrap">${CATEGORIES.map((c) => `<a class="chip" href="#/tiendas?cat=${encodeURIComponent(c)}">${esc(c)}</a>`).join('')}</div></section>

  <section aria-label="Cómo usar Talle Fino"><h2>Cómo funciona</h2>
    <div class="guide">
      <div class="card"><h3>Para comprar</h3><ol>
        <li>Buscá una tienda por rubro, producto o precio.</li>
        <li>Mirá su catálogo y dónde queda el local.</li>
        <li>Agregá al carrito y elegí envío o retiro.</li>
        <li>Pagá con Mercado Pago y coordiná con la tienda.</li></ol></div>
      <div class="card"><h3>Para vender</h3><ol>
        <li>Creá tu cuenta como Empresa o Emprendedor independiente.</li>
        <li>Completá tus datos y subí la documentación.</li>
        <li>Cuando aprobemos tu tienda, conectá Mercado Pago.</li>
        <li>Cargá tus productos. Se cobra ${COMMISSION}% por venta.</li></ol></div>
      <div class="card"><h3>Comprá con cuidado</h3><ol>
        <li>Pagá siempre dentro de la web, nunca por fuera.</li>
        <li>Revisá la dirección y la info de envío de la tienda.</li>
        <li>Talle Fino no se hace cargo de estafas: leé los <a href="#/terminos">términos</a>.</li>
        <li>¿Algo raro? Usá <a href="#/reportar">Reportar un problema</a>.</li></ol></div>
    </div></section>

  <section aria-label="Tiendas nuevas"><div class="between"><h2>Tiendas nuevas</h2><a href="#/tiendas">Ver todas</a></div>
    <div class="scards">${(data || []).map(storeCard).join('') || '<div class="empty">Todavía no hay tiendas publicadas.</div>'}</div></section>`;
};

/* ---------- Mapa ---------- */
views.mapa = async () => {
  const { data, error } = await sb.from('stores')
    .select('id,name,description,category,city,address,lat,lng,kind,mp_connected')
    .eq('status', 'approved').order('name');
  if (error) throw error;
  S.stores = data || [];

  $app.innerHTML = `
  <h1 class="page-title">Mapa de tiendas</h1>
  <p class="muted">Tocá un pin para ver la tienda, o usá “Cerca de mí” para ordenarlas por distancia.</p>
  <div class="toolbar card"><div class="filters">
    <div class="field" style="margin:0"><label for="q">Buscar</label><input id="q" type="search" placeholder="Nombre, ciudad o rubro"></div>
    <div class="field" style="margin:0"><label for="cat">Rubro</label><select id="cat"><option value="">Todos</option>${categoryOptions()}</select></div>
    <div style="align-self:end"><button class="btn ghost" type="button" id="near">${ico('pin')} Cerca de mí</button></div>
  </div></div>
  <div class="mapwrap">
    <div id="map" role="application" aria-label="Mapa de tiendas"></div>
    <div class="storelist" id="list"></div>
  </div>`;

  const center = S.pos || cfg.DEFAULT_CENTER || [-24.78, -65.42];
  S.map = newMap($('#map'), center, 12);
  S.markers = L.layerGroup().addTo(S.map);
  const byId = {};

  const draw = () => {
    const q = $('#q').value.trim().toLowerCase(), cat = $('#cat').value;
    let list = S.stores.filter((s) =>
      (!cat || s.category === cat) &&
      (!q || [s.name, s.city, s.category, s.description].some((x) => String(x || '').toLowerCase().includes(q))));
    if (S.pos) list = list.map((s) => ({ ...s, dist: haversine(S.pos, [s.lat, s.lng]) })).sort((a, b) => a.dist - b.dist);
    S.markers.clearLayers();
    list.forEach((s) => {
      const mk = L.marker([s.lat, s.lng]).bindPopup(
        `<strong>${esc(s.name)}</strong><br>${esc(s.category || '')}<br>${esc(s.address)}, ${esc(s.city)}<br><a href="#/tienda/${esc(s.id)}">Ver catálogo</a>`);
      mk.addTo(S.markers); byId[s.id] = mk;
    });
    $('#list').innerHTML = list.length ? list.map((s) => `
      <div class="storeitem" data-focus="${esc(s.id)}">
        <strong>${esc(s.name)}</strong>
        <span class="tag">${esc(s.category || 'Tienda')} · ${esc(s.city)}${s.dist != null ? ' · a ' + s.dist.toFixed(1) + ' km' : ''}</span>
        <span class="tag" style="display:block">${esc(s.address)}</span>
        <a href="#/tienda/${esc(s.id)}">Ver catálogo</a>
      </div>`).join('') : '<div class="empty">No hay tiendas que coincidan.</div>';
  };
  draw();

  $app.oninput = (e) => { if (e.target.id === 'q') draw(); };
  $app.onchange = (e) => { if (e.target.id === 'cat') draw(); };
  $app.onclick = (e) => {
    if (e.target.closest('#near')) {
      if (!navigator.geolocation) return toast('Tu navegador no permite usar la ubicación.', 'error');
      navigator.geolocation.getCurrentPosition((p) => {
        S.pos = [p.coords.latitude, p.coords.longitude];
        S.map.setView(S.pos, 13); draw();
      }, () => toast('No pudimos obtener tu ubicación. Revisá los permisos del navegador.', 'error'));
      return;
    }
    const item = e.target.closest('[data-focus]');
    if (item && e.target.tagName !== 'A') {
      const s = S.stores.find((x) => x.id === item.dataset.focus);
      if (s && byId[s.id]) { S.map.setView([s.lat, s.lng], 15); byId[s.id].openPopup(); $('#map').scrollIntoView({ behavior: 'smooth', block: 'center' }); }
    }
  };
};

/* ---------- Tiendas: búsqueda manual por rubro, producto y precio ---------- */
views.tiendas = async () => {
  const q0 = new URLSearchParams(location.hash.split('?')[1] || '');
  const [r1, r2] = await Promise.all([
    sb.from('stores').select('id,name,description,category,city,address,kind,mp_connected').eq('status', 'approved').order('name'),
    sb.from('products').select('id,store_id,name,description,price,stock,category,image_path').eq('active', true).limit(1000)
  ]);
  if (r1.error) throw r1.error;
  if (r2.error) throw r2.error;
  const stores = r1.data || [];
  const storeById = Object.fromEntries(stores.map((s) => [s.id, s]));
  const allProds = (r2.data || []).filter((p) => storeById[p.store_id]).map((p) => ({ ...p, price: Number(p.price) }));
  const f = { q: q0.get('q') || '', cat: q0.get('cat') || '', min: '', max: '', sort: 'name', view: 'tiendas' };

  $app.innerHTML = `
  <h1 class="page-title">Tiendas</h1>
  <p class="muted">Buscá por nombre, rubro o producto, y filtrá por precio.</p>
  <div class="toolbar card">
    <div class="field" style="margin:0"><label for="q">¿Qué estás buscando?</label>
      <div class="inputico">${ico('search')}<input id="q" type="search" placeholder="Ej.: campera, cartas, gorra, corte" autocomplete="off"></div></div>
    <div><label>Rubro</label><div class="chips" id="chips"></div></div>
    <div class="pricebox">
      <div class="field"><label for="min">Precio desde ($)</label><input id="min" type="number" min="0" inputmode="numeric" placeholder="0"></div>
      <div class="field"><label for="max">Precio hasta ($)</label><input id="max" type="number" min="0" inputmode="numeric" placeholder="Sin límite"></div>
      <div class="field"><label for="sort">Ordenar por</label><select id="sort">
        <option value="name">Nombre (A-Z)</option><option value="asc">Precio: menor a mayor</option><option value="desc">Precio: mayor a menor</option></select></div>
      <button type="button" class="btn ghost" id="clear">Limpiar filtros</button>
    </div>
  </div>
  <div class="tabs" id="tabs" role="tablist"></div>
  <div id="results"></div>`;
  $('#q').value = f.q;

  const drawChips = () => {
    $('#chips').innerHTML = `<button type="button" class="chip" data-cat="" aria-pressed="${f.cat === ''}">Todos</button>` +
      CATEGORIES.map((c) => `<button type="button" class="chip" data-cat="${esc(c)}" aria-pressed="${f.cat === c}">${esc(c)}</button>`).join('');
  };

  const compute = () => {
    const q = f.q.trim().toLowerCase();
    const min = parseFloat(f.min), max = parseFloat(f.max);
    const priceOn = !isNaN(min) || !isNaN(max);
    const inRange = (p) => (isNaN(min) || p.price >= min) && (isNaN(max) || p.price <= max);
    const has = (t) => String(t || '').toLowerCase().includes(q);
    const catOk = (p) => !f.cat || storeById[p.store_id].category === f.cat || p.category === f.cat;

    let ps = allProds.filter((p) => inRange(p) && catOk(p) && (!q || has(p.name) || has(p.description) || has(p.category)));
    let ss = stores.filter((s) => {
      if (f.cat && s.category !== f.cat && !allProds.some((p) => p.store_id === s.id && p.category === f.cat)) return false;
      const storeText = !q || [s.name, s.city, s.category, s.description].some(has);
      const hasRange = !priceOn || allProds.some((p) => p.store_id === s.id && inRange(p));
      const hasMatch = ps.some((p) => p.store_id === s.id);
      return (storeText && hasRange) || hasMatch;
    });
    const low = (id) => { const m = allProds.filter((p) => p.store_id === id); return m.length ? Math.min(...m.map((p) => p.price)) : null; };
    if (f.sort === 'name') { ps.sort((a, b) => a.name.localeCompare(b.name, 'es')); }
    else {
      const dir = f.sort === 'asc' ? 1 : -1;
      ps.sort((a, b) => (a.price - b.price) * dir);
      ss.sort((a, b) => {
        const x = low(a.id), y = low(b.id);
        if (x === null) return 1; if (y === null) return -1;
        return (x - y) * dir;
      });
    }
    return { ss, ps, priceOn, q, low };
  };

  const draw = () => {
    const { ss, ps, priceOn, q, low } = compute();
    $('#tabs').innerHTML =
      `<button type="button" role="tab" data-view="tiendas" aria-selected="${f.view === 'tiendas'}">Tiendas (${ss.length})</button>` +
      `<button type="button" role="tab" data-view="productos" aria-selected="${f.view === 'productos'}">Productos (${ps.length})</button>`;
    const emptyMsg = '<div class="empty"><h3>No encontramos resultados</h3><p>Probá con otra palabra, otro rubro o ampliá el rango de precio.</p></div>';
    if (f.view === 'tiendas') {
      $('#results').innerHTML = ss.length ? `<div class="scards">${ss.map((s) => {
        const l = low(s.id);
        const hits = (q || priceOn) ? ps.filter((p) => p.store_id === s.id).slice(0, 3) : [];
        return `<a class="scard" href="#/tienda/${esc(s.id)}">
          <span class="scard-name">${esc(s.name)}</span>
          <span class="chip tiny">${esc(s.category || 'Tienda')}</span>
          <span class="tag">${esc(s.address)}, ${esc(s.city)}</span>
          ${l !== null ? `<span class="tag">Desde <span class="from">${money(l)}</span></span>` : ''}
          ${hits.length ? `<span class="hits">${hits.map((p) => `<span class="hit"><span>${esc(p.name)}</span><strong>${money(p.price)}</strong></span>`).join('')}</span>` : ''}
        </a>`;
      }).join('')}</div>` : emptyMsg;
    } else {
      $('#results').innerHTML = ps.length ? `<div class="products">${ps.slice(0, 120).map((p) => {
        const img = productImage(p.image_path), st = storeById[p.store_id];
        return `<article class="product"><div class="img">${img ? `<img src="${esc(img)}" alt="${esc(p.name)}" loading="lazy">` : 'Sin foto'}</div>
          <div class="body"><h3>${esc(p.name)}</h3><span class="price">${money(p.price)}</span>
          <span class="tag">${esc(st.name)} · ${esc(st.city)}</span>
          <a class="btn small" href="#/tienda/${esc(st.id)}">Ver en la tienda</a></div></article>`;
      }).join('')}</div>` : emptyMsg;
    }
  };
  drawChips(); draw();

  $app.oninput = (e) => {
    if (e.target.id === 'q') f.q = e.target.value;
    else if (e.target.id === 'min') f.min = e.target.value;
    else if (e.target.id === 'max') f.max = e.target.value;
    else return;
    draw();
  };
  $app.onchange = (e) => { if (e.target.id === 'sort') { f.sort = e.target.value; draw(); } };
  $app.onclick = (e) => {
    const chip = e.target.closest('[data-cat]');
    if (chip) { f.cat = chip.dataset.cat; drawChips(); draw(); return; }
    const tab = e.target.closest('[data-view]');
    if (tab) { f.view = tab.dataset.view; draw(); return; }
    if (e.target.closest('#clear')) {
      Object.assign(f, { q: '', cat: '', min: '', max: '', sort: 'name' });
      $('#q').value = ''; $('#min').value = ''; $('#max').value = ''; $('#sort').value = 'name';
      drawChips(); draw();
    }
  };
};

/* ---------- Barberías ---------- */
views.barberias = async () => {
  const { data: shops, error } = await sb.from('stores').select('id,name,description,city,address,phone')
    .eq('status', 'approved').eq('category', 'Barbería').order('name');
  if (error) throw error;
  let prods = [];
  if (shops.length) {
    const r = await sb.from('products').select('store_id,name,price').in('store_id', shops.map((s) => s.id)).eq('active', true).order('price');
    prods = r.data || [];
  }

  $app.innerHTML = `
  <h1 class="page-title">Barberías</h1>
  <p class="muted">Cortes, barba y cuidado personal. Mirá los servicios, los precios y dónde queda cada barbería.</p>
  <div class="toolbar card"><div class="field" style="margin:0"><label for="q">Buscar barbería</label>
    <div class="inputico">${ico('search')}<input id="q" type="search" placeholder="Nombre o ciudad" autocomplete="off"></div></div></div>
  <div id="results"></div>`;

  const draw = () => {
    const q = $('#q').value.trim().toLowerCase();
    const list = shops.filter((s) => !q || [s.name, s.city, s.address].some((x) => String(x || '').toLowerCase().includes(q)));
    $('#results').innerHTML = list.length ? `<div class="scards">${list.map((s) => {
      const sv = prods.filter((p) => p.store_id === s.id).slice(0, 6);
      return `<div class="scard"><span class="scard-name">${esc(s.name)}</span>
        <span class="tag">${esc(s.address)}, ${esc(s.city)}${s.phone ? ' · ' + esc(s.phone) : ''}</span>
        ${s.description ? `<span>${esc(s.description)}</span>` : ''}
        <ul class="services">${sv.map((p) => `<li><span>${esc(p.name)}</span><strong>${money(p.price)}</strong></li>`).join('') || '<li class="muted">Todavía no cargó servicios.</li>'}</ul>
        <a class="btn small" href="#/tienda/${esc(s.id)}">Ver servicios y precios</a></div>`;
    }).join('')}</div>` : `<div class="empty"><h3>Todavía no hay barberías</h3><p>¿Tenés una? Creá tu cuenta como Empresa o Emprendedor y elegí el rubro “Barbería”.</p></div>`;
  };
  draw();
  $app.oninput = (e) => { if (e.target.id === 'q') draw(); };
};

/* ---------- Tienda y catálogo ---------- */
views.tienda = async (id) => {
  const { data: st, error } = await sb.from('stores').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  if (!st) { $app.innerHTML = '<div class="empty"><h2>Esta tienda no está disponible</h2><a class="btn" href="#/inicio">Volver al inicio</a></div>'; return; }
  const { data: prods, error: e2 } = await sb.from('products').select('*').eq('store_id', id).eq('active', true).order('name');
  if (e2) throw e2;

  const ig = safeInstagram(st.instagram), web = safeWeb(st.web);
  const own = S.myStore && S.myStore.id === st.id;
  const canBuy = st.status === 'approved' && st.mp_connected && !own;

  $app.innerHTML = `
  <p><a href="#/inicio">← Volver a las tiendas</a></p>
  <div class="between"><h1 style="font-size:clamp(1.8rem,5vw,2.6rem)">${esc(st.name)}</h1>${st.status !== 'approved' ? badge(st.status) : ''}</div>
  <p class="muted">${esc(st.category || 'Tienda')} · ${st.kind === 'empresa' ? 'Empresa' : 'Emprendedor independiente'}</p>
  ${st.description ? `<p>${esc(st.description)}</p>` : ''}
  ${!st.mp_connected ? '<div class="notice">Esta tienda todavía no habilitó los pagos en la web. Podés ver su catálogo y visitarla.</div>' : ''}
  <div class="info-box">
    <div class="card"><h3>Dónde queda</h3>
      <p>${esc(st.address)}, ${esc(st.city)}</p>
      ${st.phone ? `<p>Teléfono: ${esc(st.phone)}</p>` : ''}
      ${ig ? `<p>Instagram: <a href="https://instagram.com/${esc(ig)}" target="_blank" rel="noopener noreferrer">@${esc(ig)}</a></p>` : ''}
      ${web ? `<p>Web: <a href="${esc(web)}" target="_blank" rel="noopener noreferrer">${esc(web)}</a></p>` : ''}
      <div class="minimap" id="map" role="application" aria-label="Ubicación de la tienda"></div></div>
    <div class="card"><h3>Envíos y retiro</h3>
      <p class="hint">Lo define y lo gestiona la tienda, no Talle Fino.</p>
      <p><strong>Envío:</strong> ${esc(st.shipping_info || 'No informado. Consultá con la tienda.')}</p>
      <p><strong>Retiro en el local:</strong> ${esc(st.pickup_info || 'No informado. Consultá con la tienda.')}</p></div>
  </div>
  <h2>${st.category === 'Barbería' ? 'Servicios y productos' : 'Catálogo'}</h2>
  <div class="products">${(prods || []).map((p) => {
    const img = productImage(p.image_path);
    return `<article class="product">
      <div class="img">${img ? `<img src="${esc(img)}" alt="${esc(p.name)}" loading="lazy">` : 'Sin foto'}</div>
      <div class="body"><h3>${esc(p.name)}</h3>
        ${p.description ? `<p class="hint">${esc(p.description)}</p>` : ''}
        <span class="price">${money(p.price)}</span>
        <span class="tag">${p.stock > 0 ? 'Stock: ' + p.stock : 'Sin stock'}</span>
        <button class="btn small" data-add="${esc(p.id)}" ${canBuy && p.stock > 0 ? '' : 'disabled'}>Agregar al carrito</button>
      </div></article>`;
  }).join('') || '<div class="empty">Esta tienda todavía no cargó productos.</div>'}</div>`;

  S.map = newMap($('#map'), [st.lat, st.lng], 15);
  L.marker([st.lat, st.lng]).addTo(S.map);

  $app.onclick = (e) => {
    const b = e.target.closest('[data-add]');
    if (!b) return;
    const p = prods.find((x) => x.id === b.dataset.add);
    if (!p) return;
    if (S.cart.store_id && S.cart.store_id !== st.id && S.cart.items.length) {
      if (!confirm('Tu carrito tiene productos de otra tienda. ¿Querés vaciarlo y empezar con esta?')) return;
      clearCart();
    }
    S.cart.store_id = st.id;
    const it = S.cart.items.find((i) => i.id === p.id);
    if (it) { if (it.qty >= p.stock) return toast('No hay más stock de este producto.', 'error'); it.qty += 1; }
    else S.cart.items.push({ id: p.id, name: p.name, price: Number(p.price), qty: 1, max: p.stock });
    saveCart(); toast('Agregado al carrito');
  };
};

/* ---------- Carrito y pago ---------- */
views.carrito = async () => {
  if (!S.cart.items.length) {
    $app.innerHTML = '<div class="empty"><h2>Tu carrito está vacío</h2><a class="btn" href="#/inicio">Buscar tiendas</a></div>'; return;
  }
  const { data: st } = await sb.from('stores').select('id,name,shipping_info,pickup_info,phone,address,city').eq('id', S.cart.store_id).maybeSingle();
  const total = () => S.cart.items.reduce((a, i) => a + i.price * i.qty, 0);

  const render = () => {
    $app.innerHTML = `
    <div class="card wide"><h2>Tu carrito</h2>
      <p class="muted">Tienda: <a href="#/tienda/${esc(S.cart.store_id)}">${esc(st ? st.name : '')}</a></p>
      ${S.cart.items.map((i) => `
        <div class="line"><div><strong>${esc(i.name)}</strong><br><span class="muted">${money(i.price)} c/u</span></div>
          <div class="qty"><button type="button" data-dec="${esc(i.id)}" aria-label="Quitar uno">−</button><span>${i.qty}</span><button type="button" data-inc="${esc(i.id)}" aria-label="Agregar uno">+</button></div>
          <div><strong>${money(i.price * i.qty)}</strong> <button type="button" class="btn small ghost" data-del="${esc(i.id)}">Quitar</button></div></div>`).join('')}
      <p class="between" style="margin-top:1rem"><span>Total</span><span class="price">${money(total())}</span></p>
      <fieldset><legend>¿Cómo recibís tu compra?</legend>
        <label class="check"><input type="radio" name="dm" value="retiro" checked> Retiro en el local${st && st.pickup_info ? ' — ' + esc(st.pickup_info) : ''}</label>
        <label class="check" style="margin-top:.5rem"><input type="radio" name="dm" value="envio"> Envío${st && st.shipping_info ? ' — ' + esc(st.shipping_info) : ''}</label>
        <p class="hint" style="margin-top:.6rem">El costo y la logística del envío o retiro los coordinás con la tienda; corren por su cuenta.</p>
        <div class="field"><label for="note">Nota para la tienda (dirección de entrega, horario, etc.)</label><textarea id="note" maxlength="500"></textarea></div>
      </fieldset>
      <div class="notice">Talle Fino no se hace cargo de estafas. Pagá solo desde esta web y revisá los <a href="#/terminos">términos</a>.</div>
      <button class="btn brass" id="pay" style="width:100%">Pagar con Mercado Pago</button>
    </div>`;
  };
  render();

  $app.onclick = async (e) => {
    const t = e.target;
    const find = (id) => S.cart.items.find((i) => i.id === id);
    if (t.dataset.inc) { const i = find(t.dataset.inc); if (i && i.qty < i.max) i.qty++; else toast('No hay más stock.', 'error'); saveCart(); render(); }
    else if (t.dataset.dec) { const i = find(t.dataset.dec); if (i) i.qty--; S.cart.items = S.cart.items.filter((x) => x.qty > 0); if (!S.cart.items.length) S.cart.store_id = null; saveCart(); if (!S.cart.items.length) return go('/carrito'); render(); }
    else if (t.dataset.del) { S.cart.items = S.cart.items.filter((x) => x.id !== t.dataset.del); if (!S.cart.items.length) S.cart.store_id = null; saveCart(); if (!S.cart.items.length) return go('/carrito'); render(); }
    else if (t.id === 'pay') {
      t.disabled = true; t.textContent = 'Preparando el pago…';
      const { data, error } = await sb.functions.invoke('crear-pago', {
        body: {
          items: S.cart.items.map((i) => ({ product_id: i.id, qty: i.qty })),
          delivery_method: $('input[name=dm]:checked').value,
          delivery_note: $('#note').value.trim()
        }
      });
      if (error || !data || !data.init_point) {
        toast(error ? await fnError(error) : 'No se pudo iniciar el pago.', 'error');
        t.disabled = false; t.textContent = 'Pagar con Mercado Pago'; return;
      }
      try {
        const u = new URL(data.init_point);
        if (u.protocol !== 'https:' || !/(^|\.)mercadopago\.com(\.ar)?$/.test(u.hostname)) throw new Error('url');
        location.href = u.href;
      } catch (err) { toast('Recibimos un enlace de pago inválido. No continuamos por seguridad.', 'error'); t.disabled = false; }
    }
  };
};

/* ---------- Pedidos del comprador ---------- */
function orderCard(o, forSeller) {
  return `<div class="card">
    <div class="between"><strong>Pedido ${esc(o.id.slice(0, 8))}</strong>${badge(o.status)}</div>
    <p class="muted">${dateAR(o.created_at)}${o.stores ? ' · ' + esc(o.stores.name) : ''}</p>
    ${forSeller ? `<p><strong>Comprador:</strong> ${esc(o.buyer_name || '')} · ${esc(o.buyer_email || '')}</p>` : ''}
    <p><strong>Entrega:</strong> ${o.delivery_method === 'envio' ? 'Envío' : 'Retiro en el local'}${o.delivery_note ? ' — ' + esc(o.delivery_note) : ''}</p>
    <ul>${(o.order_items || []).map((i) => `<li>${i.qty} × ${esc(i.name)} (${money(i.unit_price)})</li>`).join('')}</ul>
    <p class="between"><span>Total</span><strong>${money(o.total)}</strong></p>
    ${forSeller ? `<p class="hint">Comisión de la plataforma (${COMMISSION}%): ${money(o.fee)} · Te corresponde: ${money(o.total - o.fee)}</p>
      ${o.status === 'pagado' ? `<button class="btn small" data-deliver="${esc(o.id)}">Marcar como entregado</button>` : ''}` : ''}
  </div>`;
}

views.pedidos = async () => {
  const q = new URLSearchParams((location.hash.split('?')[1]) || '');
  const st = q.get('status') || q.get('collection_status');
  let banner = '';
  if (st === 'approved') { clearCart(); banner = '<div class="notice ok">¡Gracias por tu compra! Estamos confirmando el pago: en unos segundos tu pedido aparece como “Pagado”. Coordiná la entrega con la tienda.</div>'; }
  else if (st === 'failure' || st === 'rejected') banner = '<div class="notice error">El pago no se completó. Podés intentar de nuevo desde tu carrito.</div>';
  else if (st === 'pending' || st === 'in_process') banner = '<div class="notice">Tu pago está pendiente de acreditación.</div>';

  const { data, error } = await sb.from('orders').select('*, stores(name), order_items(*)')
    .eq('buyer_id', S.profile.id).order('created_at', { ascending: false });
  if (error) throw error;
  $app.innerHTML = `<div class="wide" style="margin:0 auto"><h2>Mis pedidos</h2>${banner}
    ${(data || []).map((o) => orderCard(o, false)).join('') || '<div class="empty">Todavía no hiciste compras.</div>'}</div>`;
};

/* ---------- Reportar ---------- */
views.reportar = async () => {
  const { data: stores } = await sb.from('stores').select('id,name').eq('status', 'approved').order('name');
  $app.innerHTML = `
  <div class="card wide"><h2>Reportar un problema</h2>
    <p class="muted">Contanos qué pasó. Revisamos cada reporte. Si fue una estafa, guardá capturas y los datos de la tienda.</p>
    <div id="msg"></div>
    <form id="f">
      <div class="field"><label for="subject">Tipo de problema</label>
        <select id="subject"><option>Estafa</option><option>Producto no recibido</option><option>Tienda falsa</option><option>Error de la web</option><option>Otro</option></select></div>
      <div class="field"><label for="store">Tienda involucrada (opcional)</label>
        <select id="store"><option value="">Ninguna / no aplica</option>${(stores || []).map((s) => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('')}</select></div>
      <div class="field"><label for="message">Descripción (mínimo 10 caracteres)</label><textarea id="message" maxlength="2000" required></textarea></div>
      <button class="btn" type="submit">Enviar reporte</button>
    </form></div>`;
  $app.onsubmit = async (e) => {
    e.preventDefault();
    const message = $('#message').value.trim();
    if (message.length < 10) { $('#msg').innerHTML = '<div class="notice error">Describí el problema con al menos 10 caracteres.</div>'; return; }
    const { error } = await sb.from('reports').insert({
      subject: $('#subject').value, store_id: $('#store').value || null, message
    });
    if (error) { $('#msg').innerHTML = `<div class="notice error">${esc(error.message)}</div>`; return; }
    $app.innerHTML = '<div class="card narrow"><h2>Reporte enviado</h2><p>Gracias. Lo vamos a revisar.</p><a class="btn" href="#/inicio">Volver al inicio</a></div>';
  };
};

/* ---------- Mi tienda (vendedor) ---------- */
views['mi-tienda'] = async () => {
  if (!isSeller()) return go('/inicio');
  await loadProfile();
  if (!S.myStore) return viewOnboarding();
  const st = S.myStore;
  if (st.status === 'pending') {
    $app.innerHTML = `<div class="card wide"><h2>${esc(st.name)} ${badge('pending')}</h2>
      <p>Recibimos tu solicitud. Estamos revisando tu identidad y documentación. Te vamos a habilitar cuando todo esté en orden.</p>
      <p class="hint">Mientras tanto no podés cargar productos.</p></div>`;
    return;
  }
  if (st.status === 'rejected') {
    $app.innerHTML = `<div class="card wide"><h2>${esc(st.name)} ${badge('rejected')}</h2>
      <p>Tu solicitud fue rechazada.</p>${st.reject_reason ? `<div class="notice error"><strong>Motivo:</strong> ${esc(st.reject_reason)}</div>` : ''}
      <p>Si creés que fue un error, usá <a href="#/reportar">Reportar un problema</a>.</p></div>`;
    return;
  }
  return viewPanel();
};

function viewOnboarding() {
  const kind = S.profile.role;
  const docs = DOCS[kind];
  let pin = null;
  $app.innerHTML = `
  <div class="card wide"><h2>Verificá tu ${kind === 'empresa' ? 'empresa' : 'emprendimiento'}</h2>
    <div class="notice">Para evitar estafas pedimos datos y documentación. Los documentos son <strong>privados</strong>: solo los ve el administrador. Tu tienda se publica cuando la aprobemos.</div>
    <div id="msg"></div>
    <form id="f" novalidate>
      <fieldset><legend>Datos de la tienda</legend>
        <div class="row two">
          <div class="field"><label for="name">Nombre comercial</label><input id="name" type="text" maxlength="80" required></div>
          <div class="field"><label for="category">Rubro principal</label><select id="category">${categoryOptions()}</select></div>
        </div>
        <div class="field"><label for="description">Descripción</label><textarea id="description" maxlength="1000"></textarea></div>
        <div class="row two">
          <div class="field"><label for="phone">Teléfono de contacto</label><input id="phone" type="tel" maxlength="30" required></div>
          <div class="field"><label for="instagram">Instagram (opcional, sin @)</label><input id="instagram" type="text" maxlength="30"></div>
        </div>
        <div class="field"><label for="web">Sitio web (opcional, con https://)</label><input id="web" type="text" maxlength="200"></div>
      </fieldset>
      <fieldset><legend>Datos legales</legend>
        <div class="row two">
          <div class="field"><label for="legal">${kind === 'empresa' ? 'Razón social' : 'Nombre y apellido (como figura en el DNI)'}</label><input id="legal" type="text" maxlength="150" required></div>
          <div class="field"><label for="cuit">CUIT / CUIL (11 números)</label><input id="cuit" type="text" inputmode="numeric" maxlength="13" required></div>
        </div>
      </fieldset>
      <fieldset><legend>Ubicación del local</legend>
        <div class="row two">
          <div class="field"><label for="address">Dirección (calle y número)</label><input id="address" type="text" maxlength="200" required></div>
          <div class="field"><label for="city">Ciudad</label><input id="city" type="text" maxlength="80" required></div>
        </div>
        <p class="hint">Tocá el mapa para marcar el lugar exacto de tu local.</p>
        <button type="button" class="btn ghost small" id="gps">Usar mi ubicación actual</button>
        <div class="minimap" id="map" style="margin-top:.6rem" role="application" aria-label="Elegí la ubicación"></div>
        <p class="hint" id="pinlabel">Todavía no marcaste el lugar.</p>
      </fieldset>
      <fieldset><legend>Envíos y retiro (lo gestionás vos)</legend>
        <div class="field"><label for="shipping">¿Hacés envíos? ¿Cómo y a dónde?</label><textarea id="shipping" maxlength="500"></textarea></div>
        <div class="field"><label for="pickup">¿Se puede retirar en el local? ¿En qué horarios?</label><textarea id="pickup" maxlength="500"></textarea></div>
      </fieldset>
      <fieldset><legend>Documentación (JPG, PNG o PDF, máx. 5 MB)</legend>
        ${docs.map(([k, label]) => `<div class="field"><label for="doc_${k}">${esc(label)}</label><input id="doc_${k}" type="file" accept="image/jpeg,image/png,application/pdf" required></div>`).join('')}
      </fieldset>
      <label class="check"><input type="checkbox" id="decl"><span>Declaro bajo juramento que los datos y documentos son verdaderos y míos. Entiendo que Talle Fino cobra ${COMMISSION}% por venta y que el envío o retiro corre por mi cuenta.</span></label>
      <button class="btn" type="submit" style="margin-top:1rem;width:100%">Enviar para revisión</button>
    </form></div>`;

  S.map = newMap($('#map'), cfg.DEFAULT_CENTER || [-24.78, -65.42], 12);
  let marker = null;
  const setPin = (lat, lng) => {
    pin = [lat, lng];
    if (marker) marker.setLatLng(pin); else marker = L.marker(pin).addTo(S.map);
    $('#pinlabel').textContent = 'Ubicación marcada ✓';
  };
  S.map.on('click', (e) => setPin(e.latlng.lat, e.latlng.lng));

  $app.onclick = (e) => {
    if (e.target.id === 'gps') {
      if (!navigator.geolocation) return toast('Tu navegador no permite usar la ubicación.', 'error');
      navigator.geolocation.getCurrentPosition((p) => { setPin(p.coords.latitude, p.coords.longitude); S.map.setView(pin, 16); },
        () => toast('No pudimos obtener tu ubicación.', 'error'));
    }
  };

  $app.onsubmit = async (e) => {
    e.preventDefault();
    const msg = $('#msg'), fail = (t) => { msg.innerHTML = `<div class="notice error">${esc(t)}</div>`; msg.scrollIntoView({ behavior: 'smooth' }); };
    const v = (id) => $('#' + id).value.trim();
    if (v('name').length < 2) return fail('Escribí el nombre comercial.');
    if (v('phone').length < 6) return fail('Ingresá un teléfono de contacto.');
    if (v('legal').length < 2) return fail('Completá el nombre legal.');
    if (!cuitOk(v('cuit'))) return fail('El CUIT/CUIL no es válido. Revisá los 11 números.');
    if (!v('address') || !v('city')) return fail('Completá la dirección y la ciudad.');
    if (!pin) return fail('Marcá la ubicación de tu local en el mapa.');
    if (v('web') && !safeWeb(v('web'))) return fail('El sitio web debe empezar con https://');
    if (v('instagram') && !safeInstagram(v('instagram'))) return fail('El usuario de Instagram no es válido.');
    if (!$('#decl').checked) return fail('Tenés que aceptar la declaración jurada.');
    const files = {};
    for (const [k, label] of docs) {
      const f = $('#doc_' + k).files[0];
      if (!f) return fail('Falta subir: ' + label);
      if (!fileExt(f)) return fail('Formato no permitido en: ' + label);
      if (f.size > 5 * 1024 * 1024) return fail('El archivo supera 5 MB: ' + label);
      files[k] = f;
    }
    const btn = $('button[type=submit]'); btn.disabled = true; btn.textContent = 'Subiendo documentos…';
    try {
      const paths = {};
      for (const [k, f] of Object.entries(files)) {
        const path = `${S.profile.id}/${k}-${crypto.randomUUID()}.${fileExt(f)}`;
        const { error } = await sb.storage.from('store-docs').upload(path, f, { contentType: f.type, upsert: false });
        if (error) throw error;
        paths[k] = path;
      }
      const { data: st, error: e1 } = await sb.from('stores').insert({
        owner_id: S.profile.id, kind, name: v('name'), description: v('description') || null, category: v('category'),
        phone: v('phone'), address: v('address'), city: v('city'), lat: pin[0], lng: pin[1],
        instagram: v('instagram').replace(/^@/, '') || null, web: v('web') || null,
        shipping_info: v('shipping') || null, pickup_info: v('pickup') || null
      }).select('id').single();
      if (e1) throw e1;
      const { error: e2 } = await sb.from('store_private').insert({
        store_id: st.id, legal_name: v('legal'), tax_id: v('cuit').replace(/\D/g, ''), doc_paths: paths
      });
      if (e2) {
        await sb.from('stores').delete().eq('id', st.id).then(() => {}, () => {});
        throw e2;
      }
      toast('Solicitud enviada. Te avisamos cuando la revisemos.');
      S.myStore = null; go('/mi-tienda');
    } catch (err) {
      console.error(err);
      const m = String(err.message || '');
      fail(m.includes('tax_id') || m.includes('duplicate') ? 'Ese CUIT/CUIL ya está registrado en otra tienda.' : 'No pudimos enviar la solicitud: ' + m);
      btn.disabled = false; btn.textContent = 'Enviar para revisión';
    }
  };
}

async function viewPanel() {
  const st = S.myStore;
  const [{ data: prods }, { data: orders }] = await Promise.all([
    sb.from('products').select('*').eq('store_id', st.id).order('created_at', { ascending: false }),
    sb.from('orders').select('*, order_items(*)').eq('store_id', st.id).order('created_at', { ascending: false })
  ]);
  const byId = Object.fromEntries((prods || []).map((p) => [p.id, p]));
  let editing = null;

  const render = () => {
    const p = editing ? byId[editing] : null;
    $app.innerHTML = `
    <div class="between"><h1 style="font-size:clamp(1.8rem,5vw,2.6rem)">${esc(st.name)}</h1>${badge('approved')}</div>
    <div class="card" id="mp">
      <h3>Cobros con Mercado Pago</h3>
      ${st.mp_connected
        ? '<p>✓ Tu cuenta de Mercado Pago está conectada. Ya podés recibir pagos.</p>'
        : `<p>Para vender necesitás conectar tu cuenta de Mercado Pago. El dinero va directo a tu cuenta; Talle Fino retiene ${COMMISSION}% automáticamente.</p><button class="btn brass" id="connect">Conectar Mercado Pago</button>`}
    </div>
    <div class="card"><h3>${p ? 'Editar producto' : 'Nuevo producto'}</h3>
      ${st.category === 'Barbería' ? '<div class="notice">Cargá tus <strong>servicios</strong> como productos (por ejemplo: Corte clásico, Perfilado de barba). En “Stock” poné cuántos turnos o cupos tenés disponibles.</div>' : ''}
      <form id="pf" novalidate>
        <div class="row two">
          <div class="field"><label for="pname">Nombre</label><input id="pname" type="text" maxlength="120" value="${esc(p ? p.name : '')}" required></div>
          <div class="field"><label for="pcat">Categoría</label><select id="pcat">${categoryOptions(p ? p.category : '')}</select></div>
        </div>
        <div class="field"><label for="pdesc">Descripción</label><textarea id="pdesc" maxlength="1000">${esc(p ? p.description : '')}</textarea></div>
        <div class="row two">
          <div class="field"><label for="pprice">Precio (ARS)</label><input id="pprice" type="number" min="1" step="0.01" value="${p ? esc(p.price) : ''}" required></div>
          <div class="field"><label for="pstock">Stock</label><input id="pstock" type="number" min="0" step="1" value="${p ? esc(p.stock) : '1'}" required></div>
        </div>
        <div class="field"><label for="pimg">Foto (JPG, PNG o WebP, máx. 2 MB)${p && p.image_path ? ' — dejá vacío para conservar la actual' : ''}</label><input id="pimg" type="file" accept="image/jpeg,image/png,image/webp"></div>
        <label class="check"><input type="checkbox" id="pactive" ${!p || p.active ? 'checked' : ''}> Visible en el catálogo</label>
        <div class="actions" style="margin-top:1rem"><button class="btn" type="submit">${p ? 'Guardar cambios' : 'Publicar producto'}</button>${p ? '<button type="button" class="btn ghost" id="cancel">Cancelar</button>' : ''}</div>
      </form></div>
    <h2 style="margin-top:1.5rem">Tus productos</h2>
    <div class="products">${(prods || []).map((x) => {
      const img = productImage(x.image_path);
      return `<article class="product"><div class="img">${img ? `<img src="${esc(img)}" alt="${esc(x.name)}" loading="lazy">` : 'Sin foto'}</div>
        <div class="body"><h3>${esc(x.name)}</h3><span class="price">${money(x.price)}</span>
        <span class="tag">Stock: ${x.stock} ${x.active ? '' : '· Oculto'}</span>
        <div class="actions"><button class="btn small ghost" data-edit="${esc(x.id)}">Editar</button><button class="btn small danger" data-delp="${esc(x.id)}">Borrar</button></div></div></article>`;
    }).join('') || '<div class="empty">Todavía no cargaste productos.</div>'}</div>
    <div class="card" style="margin-top:1.5rem"><h3>Datos de la tienda</h3>
      <form id="sf"><div class="field"><label for="sdesc">Descripción</label><textarea id="sdesc" maxlength="1000">${esc(st.description || '')}</textarea></div>
        <div class="row two"><div class="field"><label for="sphone">Teléfono</label><input id="sphone" type="tel" maxlength="30" value="${esc(st.phone || '')}"></div>
        <div class="field"><label for="sig">Instagram (sin @)</label><input id="sig" type="text" maxlength="30" value="${esc(st.instagram || '')}"></div></div>
        <div class="field"><label for="sweb">Sitio web (https://)</label><input id="sweb" type="text" maxlength="200" value="${esc(st.web || '')}"></div>
        <div class="field"><label for="sship">Envíos</label><textarea id="sship" maxlength="500">${esc(st.shipping_info || '')}</textarea></div>
        <div class="field"><label for="spick">Retiro en el local</label><textarea id="spick" maxlength="500">${esc(st.pickup_info || '')}</textarea></div>
        <p class="hint">Para cambiar nombre o dirección, tu tienda vuelve a revisión. Escribinos desde “Reportar”.</p>
        <button class="btn" type="submit">Guardar datos</button></form></div>
    <h2 style="margin-top:1.5rem">Pedidos recibidos</h2>
    ${(orders || []).map((o) => orderCard(o, true)).join('') || '<div class="empty">Todavía no recibiste pedidos.</div>'}`;
  };
  render();

  $app.onclick = async (e) => {
    const t = e.target;
    if (t.id === 'connect') {
      t.disabled = true;
      const { data: state, error } = await sb.rpc('start_mp_connect');
      if (error) { toast(error.message, 'error'); t.disabled = false; return; }
      const redirect = encodeURIComponent(cfg.SUPABASE_URL + '/functions/v1/mp-callback');
      location.href = `https://auth.mercadopago.com.ar/authorization?client_id=${encodeURIComponent(cfg.MP_CLIENT_ID)}&response_type=code&platform_id=mp&state=${encodeURIComponent(state)}&redirect_uri=${redirect}`;
    } else if (t.dataset.edit) { editing = t.dataset.edit; render(); window.scrollTo(0, 0); }
    else if (t.id === 'cancel') { editing = null; render(); }
    else if (t.dataset.delp) {
      if (!confirm('¿Borrar este producto? No se puede deshacer.')) return;
      const p = byId[t.dataset.delp];
      const { error } = await sb.from('products').delete().eq('id', t.dataset.delp);
      if (error) return toast(error.message, 'error');
      if (p && p.image_path) await sb.storage.from('product-images').remove([p.image_path]);
      toast('Producto borrado'); S.myStore = st; views['mi-tienda']();
    } else if (t.dataset.deliver) {
      const { error } = await sb.rpc('mark_delivered', { p_order: t.dataset.deliver });
      if (error) return toast(error.message, 'error');
      toast('Pedido marcado como entregado'); views['mi-tienda']();
    }
  };

  $app.onsubmit = async (e) => {
    e.preventDefault();
    if (e.target.id === 'pf') {
      const name = $('#pname').value.trim(), price = Number($('#pprice').value), stock = parseInt($('#pstock').value, 10);
      if (name.length < 2) return toast('Escribí el nombre del producto.', 'error');
      if (!(price > 0)) return toast('El precio debe ser mayor a 0.', 'error');
      if (!(stock >= 0)) return toast('El stock no es válido.', 'error');
      const file = $('#pimg').files[0];
      let image_path = editing && byId[editing] ? byId[editing].image_path : null;
      if (file) {
        const ext = fileExt(file);
        if (!ext || ext === 'pdf') return toast('La foto debe ser JPG, PNG o WebP.', 'error');
        if (file.size > 2 * 1024 * 1024) return toast('La foto supera 2 MB.', 'error');
        const path = `${S.profile.id}/${crypto.randomUUID()}.${ext}`;
        const { error: ue } = await sb.storage.from('product-images').upload(path, file, { contentType: file.type });
        if (ue) return toast('No se pudo subir la foto: ' + ue.message, 'error');
        if (image_path) await sb.storage.from('product-images').remove([image_path]);
        image_path = path;
      }
      const row = { name, description: $('#pdesc').value.trim() || null, category: $('#pcat').value, price, stock, image_path, active: $('#pactive').checked };
      const q = editing ? sb.from('products').update(row).eq('id', editing) : sb.from('products').insert({ ...row, store_id: st.id });
      const { error } = await q;
      if (error) return toast(error.message, 'error');
      toast(editing ? 'Cambios guardados' : 'Producto publicado');
      editing = null; views['mi-tienda']();
    } else if (e.target.id === 'sf') {
      const web = $('#sweb').value.trim(), ig = $('#sig').value.trim().replace(/^@/, '');
      if (web && !safeWeb(web)) return toast('El sitio web debe empezar con https://', 'error');
      if (ig && !safeInstagram(ig)) return toast('El usuario de Instagram no es válido.', 'error');
      const { error } = await sb.from('stores').update({
        description: $('#sdesc').value.trim() || null, phone: $('#sphone').value.trim() || null,
        instagram: ig || null, web: web || null,
        shipping_info: $('#sship').value.trim() || null, pickup_info: $('#spick').value.trim() || null
      }).eq('id', st.id);
      if (error) return toast(error.message, 'error');
      toast('Datos guardados'); views['mi-tienda']();
    }
  };
}

/* ---------- Admin ---------- */
views.admin = async () => {
  if (!isAdmin()) return go('/inicio');
  let tab = 'tiendas';

  const render = async () => {
    let body = '';
    if (tab === 'tiendas') {
      const { data, error } = await sb.from('stores').select('*, profiles(email,full_name), store_private(*)').order('created_at', { ascending: false });
      if (error) throw error;
      const order = { pending: 0, rejected: 1, approved: 2 };
      (data || []).sort((a, b) => order[a.status] - order[b.status]);
      body = (data || []).map((s) => {
        const sp = Array.isArray(s.store_private) ? s.store_private[0] : s.store_private;
        return `<div class="card"><div class="between"><strong>${esc(s.name)}</strong>${badge(s.status)}</div>
          <p class="muted">${s.kind === 'empresa' ? 'Empresa' : 'Independiente'} · ${esc(s.category || '')} · ${esc(s.address)}, ${esc(s.city)}</p>
          <p>Titular: ${esc(s.profiles ? s.profiles.full_name : '')} (${esc(s.profiles ? s.profiles.email : '')}) · Tel: ${esc(s.phone || '')}</p>
          ${sp ? `<p><strong>Nombre legal:</strong> ${esc(sp.legal_name)} · <strong>CUIT/CUIL:</strong> ${esc(sp.tax_id)}</p>
          <div class="docs">${Object.entries(sp.doc_paths || {}).map(([k, p]) => `<button class="btn small ghost" data-doc="${esc(p)}">Ver ${esc(k.replace('_', ' '))}</button>`).join('')}</div>` : '<p class="hint">Sin datos privados.</p>'}
          <p class="hint">Mapa: <a href="https://www.openstreetmap.org/?mlat=${esc(s.lat)}&mlon=${esc(s.lng)}#map=17/${esc(s.lat)}/${esc(s.lng)}" target="_blank" rel="noopener noreferrer">ver ubicación</a> · MP conectado: ${s.mp_connected ? 'sí' : 'no'}</p>
          <div class="actions">
            ${s.status !== 'approved' ? `<button class="btn small" data-approve="${esc(s.id)}">Aprobar</button>` : ''}
            ${s.status !== 'rejected' ? `<button class="btn small danger" data-reject="${esc(s.id)}">Rechazar</button>` : ''}
            ${s.status === 'approved' ? `<button class="btn small ghost" data-suspend="${esc(s.id)}">Suspender</button>` : ''}
          </div></div>`;
      }).join('') || '<div class="empty">No hay tiendas.</div>';
    } else if (tab === 'reportes') {
      const { data, error } = await sb.from('reports').select('*, profiles(email,full_name), stores(name)').order('created_at', { ascending: false });
      if (error) throw error;
      body = (data || []).map((r) => `<div class="card"><div class="between"><strong>${esc(r.subject)}</strong>${badge(r.status)}</div>
        <p class="muted">${dateAR(r.created_at)} · ${esc(r.profiles ? r.profiles.email : 'usuario eliminado')}${r.stores ? ' · Tienda: ' + esc(r.stores.name) : ''}</p>
        <p>${esc(r.message)}</p>
        ${r.status === 'abierto' ? `<button class="btn small" data-resolve="${esc(r.id)}">Marcar como resuelto</button>` : ''}</div>`).join('') || '<div class="empty">No hay reportes.</div>';
    } else {
      const { data, error } = await sb.from('orders').select('*, stores(name)').in('status', ['pagado', 'entregado']).order('created_at', { ascending: false });
      if (error) throw error;
      const tot = (data || []).reduce((a, o) => a + Number(o.total), 0), fee = (data || []).reduce((a, o) => a + Number(o.fee), 0);
      body = `<div class="card"><h3>Resumen</h3><p>Ventas pagadas: <strong>${(data || []).length}</strong></p><p>Volumen total: <strong>${money(tot)}</strong></p><p>Tu comisión acumulada: <strong>${money(fee)}</strong></p></div>` +
        (data || []).map((o) => `<div class="card"><div class="between"><strong>${esc(o.stores ? o.stores.name : '')}</strong>${badge(o.status)}</div><p class="muted">${dateAR(o.created_at)}</p><p>Total ${money(o.total)} · Comisión ${money(o.fee)}</p></div>`).join('');
    }
    $app.innerHTML = `<h2>Panel de administración</h2>
      <p class="hint">Para ver y editar toda la base de datos usá el panel de Supabase (Table Editor).</p>
      <div class="tabs" role="tablist">${[['tiendas', 'Tiendas'], ['reportes', 'Reportes'], ['ventas', 'Ventas']].map(([k, l]) => `<button role="tab" data-tab="${k}" aria-selected="${tab === k}">${l}</button>`).join('')}</div>${body}`;
  };
  await render();

  $app.onclick = async (e) => {
    const t = e.target;
    const run = async (fn, okMsg) => { const { error } = await fn; if (error) return toast(error.message, 'error'); toast(okMsg); await render(); };
    if (t.dataset.tab) { tab = t.dataset.tab; await render(); }
    else if (t.dataset.doc) {
      const { data, error } = await sb.storage.from('store-docs').createSignedUrl(t.dataset.doc, 300);
      if (error) return toast(error.message, 'error');
      window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
    }
    else if (t.dataset.approve) await run(sb.rpc('admin_set_store_status', { p_store: t.dataset.approve, p_status: 'approved' }), 'Tienda aprobada');
    else if (t.dataset.reject) {
      const reason = prompt('Motivo del rechazo (lo va a ver el vendedor):');
      if (reason === null) return;
      await run(sb.rpc('admin_set_store_status', { p_store: t.dataset.reject, p_status: 'rejected', p_reason: reason }), 'Tienda rechazada');
    }
    else if (t.dataset.suspend) await run(sb.rpc('admin_set_store_status', { p_store: t.dataset.suspend, p_status: 'pending' }), 'Tienda suspendida (vuelve a revisión)');
    else if (t.dataset.resolve) await run(sb.from('reports').update({ status: 'resuelto' }).eq('id', t.dataset.resolve), 'Reporte resuelto');
  };
};

/* ---------- Arranque ---------- */
async function boot() {
  const { data } = await sb.auth.getSession();
  S.session = data.session;
  sb.auth.onAuthStateChange((ev, session) => { S.session = session; if (ev === 'SIGNED_OUT') { S.profile = null; S.myStore = null; } });
  if (S.session) await loadProfile();
  window.addEventListener('hashchange', route);
  route();
}
boot();
})();
