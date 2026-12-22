/* =====================================================================
   TALLE FINO · pantallas públicas
   Se registra desde app.js con window.TF_VIEWS(T)
   ===================================================================== */
window.TF_VIEWS = function (T) {
'use strict';
const L = window.TF_LIB;
const { sb, S, cfg, $app, $, esc, money, dateAR, toast, go, views, badge, categoryOptions, CATEGORIES, COMMISSION,
  productImage, prodImg, newMap, haversine, fnError, saveCart, clearCart } = T;
const ico = L.ico;

const STORE_COLS = 'id,name,description,category,city,address,lat,lng,kind,mp_connected,hours,featured_until,instagram,web,phone,whatsapp';
const isFeatured = (s) => !!(s.featured_until && new Date(s.featured_until) > new Date());
const openChip = (s) => { const o = L.openStatus(s.hours); return `<span class="open ${o.state}">${esc(o.label)}</span>`; };

const cover = (cat, chips) => `<span class="cover"><img src="${esc(L.catImg(cat))}" alt="" loading="lazy">${chips || ''}</span>`;
const storeCard = (s, extra) => `<a class="scard has-cover" href="#/tienda/${esc(s.id)}">
  ${cover(s.category, isFeatured(s) ? '<span class="cover-tag">★ Destacada</span>' : '')}
  <span class="scard-body"><span class="scard-name">${esc(s.name)}</span>
  <span class="chip tiny">${esc(s.category || 'Tienda')}</span>
  ${openChip(s)}
  <span class="tag">${esc(s.address)}, ${esc(s.city)}</span>${extra || ''}</span></a>`;

const skeleton = '<div class="skeleton-wrap"><div class="skeleton h"></div><div class="skeleton"></div><div class="skeleton"></div></div>';
const emptyBox = (t, p) => `<div class="empty"><img class="empty-img" src="img/empty.svg" alt="" width="200" height="150"><h3>${esc(t)}</h3><p>${esc(p || '')}</p></div>`;
const MEDAL = ['🥇', '🥈', '🥉'];

/* ---------- Carrito: agregar ---------- */
function addToCart(p, store, size) {
  if (S.cart.store_id && S.cart.store_id !== store.id && S.cart.items.length) {
    if (!confirm('Tu carrito tiene productos de otra tienda. ¿Querés vaciarlo y empezar con esta?')) return false;
    clearCart();
  }
  const max = size ? Number((p.size_stock || {})[size] || 0) : Number(p.stock);
  if (max < 1) { toast('No hay stock.', 'error'); return false; }
  S.cart.store_id = store.id;
  const key = p.id + '|' + (size || '');
  const it = S.cart.items.find((i) => i.key === key);
  if (it) {
    if (it.qty >= max) { toast('No hay más stock de este producto.', 'error'); return false; }
    it.qty += 1; it.max = max;
  } else S.cart.items.push({ key, id: p.id, name: p.name, price: Number(p.price), qty: 1, max, size: size || null });
  saveCart(); toast('Agregado al carrito');
  return true;
}

/* ---------- Inicio ---------- */
views.inicio = async () => {
  $app.innerHTML = skeleton;
  const [r1, r2, r3, r4] = await Promise.all([
    sb.from('stores').select(STORE_COLS).eq('status', 'approved').order('created_at', { ascending: false }).limit(40),
    sb.rpc('rank_views', { p_days: 30 }),
    sb.from('products').select('id', { count: 'exact', head: true }).eq('active', true),
    sb.from('stores').select('id', { count: 'exact', head: true }).eq('status', 'approved')
  ]);
  if (r1.error) throw r1.error;
  const all = r1.data || [];
  const featured = all.filter(isFeatured).slice(0, 6);
  const top = (r2.data || []).slice(0, 5);
  const first = (S.profile.full_name || '').split(' ')[0];
  const nStores = r4.count != null ? r4.count : all.length, nProds = r3.count != null ? r3.count : 0;

  $app.innerHTML = `
  <section class="hero hero2"><div class="hero-in">
    <span class="pill">Tiendas reales de tu ciudad</span>
    <h1>Vestite fino.<br>Comprá local.</h1>
    <p>${first ? 'Hola, ' + esc(first) + '. ' : ''}Ropa, calzado, accesorios, cartas, mangas y barberías en un solo lugar. Mirá qué hay, cuánto sale, si está abierto y dónde queda.</p>
    <div class="actions">
      <a class="btn big" href="#/tiendas">${ico('grid')} Ver tiendas</a>
      <a class="btn big ghost-light" href="#/mapa">${ico('pin')} Abrir el mapa</a>
      <a class="btn big ghost-light" href="#/barberias">${ico('scissors')} Barberías</a>
      <a class="btn big ghost-light" href="#/ranking">${ico('trophy')} Ranking</a>
    </div>
    <form class="hero-search" id="hs" role="search"><div class="inputico">${ico('search')}<input id="hq" type="search" placeholder="Buscá campera, cartas, corte de pelo…" aria-label="Buscar en Talle Fino" autocomplete="off"></div><button class="btn" type="submit">Buscar</button></form>
    <p class="try">Probá con: <a href="#/tiendas?q=campera">campera</a> <a href="#/tiendas?q=zapatillas">zapatillas</a> <a href="#/tiendas?q=cartas">cartas</a> <a href="#/tiendas?q=corte">corte</a></p>
    </div>
    <img class="hero-art" src="img/hero.svg" alt="" width="520" height="520">
  </section>

  <div class="trust" data-reveal>
    <div>${ico('cart')}<span><b>Pagos seguros</b>con Mercado Pago</span></div>
    <div>${ico('star')}<span><b>Tiendas verificadas</b>revisamos sus datos</span></div>
    <div>${ico('clock')}<span><b>Abierto o cerrado</b>en tiempo real</span></div>
    <div>${ico('calendar')}<span><b>Turnos online</b>en tu barbería</span></div>
  </div>

  <section aria-label="Rubros" data-reveal><h2>Explorá por rubro</h2>
    <div class="cats">${CATEGORIES.map((c) => `<a class="cat" href="#/tiendas?cat=${encodeURIComponent(c)}"><img src="${esc(L.catImg(c))}" alt="" loading="lazy"><span>${esc(c)}</span></a>`).join('')}</div></section>

  <section class="stats" data-reveal>
    <div class="stat"><b data-count="${nStores}">0</b><span>tiendas</span></div>
    <div class="stat"><b data-count="${nProds}">0</b><span>productos y servicios</span></div>
    <div class="stat"><b data-count="${CATEGORIES.length}">0</b><span>rubros</span></div>
  </section>

  ${featured.length ? `<section aria-label="Tiendas destacadas" data-reveal><h2>Tiendas destacadas</h2><div class="scards">${featured.map((s) => storeCard(s)).join('')}</div></section>` : ''}

  ${top.length ? `<section aria-label="Lo más buscado" data-reveal><div class="between"><h2>Lo más buscado</h2><a href="#/ranking">Ver ranking completo</a></div>
    <div class="card"><ol class="rank">${top.map((r, i) => `<li><span class="pos">${MEDAL[i] || i + 1}</span><a href="#/tienda/${esc(r.store_id)}"><strong>${esc(r.name)}</strong><span class="tag">${esc(r.category || '')} · ${esc(r.city || '')}</span></a><span class="num">${r.n} visitas</span></li>`).join('')}</ol></div></section>` : ''}

  <section aria-label="Cómo usar Talle Fino" data-reveal><h2>Cómo funciona</h2>
    <div class="guide">
      <div class="card"><span class="stepnum">1</span><h3>Para comprar</h3><ol>
        <li>Buscá una tienda por rubro, producto o precio.</li>
        <li>Mirá su catálogo, elegí tu talle y fijate si está abierta.</li>
        <li>Agregá al carrito y elegí envío o retiro.</li>
        <li>Pagá con Mercado Pago y coordiná con la tienda.</li></ol></div>
      <div class="card"><span class="stepnum">2</span><h3>Para vender</h3><ol>
        <li>Creá tu cuenta como Empresa o Emprendedor independiente.</li>
        <li>Completá tus datos y subí la documentación.</li>
        <li>Cuando aprobemos tu tienda, conectá Mercado Pago.</li>
        <li>Cargá tus productos. Se cobra ${COMMISSION}% por venta.</li></ol></div>
      <div class="card"><span class="stepnum">3</span><h3>Comprá con cuidado</h3><ol>
        <li>Pagá siempre dentro de la web, nunca por fuera.</li>
        <li>Revisá la dirección y la info de envío de la tienda.</li>
        <li>Talle Fino no se hace cargo de estafas: leé los <a href="#/terminos">términos</a>.</li>
        <li>¿Algo raro? Usá <a href="#/reportar">Reportar un problema</a>.</li></ol></div>
    </div></section>

  <section class="cta" data-reveal>
    <div class="cta-text"><h2>¿Tenés una tienda o un emprendimiento?</h2>
      <p>Sumate a Talle Fino: verificamos tu tienda, la mostramos en el mapa y cobrás con Mercado Pago. Podés empezar con un solo producto.</p>
      <div class="actions"><a class="btn big" href="#/ayuda">Cómo vender</a><a class="btn big ghost-light" href="#/reportar">Tengo una consulta</a></div></div>
    <img src="img/cta.svg" alt="" width="420" height="294" loading="lazy">
  </section>

  <section aria-label="Tiendas nuevas" data-reveal><div class="between"><h2>Tiendas nuevas</h2><a href="#/tiendas">Ver todas</a></div>
    <div class="scards">${all.slice(0, 6).map((s) => storeCard(s)).join('') || emptyBox('Todavía no hay tiendas publicadas')}</div></section>`;
  $app.onsubmit = (e) => {
    if (e.target.id !== 'hs') return;
    e.preventDefault();
    const q = $('#hq').value.trim();
    go('/tiendas' + (q ? '?q=' + encodeURIComponent(q) : ''));
  };
};

/* ---------- Ayuda (preguntas frecuentes) ---------- */
views.ayuda = async () => {
  const faq = [
    ['¿Cómo me registro y qué rol elijo?', 'Tocá “Crear cuenta”. Elegí Comprador si querés comprar; Empresa si tenés un local o empresa registrada; o Emprendedor independiente si vendés por tu cuenta, aunque sea una sola prenda o producto. Tenés que leer los términos hasta el final para aceptarlos.'],
    ['¿Cómo compro?', 'Entrá a Tiendas, buscá por nombre, rubro o producto y filtrá por precio. Abrí la tienda, mirá su catálogo, elegí tu talle, agregá al carrito y pagá con Mercado Pago.'],
    ['¿Quién se encarga del envío?', 'Cada tienda. Elegís retiro en el local o envío y lo coordinás con la tienda; el costo y la logística corren por su cuenta, no por Talle Fino.'],
    ['¿Qué documentos piden para vender?', 'Empresa: DNI del responsable (frente y dorso), selfie con el DNI, constancia de ARCA, habilitación municipal y estatuto o contrato social, además del CUIT. Independiente: DNI (frente y dorso), selfie con el DNI, constancia de monotributo y comprobante de domicilio.'],
    ['¿Cuánto cobra Talle Fino?', `Una comisión del ${COMMISSION}% por cada venta realizada en la web, que se descuenta al vendedor al momento del pago. Los turnos de barbería se pagan en el local y no tienen comisión.`],
    ['¿Cómo saco un turno en una barbería?', 'Entrá a Barberías, elegí la barbería, el servicio, el día y el horario libre, y confirmá. Después lo ves en “Mis pedidos” y lo podés cancelar si no podés ir.'],
    ['¿Cómo destaco mi tienda?', 'En “Mi tienda → Promocionar” elegís 7, 15 o 30 días. El precio depende de tus ventas de los últimos 30 días y del valor de tu stock. Las tiendas destacadas aparecen primero.'],
    ['¿Qué hago si me estafan o algo sale mal?', 'Talle Fino no se hace cargo de estafas, pero revisamos todos los reportes. Usá “Reportar un problema” y guardá capturas y datos de la tienda. Pagá siempre dentro de la web.']
  ];
  $app.innerHTML = `<div class="wide faq"><h1 class="page-title">Ayuda</h1><p class="muted">Respuestas rápidas a lo más preguntado.</p>
    ${faq.map(([q, a], i) => `<details ${i === 0 ? 'open' : ''}><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}
    <div class="actions" style="margin-top:1.5rem"><a class="btn" href="#/inicio">Volver al inicio</a><a class="btn ghost" href="#/reportar">Reportar un problema</a></div></div>`;
};

/* ---------- Mapa ---------- */
views.mapa = async () => {
  const { data, error } = await sb.from('stores').select(STORE_COLS).eq('status', 'approved').order('name');
  if (error) throw error;
  S.stores = data || [];

  $app.innerHTML = `
  <h1 class="page-title">Mapa de tiendas</h1>
  <p class="muted">Verde: abierta ahora · Rojo: cerrada · Gris: sin horario cargado. Tocá un pin para ver la tienda.</p>
  <div class="toolbar card"><div class="filtergrid">
    <div class="field"><label for="q">Buscar</label><input id="q" type="search" placeholder="Nombre, ciudad o rubro"></div>
    <div class="field"><label for="cat">Rubro</label><select id="cat"><option value="">Todos</option>${categoryOptions()}</select></div>
    <label class="check switch"><input type="checkbox" id="onlyopen"> Solo abiertas ahora</label>
    <button class="btn ghost" type="button" id="near">${ico('pin')} Cerca de mí</button>
  </div></div>
  <div class="mapwrap">
    <div id="map" role="application" aria-label="Mapa de tiendas"></div>
    <div class="storelist" id="list"></div>
  </div>`;

  S.map = newMap($('#map'), S.pos || cfg.DEFAULT_CENTER || [-24.78, -65.42], 12);
  S.markers = window.L.layerGroup().addTo(S.map);
  const byId = {};

  const draw = () => {
    const q = $('#q').value.trim().toLowerCase(), cat = $('#cat').value, onlyOpen = $('#onlyopen').checked;
    let list = S.stores.filter((s) =>
      (!cat || s.category === cat) &&
      (!onlyOpen || L.openStatus(s.hours).state === 'open') &&
      (!q || [s.name, s.city, s.category, s.description].some((x) => String(x || '').toLowerCase().includes(q))));
    if (S.pos) list = list.map((s) => ({ ...s, dist: haversine(S.pos, [s.lat, s.lng]) })).sort((a, b) => a.dist - b.dist);
    S.markers.clearLayers();
    list.forEach((s) => {
      const o = L.openStatus(s.hours);
      const icon = window.L.divIcon({ className: 'pinwrap', html: `<span class="pin ${o.state}"></span>`, iconSize: [28, 28], iconAnchor: [14, 14], popupAnchor: [0, -14] });
      const mk = window.L.marker([s.lat, s.lng], { icon }).bindPopup(
        `<strong>${esc(s.name)}</strong><br>${esc(s.category || '')}<br><span class="open ${o.state}">${esc(o.label)}</span><br>${esc(s.address)}, ${esc(s.city)}<br><a href="#/tienda/${esc(s.id)}">Ver tienda</a>`);
      mk.addTo(S.markers); byId[s.id] = mk;
    });
    $('#list').innerHTML = list.length ? list.map((s) => `
      <div class="storeitem" data-focus="${esc(s.id)}">
        <strong>${esc(s.name)}</strong>
        <span class="tag">${esc(s.category || 'Tienda')} · ${esc(s.city)}${s.dist != null ? ' · a ' + s.dist.toFixed(1) + ' km' : ''}</span>
        ${openChip(s)}
        <span class="tag" style="display:block">${esc(s.address)}</span>
        <a href="#/tienda/${esc(s.id)}">Ver tienda</a>
      </div>`).join('') : emptyBox('No hay tiendas que coincidan');
  };
  draw();

  $app.oninput = (e) => { if (e.target.id === 'q') draw(); };
  $app.onchange = (e) => { if (e.target.id === 'cat' || e.target.id === 'onlyopen') draw(); };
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

/* ---------- Tiendas: búsqueda por rubro, producto y precio ---------- */
views.tiendas = async () => {
  const q0 = new URLSearchParams(location.hash.split('?')[1] || '');
  $app.innerHTML = skeleton;
  const [r1, r2] = await Promise.all([
    sb.from('stores').select(STORE_COLS).eq('status', 'approved').order('name'),
    sb.from('products').select('id,store_id,name,description,price,stock,category,image_path,size_type,size_stock,duration_min').eq('active', true).limit(1500)
  ]);
  if (r1.error) throw r1.error;
  if (r2.error) throw r2.error;
  const stores = r1.data || [];
  const storeById = Object.fromEntries(stores.map((s) => [s.id, s]));
  const allProds = (r2.data || []).filter((p) => storeById[p.store_id]).map((p) => ({ ...p, price: Number(p.price) }));
  const f = (S.isBack && S.tiendasF) ? S.tiendasF
    : { q: q0.get('q') || '', cat: q0.get('cat') || '', min: '', max: '', sort: 'name', view: 'tiendas', open: false };
  S.tiendasF = f;

  $app.innerHTML = `
  <h1 class="page-title">Tiendas</h1>
  <p class="muted">Buscá por nombre, rubro o producto, y filtrá por precio.</p>
  <div class="toolbar card">
    <div class="field"><label for="q">¿Qué estás buscando?</label>
      <div class="inputico">${ico('search')}<input id="q" type="search" placeholder="Ej.: campera, cartas, gorra, corte" autocomplete="off"></div></div>
    <div class="field"><label>Rubro</label><div class="chips" id="chips"></div></div>
    <div class="filtergrid">
      <div class="field"><label for="min">Precio desde ($)</label><input id="min" type="number" min="0" inputmode="numeric" placeholder="0"></div>
      <div class="field"><label for="max">Precio hasta ($)</label><input id="max" type="number" min="0" inputmode="numeric" placeholder="Sin límite"></div>
      <div class="field"><label for="sort">Ordenar por</label><select id="sort">
        <option value="name">Nombre (A-Z)</option><option value="asc">Precio: menor a mayor</option><option value="desc">Precio: mayor a menor</option></select></div>
      <label class="check switch"><input type="checkbox" id="onlyopen"> Solo abiertas ahora</label>
      <button type="button" class="btn ghost" id="clear">Limpiar filtros</button>
    </div>
  </div>
  <div class="tabs" id="tabs" role="tablist"></div>
  <div id="results"></div>`;
  $('#q').value = f.q; $('#min').value = f.min; $('#max').value = f.max; $('#sort').value = f.sort; $('#onlyopen').checked = f.open;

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
    const openOk = (s) => !f.open || L.openStatus(s.hours).state === 'open';

    const ps = allProds.filter((p) => inRange(p) && catOk(p) && openOk(storeById[p.store_id]) && (!q || has(p.name) || has(p.description) || has(p.category)));
    const ss = stores.filter((s) => {
      if (!openOk(s)) return false;
      if (f.cat && s.category !== f.cat && !allProds.some((p) => p.store_id === s.id && p.category === f.cat)) return false;
      const storeText = !q || [s.name, s.city, s.category, s.description].some(has);
      const hasRange = !priceOn || allProds.some((p) => p.store_id === s.id && inRange(p));
      return (storeText && hasRange) || ps.some((p) => p.store_id === s.id);
    });
    const low = (id) => { const m = allProds.filter((p) => p.store_id === id); return m.length ? Math.min(...m.map((p) => p.price)) : null; };
    if (f.sort === 'name') ps.sort((a, b) => a.name.localeCompare(b.name, 'es'));
    else {
      const dir = f.sort === 'asc' ? 1 : -1;
      ps.sort((a, b) => (a.price - b.price) * dir);
      ss.sort((a, b) => {
        const x = low(a.id), y = low(b.id);
        if (x === null) return 1; if (y === null) return -1;
        return (x - y) * dir;
      });
    }
    ss.sort((a, b) => Number(isFeatured(b)) - Number(isFeatured(a)));
    return { ss, ps, priceOn, q, low };
  };

  const draw = () => {
    const { ss, ps, priceOn, q, low } = compute();
    $('#tabs').innerHTML =
      `<button type="button" role="tab" data-view="tiendas" aria-selected="${f.view === 'tiendas'}">Tiendas (${ss.length})</button>` +
      `<button type="button" role="tab" data-view="productos" aria-selected="${f.view === 'productos'}">Productos (${ps.length})</button>`;
    const none = emptyBox('No encontramos resultados', 'Probá con otra palabra, otro rubro o ampliá el rango de precio.');
    if (f.view === 'tiendas') {
      $('#results').innerHTML = ss.length ? `<div class="scards">${ss.map((s) => {
        const l = low(s.id);
        const hits = (q || priceOn) ? ps.filter((p) => p.store_id === s.id).slice(0, 3) : [];
        return storeCard(s,
          (l !== null ? `<span class="tag">Desde <span class="from">${money(l)}</span></span>` : '') +
          (hits.length ? `<span class="hits">${hits.map((p) => `<span class="hit"><span>${esc(p.name)}</span><strong>${money(p.price)}</strong></span>`).join('')}</span>` : ''));
      }).join('')}</div>` : none;
    } else {
      $('#results').innerHTML = ps.length ? `<div class="products">${ps.slice(0, 120).map((p) => {
        const img = prodImg(p, storeById[p.store_id].category), st = storeById[p.store_id];
        return `<a class="product plink" href="#/producto/${esc(p.id)}"><div class="img"><img src="${esc(img)}" alt="${esc(p.name)}" loading="lazy"></div>
          <div class="body"><h3>${esc(p.name)}</h3><span class="price">${money(p.price)}</span>
          <span class="tag">${esc(st.name)} · ${esc(st.city)}</span>${openChip(st)}</div></a>`;
      }).join('')}</div>` : none;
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
  $app.onchange = (e) => {
    if (e.target.id === 'sort') f.sort = e.target.value;
    else if (e.target.id === 'onlyopen') f.open = e.target.checked;
    else return;
    draw();
  };
  $app.onclick = (e) => {
    const chip = e.target.closest('[data-cat]');
    if (chip) { f.cat = chip.dataset.cat; drawChips(); draw(); return; }
    const tab = e.target.closest('[data-view]');
    if (tab) { f.view = tab.dataset.view; draw(); return; }
    if (e.target.closest('#clear')) {
      Object.assign(f, { q: '', cat: '', min: '', max: '', sort: 'name', open: false });
      $('#q').value = ''; $('#min').value = ''; $('#max').value = ''; $('#sort').value = 'name'; $('#onlyopen').checked = false;
      drawChips(); draw();
    }
  };
};

/* ---------- Barberías ---------- */
views.barberias = async () => {
  $app.innerHTML = skeleton;
  const { data: shops, error } = await sb.from('stores').select(STORE_COLS).eq('status', 'approved').eq('category', 'Barbería').order('name');
  if (error) throw error;
  let prods = [];
  if (shops.length) {
    const r = await sb.from('products').select('store_id,name,price,duration_min').in('store_id', shops.map((s) => s.id)).eq('active', true).order('price');
    prods = r.data || [];
  }
  $app.innerHTML = `
  <h1 class="page-title">Barberías</h1>
  <p class="muted">Cortes, barba y cuidado personal. Mirá servicios y precios, y sacá tu turno online.</p>
  <div class="toolbar card"><div class="field"><label for="q">Buscar barbería</label>
    <div class="inputico">${ico('search')}<input id="q" type="search" placeholder="Nombre o ciudad" autocomplete="off"></div></div></div>
  <div id="results"></div>`;
  const draw = () => {
    const q = $('#q').value.trim().toLowerCase();
    const list = shops.filter((s) => !q || [s.name, s.city, s.address].some((x) => String(x || '').toLowerCase().includes(q)));
    $('#results').innerHTML = list.length ? `<div class="scards">${list.map((s) => {
      const sv = prods.filter((p) => p.store_id === s.id).slice(0, 6);
      return `<div class="scard has-cover">${cover('Barbería', isFeatured(s) ? '<span class="cover-tag">★ Destacada</span>' : '')}<span class="scard-body"><span class="scard-name">${esc(s.name)}</span>
        ${openChip(s)}
        <span class="tag">${esc(s.address)}, ${esc(s.city)}</span>
        <ul class="services">${sv.map((p) => `<li><span>${esc(p.name)}${p.duration_min ? ` <small class="muted">· ${p.duration_min} min</small>` : ''}</span><strong>${money(p.price)}</strong></li>`).join('') || '<li class="muted">Todavía no cargó servicios.</li>'}</ul>
        <div class="actions"><a class="btn small" href="#/turnos/${esc(s.id)}">${ico('calendar')} Sacar turno</a><a class="btn small ghost" href="#/tienda/${esc(s.id)}">Ver barbería</a></div></span></div>`;
    }).join('')}</div>` : emptyBox('Todavía no hay barberías', '¿Tenés una? Creá tu cuenta como Empresa o Emprendedor y elegí el rubro “Barbería”.');
  };
  draw();
  $app.oninput = (e) => { if (e.target.id === 'q') draw(); };
};

/* ---------- Tienda (información) ---------- */
views.tienda = async (id) => {
  $app.innerHTML = skeleton;
  const { data: st, error } = await sb.from('stores').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  if (!st) { $app.innerHTML = '<div class="empty"><h2>Esta tienda no está disponible</h2><a class="btn" href="#/tiendas">Ver tiendas</a></div>'; return; }
  const own = S.myStore && S.myStore.id === st.id;
  if (!own && st.status === 'approved') sb.rpc('track_store_view', { p_store: st.id }).then(() => {}, () => {});
  const { count } = await sb.from('products').select('id', { count: 'exact', head: true }).eq('store_id', id).eq('active', true);
  const isBarber = st.category === 'Barbería';

  $app.innerHTML = `
  <p><button type="button" class="linkbtn" data-back>← Volver</button></p>
  <div class="storehead"><img src="${esc(L.catImg(st.category))}" alt=""><div class="sh-in"><h1>${esc(st.name)}</h1>${st.status !== 'approved' ? badge(st.status) : (isFeatured(st) ? '<span class="cover-tag">★ Destacada</span>' : '')}</div></div>
  <p class="muted">${esc(st.category || 'Tienda')} · ${st.kind === 'empresa' ? 'Empresa' : 'Emprendedor independiente'}</p>
  <p>${openChip(st)}</p>
  ${st.description ? `<p>${esc(st.description)}</p>` : ''}
  ${L.contactIcons(st)}
  <div class="actions" style="margin:1rem 0">
    <a class="btn big" href="#/catalogo/${esc(st.id)}">${ico('grid')} Ver catálogo (${count || 0})</a>
    ${isBarber && st.status === 'approved' ? `<a class="btn big ghost" href="#/turnos/${esc(st.id)}">${ico('calendar')} Sacar turno</a>` : ''}
  </div>
  ${!st.mp_connected && !isBarber ? '<div class="notice">Esta tienda todavía no habilitó los pagos en la web. Podés ver su catálogo y visitarla.</div>' : ''}
  <div class="info-box">
    <div class="card"><h3>Dónde queda</h3>
      <p>${esc(st.address)}, ${esc(st.city)}</p>
      <div class="minimap" id="map" role="application" aria-label="Ubicación de la tienda"></div></div>
    <div class="card"><h3>${ico('clock')} Horario de atención</h3>${L.hoursTable(st.hours)}</div>
    <div class="card"><h3>Envíos y retiro</h3>
      <p class="hint">Lo define y lo gestiona la tienda, no Talle Fino.</p>
      <p><strong>Envío:</strong> ${esc(st.shipping_info || 'No informado. Consultá con la tienda.')}</p>
      <p><strong>Retiro en el local:</strong> ${esc(st.pickup_info || 'No informado. Consultá con la tienda.')}</p></div>
  </div>
  <p class="hint"><a href="#/reportar?store=${esc(st.id)}">Reportar un problema con esta tienda</a></p>`;

  S.map = newMap($('#map'), [st.lat, st.lng], 15);
  const o = L.openStatus(st.hours);
  window.L.marker([st.lat, st.lng], { icon: window.L.divIcon({ className: 'pinwrap', html: `<span class="pin ${o.state}"></span>`, iconSize: [28, 28], iconAnchor: [14, 14] }) }).addTo(S.map);
};

/* ---------- Catálogo de una tienda ---------- */
views.catalogo = async (id) => {
  $app.innerHTML = skeleton;
  const { data: st } = await sb.from('stores').select('id,name,category,status,mp_connected,hours').eq('id', id).maybeSingle();
  if (!st) { $app.innerHTML = '<div class="empty"><h2>Esta tienda no está disponible</h2><a class="btn" href="#/tiendas">Ver tiendas</a></div>'; return; }
  const { data: prods, error } = await sb.from('products').select('*').eq('store_id', id).eq('active', true).order('name');
  if (error) throw error;
  const list = (prods || []).map((p) => ({ ...p, price: Number(p.price) }));
  const f = (S.isBack && S.catF && S.catF.id === id) ? S.catF : { id, q: '', min: '', max: '', sort: 'name', size: '' };
  S.catF = f;
  const allSizes = [...new Set(list.flatMap((p) => L.sizesAvailable(p)))];

  $app.innerHTML = `
  <p><button type="button" class="linkbtn" data-back>← Volver</button> · <a href="#/tienda/${esc(st.id)}">Información de la tienda</a></p>
  <h1 class="page-title">Catálogo de ${esc(st.name)}</h1>
  <p>${openChip(st)}</p>
  <div class="toolbar card"><div class="filtergrid">
    <div class="field wide2"><label for="q">Buscar por nombre</label><div class="inputico">${ico('search')}<input id="q" type="search" placeholder="Ej.: campera, gorra" autocomplete="off"></div></div>
    <div class="field"><label for="min">Precio desde ($)</label><input id="min" type="number" min="0" inputmode="numeric" placeholder="0"></div>
    <div class="field"><label for="max">Precio hasta ($)</label><input id="max" type="number" min="0" inputmode="numeric" placeholder="Sin límite"></div>
    ${allSizes.length ? `<div class="field"><label for="size">Talle</label><select id="size"><option value="">Todos</option>${allSizes.map((s) => `<option>${esc(s)}</option>`).join('')}</select></div>` : ''}
    <div class="field"><label for="sort">Ordenar por</label><select id="sort"><option value="name">Nombre (A-Z)</option><option value="asc">Precio: menor a mayor</option><option value="desc">Precio: mayor a menor</option></select></div>
    <button type="button" class="btn ghost" id="clear">Limpiar</button>
  </div></div>
  <p class="hint" id="count"></p>
  <div id="results"></div>`;
  $('#q').value = f.q; $('#min').value = f.min; $('#max').value = f.max; $('#sort').value = f.sort;
  if ($('#size')) $('#size').value = f.size;

  const draw = () => {
    const q = f.q.trim().toLowerCase(), min = parseFloat(f.min), max = parseFloat(f.max);
    const rs = list.filter((p) => (isNaN(min) || p.price >= min) && (isNaN(max) || p.price <= max) &&
      (!q || String(p.name).toLowerCase().includes(q) || String(p.description || '').toLowerCase().includes(q)) &&
      (!f.size || L.sizesAvailable(p).includes(f.size)));
    if (f.sort === 'name') rs.sort((a, b) => a.name.localeCompare(b.name, 'es'));
    else rs.sort((a, b) => (a.price - b.price) * (f.sort === 'asc' ? 1 : -1));
    $('#count').textContent = `${rs.length} producto${rs.length === 1 ? '' : 's'}`;
    $('#results').innerHTML = rs.length ? `<div class="products">${rs.map((p) => {
      const img = prodImg(p, st.category), sz = L.sizesAvailable(p);
      const out = p.size_type !== 'ninguno' ? sz.length === 0 : p.stock < 1;
      return `<a class="product plink" href="#/producto/${esc(p.id)}"><div class="img"><img src="${esc(img)}" alt="${esc(p.name)}" loading="lazy">${out ? '<span class="soldout">Agotado</span>' : ''}</div>
        <div class="body"><h3>${esc(p.name)}</h3><span class="price">${money(p.price)}</span>
        ${sz.length ? `<span class="tag">Talles: ${esc(sz.join(', '))}</span>` : ''}
        ${p.duration_min ? `<span class="tag">${p.duration_min} min</span>` : ''}</div></a>`;
    }).join('')}</div>` : emptyBox('No hay productos con esos filtros', 'Probá con otro nombre o un rango de precio más amplio.');
  };
  draw();

  $app.oninput = (e) => {
    if (e.target.id === 'q') f.q = e.target.value;
    else if (e.target.id === 'min') f.min = e.target.value;
    else if (e.target.id === 'max') f.max = e.target.value;
    else return;
    draw();
  };
  $app.onchange = (e) => {
    if (e.target.id === 'sort') f.sort = e.target.value;
    else if (e.target.id === 'size') f.size = e.target.value;
    else return;
    draw();
  };
  $app.onclick = (e) => {
    if (e.target.closest('#clear')) {
      Object.assign(f, { q: '', min: '', max: '', sort: 'name', size: '' });
      $('#q').value = ''; $('#min').value = ''; $('#max').value = ''; $('#sort').value = 'name'; if ($('#size')) $('#size').value = '';
      draw();
    }
  };
};

/* ---------- Producto ---------- */
views.producto = async (id) => {
  $app.innerHTML = skeleton;
  const { data: p, error } = await sb.from('products').select('*, stores(id,name,category,status,mp_connected,hours,owner_id)').eq('id', id).maybeSingle();
  if (error) throw error;
  if (!p || !p.stores) { $app.innerHTML = '<div class="empty"><h2>Este producto no está disponible</h2><a class="btn" href="#/tiendas">Ver tiendas</a></div>'; return; }
  const st = p.stores, img = prodImg(p, p.stores && p.stores.category);
  const own = S.myStore && S.myStore.id === st.id;
  const sized = p.size_type && p.size_type !== 'ninguno';
  const isService = st.category === 'Barbería' && p.duration_min;
  const canBuy = st.status === 'approved' && st.mp_connected && !own && !isService;
  let size = null;

  $app.innerHTML = `
  <p><button type="button" class="linkbtn" data-back>← Volver</button> · <a href="#/catalogo/${esc(st.id)}">Catálogo de ${esc(st.name)}</a></p>
  <div class="pdetail">
    <div class="pimg"><img src="${esc(img)}" alt="${esc(p.name)}"></div>
    <div>
      <h1 style="font-size:clamp(1.8rem,5vw,2.6rem)">${esc(p.name)}</h1>
      <p class="price" style="font-size:2rem">${money(p.price)}</p>
      <p class="muted">Vende: <a href="#/tienda/${esc(st.id)}">${esc(st.name)}</a> · ${openChip(st)}</p>
      ${p.description ? `<p>${esc(p.description)}</p>` : ''}
      ${p.duration_min ? `<p class="tag">${ico('clock')} Duración aproximada: ${p.duration_min} minutos</p>` : ''}
      ${sized ? `<fieldset class="sizes"><legend>Elegí tu talle (${esc(L.SIZE_LABEL[p.size_type])})</legend>
        <div class="chips wrap" id="sizes">${L.SIZES[p.size_type].map((s) => {
          const n = Number((p.size_stock || {})[s] || 0);
          return `<button type="button" class="chip size" data-size="${esc(s)}" ${n > 0 ? '' : 'disabled'} aria-pressed="false">${esc(s)}</button>`;
        }).join('')}</div><p class="hint" id="sizehint">Los talles tachados están agotados.</p></fieldset>` : `<p class="tag">${p.stock > 0 ? 'Stock: ' + p.stock : 'Sin stock'}</p>`}
      <div class="actions" style="margin-top:1rem">
        ${isService ? `<a class="btn big" href="#/turnos/${esc(st.id)}?s=${esc(p.id)}">${ico('calendar')} Sacar turno</a>`
          : `<button type="button" class="btn big" id="add" ${canBuy ? '' : 'disabled'}>${ico('cart')} Agregar al carrito</button>`}
        <a class="btn big ghost" href="#/carrito">Ir al carrito</a>
      </div>
      ${isService ? '<p class="hint">El servicio se paga en el local.</p>' : ''}
      ${!isService && !st.mp_connected ? '<div class="notice">Esta tienda todavía no habilitó los pagos en la web.</div>' : ''}
      ${own ? '<div class="notice">Es un producto de tu tienda.</div>' : ''}
    </div>
  </div>`;

  $app.onclick = (e) => {
    const sb2 = e.target.closest('[data-size]');
    if (sb2 && !sb2.disabled) {
      size = sb2.dataset.size;
      document.querySelectorAll('#sizes .size').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.size === size)));
      return;
    }
    if (e.target.closest('#add')) {
      if (sized && !size) { toast('Elegí un talle primero.', 'error'); $('#sizes').scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
      if (addToCart(p, st, sized ? size : null)) {
        const btn = $('#add'), old = btn.innerHTML;
        btn.classList.add('done'); btn.innerHTML = '✓ Agregado';
        setTimeout(() => { btn.classList.remove('done'); btn.innerHTML = old; }, 1500);
      }
    }
  };
};

/* ---------- Carrito y pago ---------- */
views.carrito = async () => {
  S.cart.items.forEach((i) => { if (!i.key) i.key = i.id + '|' + (i.size || ''); });
  if (!S.cart.items.length) {
    $app.innerHTML = '<div class="empty"><h2>Tu carrito está vacío</h2><a class="btn big" href="#/tiendas">Buscar tiendas</a></div>'; return;
  }
  const { data: st } = await sb.from('stores').select('id,name,shipping_info,pickup_info').eq('id', S.cart.store_id).maybeSingle();
  const total = () => S.cart.items.reduce((a, i) => a + i.price * i.qty, 0);

  const render = () => {
    $app.innerHTML = `
    <div class="card wide"><h2 style="margin-top:0">Tu carrito</h2>
      <p class="muted">Tienda: <a href="#/tienda/${esc(S.cart.store_id)}">${esc(st ? st.name : '')}</a> · <a href="#/catalogo/${esc(S.cart.store_id)}">Seguir comprando</a></p>
      ${S.cart.items.map((i) => `
        <div class="line"><div><strong>${esc(i.name)}</strong>${i.size ? ` <span class="chip tiny">Talle ${esc(i.size)}</span>` : ''}<br><span class="muted">${money(i.price)} c/u</span></div>
          <div class="qty"><button type="button" data-dec="${esc(i.key)}" aria-label="Quitar uno">−</button><span>${i.qty}</span><button type="button" data-inc="${esc(i.key)}" aria-label="Agregar uno">+</button></div>
          <div><strong>${money(i.price * i.qty)}</strong> <button type="button" class="btn small ghost" data-del="${esc(i.key)}">Quitar</button></div></div>`).join('')}
      <p class="between" style="margin-top:1rem"><span>Total</span><span class="price">${money(total())}</span></p>
      <fieldset><legend>¿Cómo recibís tu compra?</legend>
        <label class="check"><input type="radio" name="dm" value="retiro" checked> <span>Retiro en el local${st && st.pickup_info ? ' — ' + esc(st.pickup_info) : ''}</span></label>
        <label class="check" style="margin-top:.6rem"><input type="radio" name="dm" value="envio"> <span>Envío${st && st.shipping_info ? ' — ' + esc(st.shipping_info) : ''}</span></label>
        <p class="hint" style="margin-top:.6rem">El costo y la logística del envío o retiro los coordinás con la tienda; corren por su cuenta.</p>
        <div class="field"><label for="note">Nota para la tienda (dirección de entrega, horario, etc.)</label><textarea id="note" maxlength="500"></textarea></div>
      </fieldset>
      <div class="notice">Talle Fino no se hace cargo de estafas. Pagá solo desde esta web y revisá los <a href="#/terminos">términos</a>.</div>
      <button class="btn big" id="pay" style="width:100%">Pagar con Mercado Pago</button>
    </div>`;
  };
  render();

  $app.onclick = async (e) => {
    const t = e.target.closest('button');
    if (!t) return;
    const find = (k) => S.cart.items.find((i) => i.key === k);
    const after = () => { if (!S.cart.items.length) { S.cart.store_id = null; saveCart(); return views.carrito(); } saveCart(); render(); };
    if (t.dataset.inc) { const i = find(t.dataset.inc); if (i && i.qty < i.max) i.qty++; else toast('No hay más stock.', 'error'); after(); }
    else if (t.dataset.dec) { const i = find(t.dataset.dec); if (i) i.qty--; S.cart.items = S.cart.items.filter((x) => x.qty > 0); after(); }
    else if (t.dataset.del) { S.cart.items = S.cart.items.filter((x) => x.key !== t.dataset.del); after(); }
    else if (t.id === 'pay') {
      t.disabled = true; t.textContent = 'Preparando el pago…';
      const { data, error } = await sb.functions.invoke('crear-pago', {
        body: {
          items: S.cart.items.map((i) => ({ product_id: i.id, qty: i.qty, size: i.size || null })),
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

/* ---------- Pedidos (comprador) + turnos ---------- */
function orderCard(o, forSeller) {
  return `<div class="card">
    <div class="between"><strong>Pedido ${esc(o.id.slice(0, 8))}</strong>${badge(o.status)}</div>
    <p class="muted">${dateAR(o.created_at)}${o.stores ? ' · ' + esc(o.stores.name) : ''}</p>
    ${forSeller ? `<p><strong>Comprador:</strong> ${esc(o.buyer_name || '')} · ${esc(o.buyer_email || '')}</p>` : ''}
    <p><strong>Entrega:</strong> ${o.delivery_method === 'envio' ? 'Envío' : 'Retiro en el local'}${o.delivery_note ? ' — ' + esc(o.delivery_note) : ''}</p>
    <ul>${(o.order_items || []).map((i) => `<li>${i.qty} × ${esc(i.name)}${i.size ? ' (talle ' + esc(i.size) + ')' : ''} — ${money(i.unit_price)}</li>`).join('')}</ul>
    <p class="between"><span>Total</span><strong>${money(o.total)}</strong></p>
    ${forSeller ? `<p class="hint">Comisión de la plataforma (${COMMISSION}%): ${money(o.fee)} · Te corresponde: ${money(o.total - o.fee)}</p>
      ${o.status === 'pagado' ? `<button class="btn small" data-deliver="${esc(o.id)}">Marcar como entregado</button>` : ''}` : ''}
  </div>`;
}
T.orderCard = orderCard;

views.pedidos = async () => {
  const q = new URLSearchParams(location.hash.split('?')[1] || '');
  const st = q.get('status') || q.get('collection_status');
  let banner = '';
  if (st === 'approved') { clearCart(); banner = '<div class="notice ok">¡Gracias por tu compra! Estamos confirmando el pago: en unos segundos tu pedido aparece como “Pagado”. Coordiná la entrega con la tienda.</div>'; }
  else if (st === 'failure' || st === 'rejected') banner = '<div class="notice error">El pago no se completó. Podés intentar de nuevo desde tu carrito.</div>';
  else if (st === 'pending' || st === 'in_process') banner = '<div class="notice">Tu pago está pendiente de acreditación.</div>';

  const [ro, rb] = await Promise.all([
    sb.from('orders').select('*, stores(name), order_items(*)').eq('buyer_id', S.profile.id).order('created_at', { ascending: false }),
    sb.from('bookings').select('*, stores(name,address,city)').eq('buyer_id', S.profile.id).eq('status', 'confirmado')
      .gte('ends_at', new Date().toISOString()).order('starts_at')
  ]);
  if (ro.error) throw ro.error;
  const bks = rb.data || [];
  $app.innerHTML = `<div class="wide" style="margin:0 auto"><h2 style="margin-top:0">Mis pedidos</h2>${banner}
    ${bks.length ? `<h3>${ico('calendar')} Mis turnos</h3>${bks.map((b) => `<div class="card"><div class="between"><strong>${esc(b.stores ? b.stores.name : '')}</strong><span class="badge ok">Confirmado</span></div>
      <p>${esc(L.dayKeyLocal(b.starts_at))} · ${esc(L.fmtLocal(b.starts_at))} a ${esc(L.fmtLocal(b.ends_at))}</p>
      <p class="muted">${esc(b.service_name || '')}${b.stores ? ' · ' + esc(b.stores.address) + ', ' + esc(b.stores.city) : ''}</p>
      <button class="btn small ghost" data-cancelb="${esc(b.id)}">Cancelar turno</button></div>`).join('')}<h3 style="margin-top:1.5rem">Compras</h3>` : ''}
    ${(ro.data || []).map((o) => orderCard(o, false)).join('') || '<div class="empty">Todavía no hiciste compras.</div>'}</div>`;

  $app.onclick = async (e) => {
    const b = e.target.closest('[data-cancelb]');
    if (!b) return;
    if (!confirm('¿Cancelar este turno?')) return;
    const { error } = await sb.rpc('cancel_booking', { p_id: b.dataset.cancelb });
    if (error) return toast(error.message, 'error');
    toast('Turno cancelado'); views.pedidos();
  };
};

/* ---------- Turnos (cliente) ---------- */
views.turnos = async (id) => {
  $app.innerHTML = skeleton;
  const pre = new URLSearchParams(location.hash.split('?')[1] || '').get('s');
  const { data: st } = await sb.from('stores').select('id,name,category,status,hours,address,city,owner_id').eq('id', id).maybeSingle();
  if (!st || st.status !== 'approved' || st.category !== 'Barbería') {
    $app.innerHTML = '<div class="empty"><h2>Esta barbería no está disponible</h2><a class="btn" href="#/barberias">Ver barberías</a></div>'; return;
  }
  const { data: svcs } = await sb.from('products').select('id,name,price,duration_min,description')
    .eq('store_id', id).eq('active', true).not('duration_min', 'is', null).order('price');
  const own = S.myStore && S.myStore.id === st.id;
  const days = L.nextDays(14);
  const sel = { svc: (svcs || []).find((s) => s.id === pre) || null, date: null, iso: null };

  $app.innerHTML = `
  <p><button type="button" class="linkbtn" data-back>← Volver</button> · <a href="#/tienda/${esc(st.id)}">${esc(st.name)}</a></p>
  <h1 class="page-title">Sacar turno</h1>
  <p class="muted">${esc(st.name)} · ${esc(st.address)}, ${esc(st.city)}</p>
  <p>${openChip(st)}</p>
  ${own ? '<div class="notice">Es tu barbería: los turnos que reserven los clientes los ves en “Mi tienda → Turnos”.</div>' : ''}
  ${!(svcs || []).length ? '<div class="notice">Esta barbería todavía no cargó servicios con duración, así que no se pueden agendar turnos online.</div>' : ''}
  <div class="card"><h3>1. Elegí el servicio</h3>
    <div class="svc" id="svc">${(svcs || []).map((s) => `<button type="button" class="svcbtn" data-svc="${esc(s.id)}" aria-pressed="${sel.svc && sel.svc.id === s.id}"><strong>${esc(s.name)}</strong><span>${money(s.price)} · ${s.duration_min} min</span></button>`).join('')}</div></div>
  <div class="card"><h3>2. Elegí el día</h3>
    <div class="chips" id="days">${days.map((d) => {
      const open = L.rangesFor(st.hours, d.dow).length > 0;
      return `<button type="button" class="chip day" data-date="${d.date}" ${open ? '' : 'disabled'} aria-pressed="false"><span>${esc(L.DAYS[d.dow].slice(0, 3))}</span><strong>${esc(d.label)}</strong></button>`;
    }).join('')}</div></div>
  <div class="card"><h3>3. Elegí el horario</h3><div id="slots" class="slots"><p class="muted">Elegí un servicio y un día.</p></div></div>
  <div class="card"><h3>4. Confirmá</h3>
    <div class="field"><label for="phone">Tu teléfono (para que la barbería te contacte si hace falta)</label><input id="phone" type="tel" maxlength="30" autocomplete="tel"></div>
    <p id="resume" class="muted">Todavía no elegiste todo.</p>
    <button type="button" class="btn big" id="confirm" disabled>${ico('calendar')} Confirmar turno</button>
    <p class="hint">El servicio se paga en el local. Podés cancelar el turno desde “Mis pedidos”.</p></div>`;

  const refresh = () => {
    $('#svc').querySelectorAll('.svcbtn').forEach((b) => b.setAttribute('aria-pressed', String(!!sel.svc && b.dataset.svc === sel.svc.id)));
    $('#days').querySelectorAll('.day').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.date === sel.date)));
    $('#confirm').disabled = !(sel.svc && sel.date && sel.iso && !own);
    $('#resume').textContent = sel.svc && sel.iso ? `${sel.svc.name} · ${L.dayKeyLocal(sel.iso)} a las ${L.fmtLocal(sel.iso)} (${sel.svc.duration_min} min)` : 'Todavía no elegiste todo.';
  };
  const loadSlots = async () => {
    sel.iso = null;
    if (!sel.svc || !sel.date) { refresh(); return; }
    $('#slots').innerHTML = '<p class="muted">Buscando horarios…</p>';
    const { data, error } = await sb.rpc('busy_slots', { p_store: st.id, p_day: sel.date });
    if (error) { $('#slots').innerHTML = '<p class="muted">No pudimos cargar los horarios.</p>'; return; }
    const busy = (data || []).map((x) => ({ s: new Date(x.starts_at).getTime(), e: new Date(x.ends_at).getTime() }));
    const slots = L.slotsFor(st.hours, sel.date, sel.svc.duration_min, busy, 30);
    $('#slots').innerHTML = slots.length ? slots.map((s) => `<button type="button" class="chip slot" data-iso="${esc(s.iso)}" aria-pressed="false">${esc(s.label)}</button>`).join('')
      : '<p class="muted">No quedan horarios ese día. Probá con otro.</p>';
    refresh();
  };

  $app.onclick = async (e) => {
    const sv = e.target.closest('[data-svc]');
    if (sv) { sel.svc = svcs.find((x) => x.id === sv.dataset.svc); await loadSlots(); return; }
    const dy = e.target.closest('[data-date]');
    if (dy && !dy.disabled) { sel.date = dy.dataset.date; await loadSlots(); return; }
    const sl = e.target.closest('[data-iso]');
    if (sl) {
      sel.iso = sl.dataset.iso;
      document.querySelectorAll('#slots .slot').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.iso === sel.iso)));
      refresh(); return;
    }
    if (e.target.closest('#confirm')) {
      const btn = $('#confirm'); btn.disabled = true;
      const { error } = await sb.rpc('book_slot', { p_product: sel.svc.id, p_start: sel.iso, p_phone: $('#phone').value.trim() || null });
      if (error) { toast(error.message, 'error'); await loadSlots(); return; }
      $app.innerHTML = `<div class="card narrow"><h2>¡Turno confirmado!</h2>
        <p><strong>${esc(st.name)}</strong></p><p>${esc(sel.svc.name)}<br>${esc(L.dayKeyLocal(sel.iso))} a las ${esc(L.fmtLocal(sel.iso))}</p>
        <p class="muted">${esc(st.address)}, ${esc(st.city)}. Se paga en el local.</p>
        <div class="actions"><a class="btn" href="#/pedidos">Ver mis turnos</a><a class="btn ghost" href="#/inicio">Ir al inicio</a></div></div>`;
    }
  };
  refresh();
  if (sel.svc) loadSlots();
};

/* ---------- Ranking ---------- */
views.ranking = async () => {
  $app.innerHTML = skeleton;
  const [v, o, s, p] = await Promise.all([
    sb.rpc('rank_views', { p_days: 30 }), sb.rpc('rank_orders'), sb.rpc('rank_sales'), sb.rpc('rank_products')
  ]);
  const tabs = [
    ['views', 'Más buscadas', v.data, 'visitas', 'Tiendas más visitadas en los últimos 30 días.'],
    ['orders', 'Más solicitadas', o.data, 'pedidos', 'Tiendas con más pedidos recibidos.'],
    ['sales', 'Las que más venden', s.data, 'unidades', 'Tiendas con más unidades vendidas.'],
    ['products', 'Producto más vendido', p.data, 'unidades', 'Productos con más unidades vendidas.']
  ];
  let cur = S.rankTab || 'views';
  $app.innerHTML = `<h1 class="page-title">${ico('trophy')} Ranking</h1><p class="muted">Lo que más se mira y se compra en Talle Fino.</p>
    <div class="tabs" id="tabs" role="tablist"></div><div id="results"></div>`;
  const draw = () => {
    $('#tabs').innerHTML = tabs.map((t) => `<button type="button" role="tab" data-rk="${t[0]}" aria-selected="${cur === t[0]}">${t[1]}</button>`).join('');
    const t = tabs.find((x) => x[0] === cur), rows = t[2] || [];
    $('#results').innerHTML = `<p class="hint">${t[4]}</p>` + (rows.length ? `<div class="card"><ol class="rank">${rows.map((r, i) => cur === 'products'
      ? `<li><span class="pos">${MEDAL[i] || i + 1}</span><a href="#/producto/${esc(r.product_id)}"><strong>${esc(r.product_name)}</strong><span class="tag">${esc(r.store_name)}</span></a><span class="num">${r.n} ${t[3]}</span></li>`
      : `<li><span class="pos">${MEDAL[i] || i + 1}</span><a href="#/tienda/${esc(r.store_id)}"><strong>${esc(r.name)}</strong><span class="tag">${esc(r.category || '')} · ${esc(r.city || '')}</span></a><span class="num">${r.n} ${t[3]}</span></li>`).join('')}</ol></div>`
      : emptyBox('Todavía no hay datos', 'El ranking se arma a medida que se visitan tiendas y se hacen compras.'));
  };
  draw();
  $app.onclick = (e) => { const b = e.target.closest('[data-rk]'); if (b) { cur = b.dataset.rk; S.rankTab = cur; draw(); } };
};
};
