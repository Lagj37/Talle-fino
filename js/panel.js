/* =====================================================================
   TALLE FINO · panel del vendedor (tienda aprobada)
   Se registra desde app.js con window.TF_PANEL(T)
   ===================================================================== */
window.TF_PANEL = function (T) {
'use strict';
const L = window.TF_LIB;
const { sb, S, cfg, $app, $, esc, money, toast, views, badge, categoryOptions, COMMISSION, productImage, fnError, fileExt } = T;
const ico = L.ico;

T.viewPanel = async () => {
  const st = S.myStore;
  const isBarber = st.category === 'Barbería';
  let tab = S.panelTab || 'resumen';
  if (tab === 'turnos' && !isBarber) tab = 'resumen';
  let editing = null, prods = [], byId = {};
  const tabs = [['resumen', 'Resumen'], ['productos', isBarber ? 'Servicios y productos' : 'Productos'], ['pedidos', 'Pedidos']]
    .concat(isBarber ? [['turnos', 'Turnos']] : [])
    .concat([['datos', 'Horario y contacto'], ['promo', 'Promocionar']]);

  const featuredUntil = st.featured_until && new Date(st.featured_until) > new Date() ? new Date(st.featured_until) : null;

  const shell = () => {
    $app.innerHTML = `
    <div class="between"><h1 style="font-size:clamp(1.8rem,5vw,2.6rem)">${esc(st.name)}</h1>${badge('approved')}</div>
    <p>${(() => { const o = L.openStatus(st.hours); return `<span class="open ${o.state}">${esc(o.label)}</span>`; })()}${featuredUntil ? ' <span class="star">★ Destacada hasta ' + esc(featuredUntil.toLocaleDateString('es-AR')) + '</span>' : ''}</p>
    <div class="tabs" role="tablist">${tabs.map(([k, l]) => `<button type="button" role="tab" data-tab="${k}" aria-selected="${tab === k}">${l}</button>`).join('')}</div>
    <div id="tabbody"></div>`;
  };
  const body = (h) => { $('#tabbody').innerHTML = h; };
  const loadProds = async () => {
    const { data } = await sb.from('products').select('*').eq('store_id', st.id).order('created_at', { ascending: false });
    prods = data || []; byId = Object.fromEntries(prods.map((p) => [p.id, p]));
  };

  /* ----- Resumen ----- */
  const rResumen = async () => {
    body(`
    <div class="card"><h3>Cobros con Mercado Pago</h3>
      ${st.mp_connected
        ? '<p>✓ Tu cuenta de Mercado Pago está conectada. Ya podés recibir pagos.</p>'
        : `<p>Para vender online necesitás conectar tu cuenta de Mercado Pago. El dinero va directo a tu cuenta; Talle Fino retiene ${COMMISSION}% automáticamente.</p><button class="btn" id="connect">Conectar Mercado Pago</button>`}
      ${isBarber ? '<p class="hint">Los turnos de barbería se pagan en el local y no usan Mercado Pago.</p>' : ''}
    </div>
    <div class="card"><h3>Tu página pública</h3>
      <div class="actions"><a class="btn small" href="#/tienda/${esc(st.id)}">Ver mi tienda</a><a class="btn small ghost" href="#/catalogo/${esc(st.id)}">Ver mi catálogo</a></div></div>
    <div class="card"><h3>Para empezar</h3><ol>
      <li>Cargá tus ${isBarber ? 'servicios (con duración) y productos' : 'productos'} en la pestaña “${isBarber ? 'Servicios y productos' : 'Productos'}”.</li>
      <li>Completá tu <strong>horario de atención</strong> y tus redes en “Horario y contacto”.</li>
      <li>Si querés más visitas, mirá “Promocionar”.</li></ol></div>`);
  };

  /* ----- Productos ----- */
  const sizeGrid = (type, values) => {
    if (!type || type === 'ninguno') return '';
    return `<div class="sizegrid">${L.SIZES[type].map((s) => `<label class="sz"><span>${esc(s)}</span><input type="number" min="0" max="9999" inputmode="numeric" data-sz="${esc(s)}" value="${esc(values[s] ?? '')}" placeholder="0"></label>`).join('')}</div>
      <p class="hint">Poné cuántas unidades tenés de cada talle. Dejá vacío los que no tenés.</p>`;
  };
  const productForm = (p) => {
    const type = p ? p.size_type : L.sizeTypeFor('Ropa');
    return `<div class="card"><h3>${p ? 'Editar' : 'Nuevo'} ${isBarber ? 'servicio o producto' : 'producto'}</h3>
      ${isBarber ? '<div class="notice">Para un <strong>servicio</strong> (corte, barba) completá la <strong>duración</strong>: así los clientes pueden sacar turno. Dejala vacía si es un producto (cera, aceite).</div>' : ''}
      <form id="pf" novalidate>
        <div class="row two">
          <div class="field"><label for="pname">Nombre</label><input id="pname" type="text" maxlength="120" value="${esc(p ? p.name : '')}" required></div>
          <div class="field"><label for="pcat">Categoría</label><select id="pcat">${categoryOptions(p ? p.category : (isBarber ? 'Barbería' : ''))}</select></div>
        </div>
        <div class="field"><label for="pdesc">Descripción</label><textarea id="pdesc" maxlength="1000">${esc(p ? p.description : '')}</textarea></div>
        <div class="row two">
          <div class="field"><label for="pprice">Precio (ARS)</label><input id="pprice" type="number" min="1" step="0.01" value="${p ? esc(p.price) : ''}" required></div>
          ${isBarber ? `<div class="field"><label for="pdur">Duración del servicio (minutos)</label><select id="pdur"><option value="">No es un servicio</option>${[15, 30, 45, 60, 90, 120].map((m) => `<option value="${m}" ${p && p.duration_min === m ? 'selected' : ''}>${m} min</option>`).join('')}</select></div>` : ''}
        </div>
        ${isBarber ? '' : `<div class="field"><label for="psize">Talles</label><select id="psize">${Object.keys(L.SIZE_LABEL).map((k) => `<option value="${k}" ${k === type ? 'selected' : ''}>${esc(L.SIZE_LABEL[k])}</option>`).join('')}</select></div>`}
        <div id="sizebox">${isBarber ? '' : sizeGrid(type, p ? p.size_stock || {} : {})}</div>
        <div class="field" id="stockbox" ${!isBarber && type !== 'ninguno' ? 'hidden' : ''}><label for="pstock">Stock (unidades o turnos disponibles)</label><input id="pstock" type="number" min="0" step="1" value="${p ? esc(p.stock) : '1'}"></div>
        <div class="field"><label for="pimg">Foto (JPG, PNG o WebP, máx. 2 MB)${p && p.image_path ? ' — dejá vacío para conservar la actual' : ''}</label><input id="pimg" type="file" accept="image/jpeg,image/png,image/webp"></div>
        <label class="check"><input type="checkbox" id="pactive" ${!p || p.active ? 'checked' : ''}> <span>Visible en el catálogo</span></label>
        <div class="actions" style="margin-top:1rem"><button class="btn" type="submit">${p ? 'Guardar cambios' : 'Publicar'}</button>${p ? '<button type="button" class="btn ghost" id="cancel">Cancelar</button>' : ''}</div>
      </form></div>`;
  };
  const rProductos = async () => {
    await loadProds();
    const p = editing ? byId[editing] : null;
    body(productForm(p) + `<h2>Tus publicaciones</h2><div class="products">${prods.map((x) => {
      const img = T.prodImg(x, st.category);
      return `<article class="product"><div class="img"><img src="${esc(img)}" alt="${esc(x.name)}" loading="lazy"></div>
        <div class="body"><h3>${esc(x.name)}</h3><span class="price">${money(x.price)}</span>
        <span class="tag">${x.duration_min ? x.duration_min + ' min · ' : ''}Stock: ${x.stock}${x.size_type !== 'ninguno' ? ' · con talles' : ''}${x.active ? '' : ' · Oculto'}</span>
        <div class="actions"><button class="btn small ghost" data-edit="${esc(x.id)}">Editar</button><button class="btn small danger" data-delp="${esc(x.id)}">Borrar</button></div></div></article>`;
    }).join('') || '<div class="empty">Todavía no cargaste nada.</div>'}</div>`);
  };
  const saveProduct = async () => {
    const name = $('#pname').value.trim(), price = Number($('#pprice').value);
    if (name.length < 2) return toast('Escribí el nombre.', 'error');
    if (!(price > 0)) return toast('El precio debe ser mayor a 0.', 'error');
    let size_type = isBarber ? 'ninguno' : $('#psize').value, size_stock = {}, stock;
    if (size_type !== 'ninguno') {
      document.querySelectorAll('[data-sz]').forEach((i) => { const n = parseInt(i.value, 10); if (n > 0) size_stock[i.dataset.sz] = n; });
      stock = Object.values(size_stock).reduce((a, b) => a + b, 0);
    } else {
      stock = parseInt($('#pstock').value, 10);
      if (!(stock >= 0)) return toast('El stock no es válido.', 'error');
    }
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
    const dur = isBarber && $('#pdur').value ? parseInt($('#pdur').value, 10) : null;
    const row = { name, description: $('#pdesc').value.trim() || null, category: $('#pcat').value, price, stock, size_type, size_stock, duration_min: dur, image_path, active: $('#pactive').checked };
    const q = editing ? sb.from('products').update(row).eq('id', editing) : sb.from('products').insert({ ...row, store_id: st.id });
    const { error } = await q;
    if (error) return toast(error.message, 'error');
    toast(editing ? 'Cambios guardados' : 'Publicado');
    editing = null; await rProductos();
  };

  /* ----- Pedidos ----- */
  const rPedidos = async () => {
    const { data } = await sb.from('orders').select('*, order_items(*)').eq('store_id', st.id).order('created_at', { ascending: false });
    body((data || []).map((o) => T.orderCard(o, true)).join('') || '<div class="empty">Todavía no recibiste pedidos.</div>');
  };

  /* ----- Turnos ----- */
  const rTurnos = async () => {
    const { data, error } = await sb.from('bookings').select('*').eq('store_id', st.id).eq('status', 'confirmado')
      .gte('ends_at', new Date().toISOString()).order('starts_at');
    if (error) throw error;
    const groups = {};
    (data || []).forEach((b) => { (groups[L.dayKeyLocal(b.starts_at)] = groups[L.dayKeyLocal(b.starts_at)] || []).push(b); });
    body(`<div class="notice">${ico('calendar')} Acá ves quién viene y a qué hora. Los turnos se pagan en el local.</div>` +
      (Object.keys(groups).length ? Object.entries(groups).map(([day, list]) => `<div class="card"><h3 style="text-transform:capitalize">${esc(day)}</h3>
        ${list.map((b) => `<div class="line"><div><strong>${esc(L.fmtLocal(b.starts_at))} a ${esc(L.fmtLocal(b.ends_at))}</strong><br>${esc(b.buyer_name || 'Cliente')} · ${esc(b.service_name || '')}${b.buyer_phone ? `<br><a href="tel:${esc(String(b.buyer_phone).replace(/[^\d+]/g, ''))}">${esc(b.buyer_phone)}</a>` : ''}</div>
        <button class="btn small ghost" data-cancelb="${esc(b.id)}">Cancelar</button></div>`).join('')}</div>`).join('')
        : '<div class="empty"><h3>No hay turnos próximos</h3><p>Cuando un cliente reserve, va a aparecer acá.</p></div>'));
  };

  /* ----- Horario y contacto ----- */
  const rDatos = async () => {
    body(`<div class="card"><h3>Datos de la tienda</h3>
      <form id="sf" novalidate>
        <div class="field"><label for="sdesc">Descripción</label><textarea id="sdesc" maxlength="1000">${esc(st.description || '')}</textarea></div>
        <h3>Contacto y redes</h3>
        <div class="row two">
          <div class="field"><label for="sphone">Teléfono (para llamar)</label><input id="sphone" type="tel" maxlength="30" value="${esc(st.phone || '')}"></div>
          <div class="field"><label for="swa">WhatsApp (solo números, con código de país)</label><input id="swa" type="tel" maxlength="20" placeholder="5493875123456" value="${esc(st.whatsapp || '')}"><p class="hint">Argentina: 549 + código de área sin 0 + número sin 15.</p></div>
          <div class="field"><label for="sig">Instagram (sin @)</label><input id="sig" type="text" maxlength="30" value="${esc(st.instagram || '')}"></div>
          <div class="field"><label for="sweb">Sitio web (con https://)</label><input id="sweb" type="text" maxlength="200" value="${esc(st.web || '')}"></div>
        </div>
        <div class="field"><label for="sship">Envíos</label><textarea id="sship" maxlength="500">${esc(st.shipping_info || '')}</textarea></div>
        <div class="field"><label for="spick">Retiro en el local</label><textarea id="spick" maxlength="500">${esc(st.pickup_info || '')}</textarea></div>
        <h3>${ico('clock')} Horario de atención</h3>
        <div id="hoursbox">${L.hoursEditor(st.hours)}</div>
        <p class="hint">Para cambiar nombre o dirección, tu tienda vuelve a revisión. Escribinos desde “Reportar”.</p>
        <button class="btn" type="submit">Guardar</button>
      </form></div>`);
  };
  const saveDatos = async () => {
    const web = $('#sweb').value.trim(), ig = $('#sig').value.trim().replace(/^@/, ''), wa = $('#swa').value.replace(/\D/g, '');
    if (web && !L.safeWeb(web)) return toast('El sitio web debe empezar con https://', 'error');
    if (ig && !L.safeInstagram(ig)) return toast('El usuario de Instagram no es válido.', 'error');
    if (wa && (wa.length < 8 || wa.length > 15)) return toast('El WhatsApp no parece válido.', 'error');
    const h = L.readHours($('#hoursbox'));
    if (h.error) return toast(h.error, 'error');
    const { error } = await sb.from('stores').update({
      description: $('#sdesc').value.trim() || null, phone: $('#sphone').value.trim() || null, whatsapp: wa || null,
      instagram: ig || null, web: web || null, hours: h.hours,
      shipping_info: $('#sship').value.trim() || null, pickup_info: $('#spick').value.trim() || null
    }).eq('id', st.id);
    if (error) return toast(error.message, 'error');
    Object.assign(st, { hours: h.hours, whatsapp: wa || null });
    toast('Guardado'); views['mi-tienda']();
  };

  /* ----- Promocionar ----- */
  const rPromo = async () => {
    const [a, b, c] = await Promise.all([7, 15, 30].map((d) => sb.rpc('promo_quote', { p_store: st.id, p_days: d })));
    const price = { 7: a.data, 15: b.data, 30: c.data };
    const ok = !a.error && a.data != null;
    body(`<div class="card"><h3>${ico('star')} Destacá tu tienda</h3>
      <p>Las tiendas destacadas aparecen primero en el inicio y en los listados, con la marca “Destacada”.</p>
      ${featuredUntil ? `<div class="notice ok">Tu tienda está destacada hasta el <strong>${esc(featuredUntil.toLocaleDateString('es-AR'))}</strong>. Si pagás otro período, se suma a ese plazo.</div>` : ''}
      ${ok ? `<fieldset><legend>Elegí la duración</legend>
        ${[7, 15, 30].map((d, i) => `<label class="check plan"><input type="radio" name="days" value="${d}" ${i === 0 ? 'checked' : ''}> <span><strong>${d} días</strong> · ${money(price[d])}</span></label>`).join('')}
        <p class="hint">El precio depende de lo que vendiste en los últimos 30 días y del valor de tu stock: cuanto más vendés y más tenés, más visibilidad aprovechás.</p></fieldset>
        <button class="btn big" id="paypromo">Pagar con Mercado Pago</button>`
        : '<div class="notice error">No pudimos calcular el precio ahora. Probá de nuevo en unos minutos.</div>'}
    </div>`);
  };

  /* ----- Navegación y eventos ----- */
  const renders = { resumen: rResumen, productos: rProductos, pedidos: rPedidos, turnos: rTurnos, datos: rDatos, promo: rPromo };
  const show = async (t) => { tab = t; S.panelTab = t; shell(); $('#tabbody').innerHTML = '<div class="skeleton-wrap"><div class="skeleton"></div></div>'; await renders[t](); };
  await show(tab);

  const rerender = async () => { await renders[tab](); };

  $app.onclick = async (e) => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.dataset.tab) { editing = null; return show(t.dataset.tab); }
    if (t.id === 'connect') {
      t.disabled = true;
      const { data: state, error } = await sb.rpc('start_mp_connect');
      if (error) { toast(error.message, 'error'); t.disabled = false; return; }
      if (!cfg.MP_CLIENT_ID || cfg.MP_CLIENT_ID.startsWith('TU_')) { toast('Falta configurar MP_CLIENT_ID en js/config.js.', 'error'); t.disabled = false; return; }
      const redirect = encodeURIComponent(cfg.SUPABASE_URL + '/functions/v1/mp-callback');
      location.href = `https://auth.mercadopago.com.ar/authorization?client_id=${encodeURIComponent(cfg.MP_CLIENT_ID)}&response_type=code&platform_id=mp&state=${encodeURIComponent(state)}&redirect_uri=${redirect}`;
    } else if (t.dataset.edit) { editing = t.dataset.edit; await rProductos(); window.scrollTo(0, 0); }
    else if (t.id === 'cancel') { editing = null; await rProductos(); }
    else if (t.dataset.delp) {
      if (!confirm('¿Borrar? No se puede deshacer.')) return;
      const p = byId[t.dataset.delp];
      const { error } = await sb.from('products').delete().eq('id', t.dataset.delp);
      if (error) return toast(error.message, 'error');
      if (p && p.image_path) await sb.storage.from('product-images').remove([p.image_path]);
      toast('Borrado'); await rProductos();
    } else if (t.dataset.deliver) {
      const { error } = await sb.rpc('mark_delivered', { p_order: t.dataset.deliver });
      if (error) return toast(error.message, 'error');
      toast('Pedido marcado como entregado'); await rPedidos();
    } else if (t.dataset.cancelb) {
      if (!confirm('¿Cancelar este turno? El cliente lo va a ver cancelado.')) return;
      const { error } = await sb.rpc('cancel_booking', { p_id: t.dataset.cancelb });
      if (error) return toast(error.message, 'error');
      toast('Turno cancelado'); await rTurnos();
    } else if (t.id === 'paypromo') {
      t.disabled = true; t.textContent = 'Preparando el pago…';
      const days = parseInt(($('input[name=days]:checked') || {}).value, 10);
      const { data, error } = await sb.functions.invoke('crear-promo', { body: { days } });
      if (error || !data || !data.init_point) { toast(error ? await fnError(error) : 'No se pudo iniciar el pago.', 'error'); t.disabled = false; t.textContent = 'Pagar con Mercado Pago'; return; }
      try {
        const u = new URL(data.init_point);
        if (u.protocol !== 'https:' || !/(^|\.)mercadopago\.com(\.ar)?$/.test(u.hostname)) throw new Error('url');
        location.href = u.href;
      } catch (err) { toast('Recibimos un enlace de pago inválido. No continuamos por seguridad.', 'error'); t.disabled = false; }
    }
  };
  $app.onsubmit = async (e) => {
    e.preventDefault();
    if (e.target.id === 'pf') await saveProduct();
    else if (e.target.id === 'sf') await saveDatos();
  };
  $app.onchange = (e) => {
    if (e.target.id === 'psize') {
      const type = e.target.value;
      $('#sizebox').innerHTML = sizeGrid(type, {});
      $('#stockbox').hidden = type !== 'ninguno';
    } else if (e.target.id === 'pcat' && !editing && $('#psize')) {
      const type = L.sizeTypeFor(e.target.value);
      $('#psize').value = type;
      $('#sizebox').innerHTML = sizeGrid(type, {});
      $('#stockbox').hidden = type !== 'ninguno';
    }
  };
};
};
