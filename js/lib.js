/* =====================================================================
   TALLE FINO · funciones compartidas (sin dependencias)
   Horarios, talles argentinos, íconos, contacto y turnos.
   Hora de referencia: Argentina (UTC-3, sin horario de verano).
   ===================================================================== */
(function () {
'use strict';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- Íconos ---------- */
const ICONS = {
  home: '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
  grid: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>',
  pin: '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
  scissors: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><line x1="20" y1="4" x2="8.12" y2="15.88"/><line x1="14.47" y1="14.48" x2="20" y2="20"/><line x1="8.12" y1="8.12" x2="12" y2="12"/>',
  cart: '<circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>',
  search: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
  instagram: '<rect x="2" y="2" width="20" height="20" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/>',
  globe: '<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
  phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
  whatsapp: '<path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>',
  trophy: '<circle cx="12" cy="8" r="7"/><polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88"/>',
  clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
  star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>'
};
const ico = (n) => `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`;

/* ---------- Talles (Argentina) ---------- */
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => String(a + i));
const SIZES = {
  ropa: ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'],
  calzado: range(35, 46),
  anillo: range(10, 30)
};
const SIZE_LABEL = {
  ninguno: 'Sin talles',
  ropa: 'Ropa (XS a XXXL)',
  calzado: 'Calzado (talle argentino 35 a 46)',
  anillo: 'Anillos (talle argentino 10 a 30)'
};
const sizeTypeFor = (cat) => (cat === 'Ropa' ? 'ropa' : cat === 'Calzado' ? 'calzado' : cat === 'Relojes y joyas' ? 'anillo' : 'ninguno');
function sizesAvailable(p) {
  if (!p || !p.size_type || p.size_type === 'ninguno') return [];
  const ss = p.size_stock || {};
  return (SIZES[p.size_type] || []).filter((s) => Number(ss[s]) > 0);
}

/* ---------- Horarios ---------- */
const DAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];
const DEFAULT_HOURS = (() => {
  const h = {};
  [1, 2, 3, 4, 5, 6].forEach((d) => { h[d] = [['09:00', '13:00'], ['16:00', '20:00']]; });
  h[0] = [];
  return h;
})();
const toMin = (t) => { const [h, m] = String(t).split(':').map(Number); return h * 60 + m; };

function argNow() {
  const d = new Date(Date.now() - 3 * 3600 * 1000);
  return { dow: d.getUTCDay(), min: d.getUTCHours() * 60 + d.getUTCMinutes(), date: d.toISOString().slice(0, 10) };
}
function rangesFor(hours, dow) {
  const r = hours && hours[String(dow)];
  if (!Array.isArray(r)) return [];
  return r.filter((x) => Array.isArray(x) && x.length === 2 && /^\d\d:\d\d$/.test(x[0]) && /^\d\d:\d\d$/.test(x[1]))
    .sort((a, b) => toMin(a[0]) - toMin(b[0]));
}
function openStatus(hours) {
  if (!hours || typeof hours !== 'object' || !Object.keys(hours).length) return { state: 'unknown', label: 'Horario no informado' };
  const n = argNow();
  for (const [a, b] of rangesFor(hours, n.dow)) {
    if (n.min >= toMin(a) && n.min < toMin(b)) return { state: 'open', label: 'Abierto ahora · cierra ' + b };
  }
  for (let i = 0; i < 8; i++) {
    const dow = (n.dow + i) % 7;
    for (const [a] of rangesFor(hours, dow)) {
      if (i > 0 || toMin(a) > n.min) {
        const when = i === 0 ? 'hoy' : i === 1 ? 'mañana' : DAYS[dow].toLowerCase();
        return { state: 'closed', label: 'Cerrado · abre ' + when + ' ' + a };
      }
    }
  }
  return { state: 'closed', label: 'Cerrado' };
}
function hoursTable(hours) {
  if (!hours || !Object.keys(hours).length) return '<p class="muted">La tienda no informó su horario.</p>';
  const today = argNow().dow;
  return '<table class="hours"><tbody>' + DAY_ORDER.map((d) => {
    const r = rangesFor(hours, d);
    return `<tr${d === today ? ' class="today"' : ''}><th scope="row">${DAYS[d]}</th><td>${r.length ? r.map((x) => `${esc(x[0])} a ${esc(x[1])}`).join(' · ') : 'Cerrado'}</td></tr>`;
  }).join('') + '</tbody></table>';
}
function hoursEditor(hours) {
  const h = hours && Object.keys(hours).length ? hours : DEFAULT_HOURS;
  return '<div class="hours-ed">' + DAY_ORDER.map((d) => {
    const r = rangesFor(h, d);
    const open = r.length > 0;
    const v = (i, j) => esc((r[i] && r[i][j]) || '');
    return `<div class="hrow" data-day="${d}">
      <label class="check"><input type="checkbox" class="h-open" ${open ? 'checked' : ''}> ${DAYS[d]}</label>
      <div class="htimes">
        <input type="time" class="h-a1" value="${v(0, 0)}" aria-label="${DAYS[d]} abre"><span>a</span><input type="time" class="h-b1" value="${v(0, 1)}" aria-label="${DAYS[d]} cierra">
        <span class="sep">y</span>
        <input type="time" class="h-a2" value="${v(1, 0)}" aria-label="${DAYS[d]} abre de nuevo"><span>a</span><input type="time" class="h-b2" value="${v(1, 1)}" aria-label="${DAYS[d]} cierra de nuevo">
      </div></div>`;
  }).join('') + '</div><p class="hint">Si cerrás al mediodía, completá los dos tramos. Dejá el segundo vacío si abrís de corrido.</p>';
}
function readHours(root) {
  const out = {};
  let any = false;
  for (const row of root.querySelectorAll('.hrow')) {
    const d = row.dataset.day;
    out[d] = [];
    if (!row.querySelector('.h-open').checked) continue;
    for (const k of ['1', '2']) {
      const a = row.querySelector('.h-a' + k).value, b = row.querySelector('.h-b' + k).value;
      if (!a && !b) continue;
      if (!a || !b || toMin(a) >= toMin(b)) return { error: `Revisá el horario del ${DAYS[Number(d)].toLowerCase()}: la hora de apertura tiene que ser anterior a la de cierre.` };
      out[d].push([a, b]);
    }
    if (!out[d].length) return { error: `Completá el horario del ${DAYS[Number(d)].toLowerCase()} o destildá el día.` };
    any = true;
  }
  if (!any) return { error: 'Tenés que abrir al menos un día.' };
  return { hours: out };
}

/* ---------- Contacto ---------- */
function safeInstagram(v) {
  const h = String(v || '').replace(/^@/, '').trim();
  return /^[A-Za-z0-9._]{1,30}$/.test(h) ? h : null;
}
function safeWeb(v) {
  try { const u = new URL(String(v || '')); return u.protocol === 'https:' ? u.href : null; } catch (e) { return null; }
}
const digits = (v) => String(v || '').replace(/\D/g, '');
function contactIcons(st) {
  const items = [];
  const ig = safeInstagram(st.instagram), web = safeWeb(st.web);
  const tel = String(st.phone || '').replace(/[^\d+]/g, ''), wa = digits(st.whatsapp);
  if (ig) items.push(`<a class="social" href="https://instagram.com/${esc(ig)}" target="_blank" rel="noopener noreferrer" aria-label="Instagram de la tienda">${ico('instagram')}<span>Instagram</span></a>`);
  if (web) items.push(`<a class="social" href="${esc(web)}" target="_blank" rel="noopener noreferrer" aria-label="Sitio web de la tienda">${ico('globe')}<span>Sitio web</span></a>`);
  if (wa.length >= 8 && wa.length <= 15) items.push(`<a class="social" href="https://wa.me/${esc(wa)}" target="_blank" rel="noopener noreferrer" aria-label="Escribir por WhatsApp">${ico('whatsapp')}<span>WhatsApp</span></a>`);
  if (tel.length >= 6) items.push(`<a class="social" href="tel:${esc(tel)}" aria-label="Llamar a la tienda">${ico('phone')}<span>Llamar</span></a>`);
  return items.length ? `<div class="socials">${items.join('')}</div>` : '';
}

/* ---------- Turnos ---------- */
function dowOf(dateStr) { return new Date(dateStr + 'T12:00:00-03:00').getUTCDay(); }
function nextDays(n) {
  const base = argNow().date, out = [];
  for (let i = 0; i < n; i++) {
    const d = new Date(base + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + i);
    const date = d.toISOString().slice(0, 10);
    out.push({ date, dow: d.getUTCDay(), label: `${d.getUTCDate()}/${d.getUTCMonth() + 1}` });
  }
  return out;
}
function slotsFor(hours, dateStr, dur, busy, step) {
  const out = [], st = step || 30, minStart = Date.now() + 30 * 60000;
  for (const [a, b] of rangesFor(hours, dowOf(dateStr))) {
    for (let m = toMin(a); m + dur <= toMin(b); m += st) {
      const hh = String(Math.floor(m / 60)).padStart(2, '0'), mm = String(m % 60).padStart(2, '0');
      const s = new Date(`${dateStr}T${hh}:${mm}:00-03:00`).getTime(), e = s + dur * 60000;
      if (s < minStart) continue;
      if (busy.some((x) => s < x.e && e > x.s)) continue;
      out.push({ iso: new Date(s).toISOString(), label: `${hh}:${mm}` });
    }
  }
  return out;
}
function fmtLocal(iso, withDay) {
  return new Date(iso).toLocaleString('es-AR', Object.assign({ timeZone: 'America/Argentina/Buenos_Aires', hour: '2-digit', minute: '2-digit' },
    withDay ? { weekday: 'long', day: '2-digit', month: '2-digit' } : {}));
}
function dayKeyLocal(iso) {
  return new Date(iso).toLocaleDateString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', weekday: 'long', day: '2-digit', month: 'long' });
}

/* ---------- Imágenes por rubro ---------- */
const CAT_SLUG = { 'Ropa': 'ropa', 'Calzado': 'calzado', 'Accesorios': 'accesorios', 'Relojes y joyas': 'relojes', 'Cartas y TCG': 'cartas',
  'Mangas y cómics': 'mangas', 'Figuras y coleccionables': 'figuras', 'Videojuegos': 'videojuegos', 'Cuidado personal': 'cuidado', 'Barbería': 'barberia', 'Otros': 'otros' };
const catImg = (cat) => 'img/cat/' + (CAT_SLUG[cat] || 'otros') + '.svg';

window.TF_LIB = {
  catImg,
  esc, ico, ICONS, SIZES, SIZE_LABEL, sizeTypeFor, sizesAvailable,
  DAYS, DAY_ORDER, DEFAULT_HOURS, openStatus, hoursTable, hoursEditor, readHours, rangesFor,
  safeInstagram, safeWeb, contactIcons, dowOf, nextDays, slotsFor, fmtLocal, dayKeyLocal, argNow
};
})();
