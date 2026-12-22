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
  cart: loadCart(), map: null, markers: null, pos: null,
  navStack: [], isBack: false, curKey: '', trackScroll: false, scrollY: {}, settings: {}
};

/* ---------- Utilidades ---------- */
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (n) => new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(Number(n || 0));
const dateAR = (d) => new Date(d).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' });
const isSeller = () => S.profile && (S.profile.role === 'empresa' || S.profile.role === 'independiente');
const isAdmin = () => S.profile && S.profile.role === 'admin';
const $ = (sel, root = document) => root.querySelector(sel);

const LIB = window.TF_LIB;
const ico = LIB.ico;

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
  const bump = n > (S.lastCount || 0); S.lastCount = n;
  const cur = (location.hash.slice(1) || '/inicio').split('?')[0].split('/').filter(Boolean)[0] || 'inicio';
  const link = (name, label) => `<a href="#/${name}"${cur === name ? ' aria-current="page"' : ''}>${label}</a>`;
  if (S.session && S.profile) {
    let html = link('inicio', 'Inicio') + link('tiendas', 'Tiendas') + link('mapa', 'Mapa') + link('barberias', 'Barberías') + link('ranking', 'Ranking');
    if (S.profile.role === 'comprador') html += link('pedidos', 'Mis pedidos');
    if (isSeller()) html += link('mi-tienda', 'Mi tienda');
    if (isAdmin()) html += link('admin', 'Admin');
    html += link('carrito', 'Carrito' + (n ? ` (${n})` : ''));
    html += link('reportar', 'Reportar');
    html += '<button type="button" class="link" id="btn-logout">Salir</button>';
    $nav.innerHTML = html;
    const tl = (name, label, icon) => `<a href="#/${name}"${cur === name ? ' aria-current="page"' : ''}>${ico(icon)}<span>${label}</span>${name === 'carrito' && n ? `<b class="nbadge${bump ? ' bump' : ''}">${n}</b>` : ''}</a>`;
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
  const key = location.hash || '#/inicio';
  const stk = S.navStack;
  if (stk.length >= 2 && stk[stk.length - 2] === key) { stk.pop(); S.isBack = true; }
  else { if (stk[stk.length - 1] !== key) stk.push(key); S.isBack = false; }
  if (stk.length > 60) stk.shift();
  S.trackScroll = false; S.curKey = key;
  const raw = (location.hash.slice(1) || '/inicio');
  const [pathPart] = raw.split('?');
  const parts = pathPart.split('/').filter(Boolean);
  const name = parts[0] || 'inicio';
  const arg = parts[1];
  const open = ['login', 'registro', 'terminos', 'ayuda'];

  if (S.session && !S.profile) await loadProfile();
  renderNav();
  if (!S.session || !S.profile) {
    if (!open.includes(name)) return go('/login');
  } else if (name === 'login' || name === 'registro') {
    return go('/inicio');
  }

  const view = views[name];
  $app.innerHTML = '<div class="skeleton-wrap"><div class="skeleton h"></div><div class="skeleton"></div><div class="skeleton"></div></div>';
  try {
    if (!view) $app.innerHTML = '<div class="empty"><h2>Página no encontrada</h2><a class="btn" href="#/inicio">Ir al inicio</a></div>';
    else await view(arg);
  } catch (err) {
    console.error(err);
    $app.innerHTML = '<div class="notice error wide"><h2>Algo salió mal</h2><p>No pudimos cargar esta página. Probá de nuevo en unos segundos.</p><a class="btn" href="#/inicio">Ir al inicio</a></div>';
  }
  window.scrollTo(0, S.isBack ? (S.scrollY[key] || 0) : 0);
  S.trackScroll = true;
  initMotion();
  document.querySelectorAll('#app img').forEach((i) => { if (i.complete) i.classList.add('loaded'); });
  if (name === 'inicio' && S.profile) maybeWelcome();
}

/* ---------- Animaciones: aparecer al hacer scroll y contadores ---------- */
let io = null;
function countUp(el) {
  const to = Number(el.dataset.count || 0), t0 = performance.now(), dur = 1200;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = to.toLocaleString('es-AR'); return; }
  const step = (now) => { const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 3); el.textContent = Math.round(to * e).toLocaleString('es-AR'); if (p < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
function initMotion() {
  if (io) io.disconnect();
  const els = document.querySelectorAll('[data-reveal]');
  if (!('IntersectionObserver' in window)) { els.forEach((e) => { e.classList.add('in'); e.querySelectorAll('[data-count]').forEach(countUp); }); return; }
  io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      en.target.classList.add('in'); en.target.querySelectorAll('[data-count]').forEach(countUp); io.unobserve(en.target);
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
  els.forEach((e) => io.observe(e));
  setTimeout(() => els.forEach((e) => { if (!e.classList.contains('in')) { e.classList.add('in'); e.querySelectorAll('[data-count]').forEach(countUp); } }), 2500);   // por si el navegador no avisa
}
window.addEventListener('scroll', () => {
  document.querySelector('.top').classList.toggle('scrolled', window.scrollY > 8);
  const tt = document.getElementById('totop'); if (tt) tt.classList.toggle('show', window.scrollY > 700);
}, { passive: true });
document.getElementById('totop').addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));

/* Las imágenes aparecen con un fundido al cargar */
document.addEventListener('load', (e) => { if (e.target.tagName === 'IMG') e.target.classList.add('loaded'); }, true);
document.addEventListener('error', (e) => { if (e.target.tagName === 'IMG') e.target.classList.add('loaded'); }, true);

/* Bienvenida: se muestra una sola vez a quien entra por primera vez */
function maybeWelcome() {
  try { if (localStorage.getItem('tf_welcome_v1')) return; localStorage.setItem('tf_welcome_v1', '1'); } catch (e) { return; }
  const m = document.createElement('div'); m.className = 'modal welcome';
  m.innerHTML = `<div class="modal-box" role="dialog" aria-modal="true" aria-label="Bienvenida">
    <div class="modal-body"><img src="img/logo.svg" alt="" width="64" height="64"><h2>¡Bienvenido a Talle Fino!</h2>
      <p class="muted">Así de fácil se usa:</p>
      <ol class="wsteps"><li>${ico('search')}<span><b>Buscá</b>por rubro, producto o precio.</span></li>
        <li>${ico('pin')}<span><b>Mirá</b>si está abierta, dónde queda y qué talles hay.</span></li>
        <li>${ico('cart')}<span><b>Comprá o sacá turno</b>con Mercado Pago o online en tu barbería.</span></li></ol></div>
    <div class="modal-foot"><a class="btn ghost" href="#/ayuda" data-close>Ver ayuda</a><button type="button" class="btn" data-close>¡Empezar!</button></div></div>`;
  document.body.appendChild(m);
  const close = () => m.remove();
  m.addEventListener('click', (e) => { if (e.target === m || e.target.closest('[data-close]')) close(); });
  document.addEventListener('keydown', function esc(e) { if (e.key === 'Escape') { close(); document.removeEventListener('keydown', esc); } });
}
window.addEventListener('scroll', () => { if (S.trackScroll) S.scrollY[S.curKey] = window.scrollY; }, { passive: true });

/* =====================================================================
   VISTAS
   ===================================================================== */

/* ---------- Login ---------- */
const authArt = (t, p) => `<aside class="auth-art"><img src="img/hero.svg" alt="" width="420" height="420"><h2>${t}</h2><p>${p}</p></aside>`;
views.login = async () => {
  $app.innerHTML = `<div class="auth">${authArt('Vestite fino.<br>Comprá local.', 'Tiendas reales, precios, talles, horarios y turnos de barbería. Todo en un solo lugar.')}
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
  </div></div>`;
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
  $app.innerHTML = `<div class="auth">${authArt('Sumate a<br>Talle Fino', 'Comprá en tiendas reales o vendé tus productos. Elegí tu rol y empezá en minutos.')}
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
  </div></div>`;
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

/* ---------- Reportar ---------- */
views.reportar = async () => {
  const { data: stores } = await sb.from('stores').select('id,name').eq('status', 'approved').order('name');
  const preStore = new URLSearchParams(location.hash.split('?')[1] || '').get('store');
  $app.innerHTML = `
  <div class="card wide"><h2>Reportar un problema</h2>
    <p class="muted">Contanos qué pasó. Revisamos cada reporte. Si fue una estafa, guardá capturas y los datos de la tienda.</p>
    <div id="msg"></div>
    <form id="f">
      <div class="field"><label for="subject">Tipo de problema</label>
        <select id="subject"><option>Estafa</option><option>Producto no recibido</option><option>Tienda falsa</option><option>Error de la web</option><option>Otro</option></select></div>
      <div class="field"><label for="store">Tienda involucrada (opcional)</label>
        <select id="store"><option value="">Ninguna / no aplica</option>${(stores || []).map((s) => `<option value="${esc(s.id)}"${s.id === preStore ? ' selected' : ''}>${esc(s.name)}</option>`).join('')}</select></div>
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
  return T.viewPanel();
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
        <div class="field"><label for="whatsapp">WhatsApp (opcional, solo números con código de país)</label><input id="whatsapp" type="tel" maxlength="20" placeholder="5493875123456"><p class="hint">Argentina: 549 + código de área sin 0 + número sin 15.</p></div>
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
      <fieldset><legend>Horario de atención</legend><div id="hoursbox">${LIB.hoursEditor(null)}</div></fieldset>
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
    const hh = LIB.readHours($('#hoursbox'));
    if (hh.error) return fail(hh.error);
    const wa = v('whatsapp').replace(/\D/g, '');
    if (wa && (wa.length < 8 || wa.length > 15)) return fail('El WhatsApp no parece válido.');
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
        shipping_info: v('shipping') || null, pickup_info: v('pickup') || null,
        whatsapp: wa || null, hours: hh.hours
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
    } else if (tab === 'ajustes') {
      const [rs, rp, rst] = await Promise.all([
        sb.from('site_settings').select('key,value'),
        sb.from('promotions').select('*, stores(name)').order('created_at', { ascending: false }).limit(30),
        sb.from('stores').select('id,name').eq('status', 'approved').order('name')
      ]);
      const set = Object.fromEntries((rs.data || []).map((r) => [r.key, r.value]));
      body = `<div class="card"><h3>Instagram de Talle Fino</h3>
        <p class="hint">Aparece como ícono arriba, junto al botón de modo oscuro. Pegá el enlace del perfil (https://instagram.com/tu_usuario) o solo el usuario. Dejalo vacío para ocultarlo.</p>
        <form id="setf"><div class="field"><label for="ig">Instagram</label><input id="ig" type="text" maxlength="200" value="${esc(set.instagram_url || '')}" placeholder="https://instagram.com/lagj"></div>
        <h3>Tarifa de publicidad (tiendas destacadas)</h3>
        <p class="hint">Precio por 30 días = lo mayor entre el mínimo y (% de ventas de los últimos 30 días + % del valor del stock). Para 7 y 15 días se prorratea.</p>
        <div class="row two">
          <div class="field"><label for="pmin">Precio mínimo por 30 días ($)</label><input id="pmin" type="number" min="0" value="${esc(set.promo_min || '3000')}"></div>
          <div class="field"><label for="psales">% de las ventas de 30 días</label><input id="psales" type="number" min="0" max="100" step="0.1" value="${esc(set.promo_pct_sales || '3')}"></div>
          <div class="field"><label for="pstock">% del valor del stock</label><input id="pstock" type="number" min="0" max="100" step="0.1" value="${esc(set.promo_pct_stock || '0.5')}"></div>
        </div><button class="btn" type="submit">Guardar ajustes</button></form></div>
        <div class="card"><h3>Destacar una tienda gratis (cortesía)</h3>
        <form id="gift"><div class="row two"><div class="field"><label for="gstore">Tienda</label><select id="gstore">${(rst.data || []).map((x) => `<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('')}</select></div>
        <div class="field"><label for="gdays">Días</label><select id="gdays"><option>7</option><option>15</option><option>30</option></select></div></div>
        <button class="btn" type="submit">Destacar</button></form></div>
        <h3>Últimas promociones</h3>` +
        ((rp.data || []).map((x) => `<div class="card"><div class="between"><strong>${esc(x.stores ? x.stores.name : '')}</strong><span class="badge ${x.status === 'activa' ? 'ok' : 'warn'}">${esc(x.status)}</span></div><p class="muted">${dateAR(x.created_at)} · ${x.days} días · ${money(x.amount)}</p></div>`).join('') || '<div class="empty">Todavía no hay promociones.</div>');
    } else {
      const { data, error } = await sb.from('orders').select('*, stores(name)').in('status', ['pagado', 'entregado']).order('created_at', { ascending: false });
      if (error) throw error;
      const tot = (data || []).reduce((a, o) => a + Number(o.total), 0), fee = (data || []).reduce((a, o) => a + Number(o.fee), 0);
      body = `<div class="card"><h3>Resumen</h3><p>Ventas pagadas: <strong>${(data || []).length}</strong></p><p>Volumen total: <strong>${money(tot)}</strong></p><p>Tu comisión acumulada: <strong>${money(fee)}</strong></p></div>` +
        (data || []).map((o) => `<div class="card"><div class="between"><strong>${esc(o.stores ? o.stores.name : '')}</strong>${badge(o.status)}</div><p class="muted">${dateAR(o.created_at)}</p><p>Total ${money(o.total)} · Comisión ${money(o.fee)}</p></div>`).join('');
    }
    $app.innerHTML = `<h2>Panel de administración</h2>
      <p class="hint">Para ver y editar toda la base de datos usá el panel de Supabase (Table Editor).</p>
      <div class="tabs" role="tablist">${[['tiendas', 'Tiendas'], ['reportes', 'Reportes'], ['ventas', 'Ventas'], ['ajustes', 'Ajustes y promos']].map(([k, l]) => `<button role="tab" data-tab="${k}" aria-selected="${tab === k}">${l}</button>`).join('')}</div>${body}`;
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
  $app.onsubmit = async (e) => {
    e.preventDefault();
    if (e.target.id === 'setf') {
      let ig = $('#ig').value.trim();
      if (ig && LIB.safeInstagram(ig)) ig = 'https://instagram.com/' + ig.replace(/^@/, '');
      if (ig) { const u = LIB.safeWeb(ig); if (!u || !/(^|\.)instagram\.com$/.test(new URL(u).hostname)) return toast('El enlace tiene que ser de instagram.com', 'error'); ig = u; }
      const rows = [
        { key: 'instagram_url', value: ig },
        { key: 'promo_min', value: String(Math.max(0, Number($('#pmin').value) || 0)) },
        { key: 'promo_pct_sales', value: String(Math.max(0, Number($('#psales').value) || 0)) },
        { key: 'promo_pct_stock', value: String(Math.max(0, Number($('#pstock').value) || 0)) }
      ];
      const { error } = await sb.from('site_settings').upsert(rows.map((r) => ({ ...r, updated_at: new Date().toISOString() })));
      if (error) return toast(error.message, 'error');
      await loadSettings(); toast('Ajustes guardados'); await render();
    } else if (e.target.id === 'gift') {
      const { error } = await sb.rpc('admin_set_promotion', { p_store: $('#gstore').value, p_days: parseInt($('#gdays').value, 10) });
      if (error) return toast(error.message, 'error');
      toast('Tienda destacada'); await render();
    }
  };
};

/* ---------- Ajustes del sitio (Instagram del admin) ---------- */
async function loadSettings() {
  try {
    const { data } = await sb.from('site_settings').select('key,value');
    S.settings = Object.fromEntries((data || []).map((r) => [r.key, r.value]));
  } catch (e) { S.settings = {}; }
  const a = document.getElementById('ig-btn');
  if (!a) return;
  let url = LIB.safeWeb(S.settings.instagram_url);
  if (url) { try { if (!/(^|\.)instagram\.com$/.test(new URL(url).hostname)) url = null; } catch (e) { url = null; } }
  if (url) { a.href = url; a.innerHTML = ico('instagram'); a.hidden = false; } else { a.hidden = true; }
}

/* ---------- Conexión con las pantallas (views.js y panel.js) ---------- */
const T = {
  sb, S, cfg, $app, $, esc, money, dateAR, toast, go, views, badge, categoryOptions, CATEGORIES, COMMISSION,
  productImage, newMap, prodImg: (p, cat) => productImage(p.image_path) || LIB.catImg(p.category || cat), haversine, fnError, saveCart, clearCart, fileExt, isSeller, isAdmin,
  back: () => { if (S.navStack.length > 1) history.back(); else go('/inicio'); }
};
document.addEventListener('click', (e) => { if (e.target.closest('[data-back]')) T.back(); });
if (window.TF_VIEWS) window.TF_VIEWS(T);
if (window.TF_PANEL) window.TF_PANEL(T);

/* ---------- Arranque ---------- */
async function boot() {
  const { data } = await sb.auth.getSession();
  S.session = data.session;
  sb.auth.onAuthStateChange((ev, session) => { S.session = session; if (ev === 'SIGNED_OUT') { S.profile = null; S.myStore = null; } });
  if (S.session) await loadProfile();
  loadSettings();
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  window.addEventListener('hashchange', route);
  route();
}
boot();
})();
