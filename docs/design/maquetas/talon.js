// Talón — maquetas. Pagos en memoria: cargar, perforar el talón y deshacer. Nada se guarda.
const COMPRAS = {
  riu:       { nombre: 'Hotel RIU', moneda: 'USD', total: 920.23,  pagado: 0 },
  disney:    { nombre: 'Disney',    moneda: 'USD', total: 2305.76, pagado: 760.16 },
  universal: { nombre: 'Universal', moneda: 'USD', total: 1942.20, pagado: 988.00 },
};
const QUIENES = ['Vos', 'Ana'];
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const PALABRA = { USD: 'dólares', ARS: 'pesos' };
const quieto = matchMedia('(prefers-reduced-motion: reduce)');

const r2 = n => Math.round(n * 100) / 100;
const fmt = n => n.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const falta = c => Math.max(0, r2(c.total - c.pagado));
// Redondea, pero nunca muestra 100% si todavía falta algo.
const pct = c => (!c.total ? 0 : falta(c) > 0 ? Math.min(99, Math.round((c.pagado / c.total) * 100)) : 100);
const decimos = c => (!c.total ? 0 : falta(c) > 0 ? Math.min(9, Math.round((c.pagado / c.total) * 10)) : 10);
const fecha = iso => { const [a, m, d] = iso.split('-'); return `${+d} ${MESES[m - 1]} ${a}`; };

// Acepta "1.545,60", "1545,6", "1545.60" y "450.000" (miles con punto).
function parse(s) {
  s = String(s).trim().replace(/\s/g, '');
  if (!s) return NaN;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (!/^\d+\.\d{1,2}$/.test(s)) s = s.replace(/\./g, '');
  return Number(s);
}
// "450,000" es ambiguo: en EE. UU. son 450 mil; acá serían 450 pesos. Se pregunta en vez de adivinar.
const dudoso = s => /^\d{1,3},\d{3}$/.test(String(s).trim());
console.assert(dudoso('450,000') && !dudoso('450,00') && !dudoso('1.545,60'), 'dudoso');
console.assert(parse('1.545,60') === 1545.6 && parse('450.000') === 450000 && parse('300.5') === 300.5 &&
  parse('12') === 12 && Number.isNaN(parse('')) && Number.isNaN(parse('abc')), 'parse');

function viaje(estado) {
  const t = { moneda: 'USD', total: 0, pagado: 0 };
  // Lo pagado de más en una compra no descuenta lo que se debe en otra.
  for (const c of Object.values(estado)) { t.total += c.total; t.pagado += Math.min(c.pagado, c.total); }
  return t;
}

function contar(el, de, a, f, mover) {
  if (!mover || quieto.matches || de === a) { el.textContent = f(a); return; }
  const t0 = performance.now(), dur = 700;
  const paso = t => {
    const p = Math.max(0, Math.min(1, (t - t0) / dur)); // el primer cuadro puede traer un t anterior a t0
    el.textContent = f(p === 1 ? a : de + (a - de) * (1 - Math.pow(2, -10 * p)));
    if (p < 1) requestAnimationFrame(paso);
  };
  requestAnimationFrame(paso);
}

function perforar(holes, de, a, mover) {
  [...holes.children].forEach((h, k) => {
    h.classList.toggle('p', k < a);
    h.classList.remove('punch');
    if (mover && k >= de && k < a) {
      void h.offsetWidth; // reinicia la animación
      h.style.setProperty('--d', `${(k - de) * 90}ms`);
      h.classList.add('punch');
    }
  });
}

function pintar(raiz, antes, despues, mover) {
  const m = despues.moneda;
  // Solo lo que es de esta raíz: una compra puede estar anidada dentro del total del viaje.
  const de = sel => [...raiz.querySelectorAll(sel)].filter(e => e.closest('[data-compra],[data-viaje]') === raiz);
  de('[data-v=falta]').forEach(e => contar(e, falta(antes), falta(despues), v => `${m} ${fmt(v)}`, mover));
  de('[data-v=pagado]').forEach(e => contar(e, Math.min(antes.pagado, antes.total), Math.min(despues.pagado, despues.total), v => `${m} ${fmt(v)}`, mover));
  de('[data-v=pct]').forEach(e => contar(e, pct(antes), pct(despues), v => `${Math.round(v)}%`, mover));
  de('.holes').forEach(h => perforar(h, decimos(antes), decimos(despues), mover));
  raiz.classList.toggle('done', despues.pagado >= despues.total);
}

function historial(p, signo) {
  const ul = document.querySelector(`[data-hist="${p.id}"]`);
  if (!ul) return;
  if (signo < 0) { p.li?.remove(); ul.querySelector('.vacio')?.toggleAttribute('hidden', ul.children.length > 1); return; }
  ul.querySelector('.vacio')?.setAttribute('hidden', '');
  const extra = p.moneda !== COMPRAS[p.id].moneda
    ? (p.cubre ? ` · cubrió USD ${fmt(p.cubre)}` : ' · falta saber cuánto cubrió') : '';
  p.li = document.createElement('li');
  p.li.className = 'nuevo';
  p.li.innerHTML = `<button type="button" class="pay"><b><span class="vh">Nuevo: </span>${p.moneda} ${fmt(p.monto)}</b><span class="mute">${fecha(p.fecha)} · ${p.quien}${extra}</span></button>`;
  ul.append(p.li);
}

function aplicar(p, signo) {
  const antes = structuredClone(COMPRAS);
  if (p.cubre) COMPRAS[p.id].pagado = r2(COMPRAS[p.id].pagado + signo * p.cubre);
  const mover = signo > 0;
  document.querySelectorAll(`[data-compra="${p.id}"]`).forEach(el => {
    pintar(el, antes[p.id], COMPRAS[p.id], mover);
    el.classList.toggle('fresh', mover);
  });
  document.querySelectorAll('[data-viaje]').forEach(el => {
    pintar(el, viaje(antes), viaje(COMPRAS), mover);
    el.classList.toggle('fresh', mover);
  });
  historial(p, signo);
  // Que el pago nuevo quede a la vista y no debajo del aviso.
  if (mover) p.li?.scrollIntoView({ block: 'center', behavior: quieto.matches ? 'auto' : 'smooth' });
}

let aviso, reloj;
function avisar(p, opener) {
  aviso?.remove(); clearTimeout(reloj);
  aviso = document.createElement('div');
  aviso.className = 'toast';
  aviso.setAttribute('role', 'status');
  aviso.innerHTML = `<span>Pago cargado en ${COMPRAS[p.id].nombre}: ${p.moneda} ${fmt(p.monto)}.</span><button type="button">Deshacer</button>`;
  aviso.querySelector('button').onclick = () => { aplicar(p, -1); aviso.remove(); opener?.focus(); };
  document.body.append(aviso);
  // No se va mientras el puntero o el foco estén encima (para llegar a "Deshacer" con Tab).
  const irse = ms => { clearTimeout(reloj); reloj = setTimeout(() => aviso.remove(), ms); };
  aviso.addEventListener('mouseenter', () => clearTimeout(reloj));
  aviso.addEventListener('focusin', () => clearTimeout(reloj));
  aviso.addEventListener('mouseleave', () => irse(4000));
  aviso.addEventListener('focusout', () => irse(4000));
  irse(9000);
}

// Hoja para cargar un pago
let hoja, form, actual = null, opener = null;
function armarHoja() {
  hoja = document.createElement('dialog');
  hoja.className = 'sheet';
  hoja.setAttribute('aria-labelledby', 'hoja-t');
  hoja.innerHTML = `
  <form class="panel" novalidate>
    <div class="head"><h2 class="title" id="hoja-t">Cargá un pago</h2>
      <button type="button" class="x" data-cerrar aria-label="Cerrar"><svg class="ico" viewBox="0 0 16 16"><path d="M4 4l8 8M12 4l-8 8"/></svg></button></div>
    <fieldset class="field elegir"><legend>¿De qué compra?</legend><div class="chips">${
      Object.entries(COMPRAS).map(([id, c]) => `<label class="chip"><input type="radio" name="compra" value="${id}"><span>${c.nombre}</span></label>`).join('')
    }</div></fieldset>
    <p class="mute cuanto"></p>
    <div class="pair">
      <label class="field"><span>Monto</span><input name="monto" inputmode="decimal" autocomplete="off" required></label>
      <label class="field"><span>Moneda</span><select name="moneda"><option>USD</option><option>ARS</option></select></label>
    </div>
    <button type="button" class="todo" hidden></button>
    <div class="equiv" hidden>
      <label class="field"><span class="equiv-t"></span><input name="equiv" inputmode="decimal" autocomplete="off"></label>
      <label class="check"><input type="checkbox" name="nose"> Todavía no lo sé</label>
      <p class="sm mute">Lo ves en el resumen de la tarjeta. Si todavía no llegó, lo completás después.</p>
    </div>
    <div class="pair who">
      <label class="field"><span>Fecha</span><input type="date" name="fecha"></label>
      <fieldset class="field"><legend>Pagó</legend><div class="chips">${
        QUIENES.map((q, i) => `<label class="chip"><input type="radio" name="quien" value="${q}"${i ? '' : ' checked'}><span>${q}</span></label>`).join('')
      }</div></fieldset>
    </div>
    <p class="after" aria-live="polite"></p>
    <p class="err" role="alert" hidden></p>
    <div class="foot"><button type="button" class="btn" data-cerrar>Cancelar</button><button type="submit" class="btn solid">Cargá el pago</button></div>
  </form>`;
  document.body.append(hoja);
  form = hoja.querySelector('form');
  hoja.querySelectorAll('[data-cerrar]').forEach(b => (b.onclick = () => hoja.close()));
  form.addEventListener('input', e => { if (e.target.name === 'compra') elegir(e.target.value); else revisar(); });
  form.querySelector('.todo').onclick = () => {
    const c = COMPRAS[actual];
    form.moneda.value = c.moneda;
    form.monto.value = fmt(falta(c));
    revisar();
  };
  form.addEventListener('submit', guardar);
  // Al salir del campo, el monto se reescribe como se va a guardar.
  for (const campo of [form.monto, form.equiv]) campo.addEventListener('blur', () => {
    const n = parse(campo.value);
    if (!dudoso(campo.value) && n > 0) campo.value = fmt(n);
  });
}

function cubierto() { // cuánto baja la deuda: número, null si no se sabe todavía, undefined si falta un dato
  const c = COMPRAS[actual], m = parse(form.monto.value);
  if (!c || !(m > 0) || dudoso(form.monto.value) || dudoso(form.equiv.value)) return undefined;
  if (form.moneda.value === c.moneda) return m;
  if (form.nose.checked) return null;
  const e = parse(form.equiv.value);
  return e > 0 ? e : undefined;
}

function revisar() {
  const c = COMPRAS[actual], after = form.querySelector('.after');
  form.querySelector('.equiv').hidden = !c || form.moneda.value === c.moneda;
  form.equiv.disabled = form.nose.checked;
  form.querySelector('.err').hidden = true;
  const raro = [form.monto, form.equiv].find(f => dudoso(f.value));
  if (raro) { after.textContent = `¿Quisiste decir ${raro.value.trim().replace(',', '.')}? Acá la coma separa los centavos.`; return; }
  const v = cubierto();
  if (!c || v === undefined) { after.textContent = ''; return; }
  const carga = `Cargás ${form.moneda.value} ${fmt(parse(form.monto.value))}. `;
  if (v === null) { after.textContent = carga + 'Queda sin restar de lo que falta hasta que sepas cuánto cubrió.'; return; }
  const resto = r2(falta(c) - v);
  after.textContent = carga + (resto < 0 ? `Ojo: es ${c.moneda} ${fmt(-resto)} más de lo que falta.`
    : resto === 0 ? 'Con este pago, la compra queda paga.'
    : `Después de este pago faltan ${c.moneda} ${fmt(resto)}.`);
}

function elegir(id) {
  actual = id;
  const c = COMPRAS[id], cuanto = form.querySelector('.cuanto'), todo = form.querySelector('.todo');
  hoja.querySelector('#hoja-t').textContent = c ? `Cargá un pago · ${c.nombre}` : 'Cargá un pago';
  if (!c) { cuanto.textContent = 'Elegí la compra y te digo cuánto falta.'; todo.hidden = true; revisar(); return; }
  cuanto.textContent = `Falta ${c.moneda} ${fmt(falta(c))} de ${c.moneda} ${fmt(c.total)}.`;
  form.moneda.value = c.moneda;
  form.querySelector('.equiv-t').textContent = `¿Cuántos ${PALABRA[c.moneda]} cubrió?`;
  todo.hidden = falta(c) <= 0;
  todo.textContent = `Todo lo que falta: ${c.moneda} ${fmt(falta(c))}`;
  revisar();
}

function abrir(id, desde) {
  if (!hoja) armarHoja();
  opener = desde;
  form.reset();
  const hoy = new Date(); hoy.setMinutes(hoy.getMinutes() - hoy.getTimezoneOffset());
  form.fecha.value = hoy.toISOString().slice(0, 10);
  form.querySelector('.elegir').hidden = !!id;
  elegir(id || null);
  hoja.showModal();
  (id ? form.monto : form.querySelector('[name=compra]')).focus();
}

function guardar(e) {
  e.preventDefault();
  const c = COMPRAS[actual], m = parse(form.monto.value), v = cubierto(), err = form.querySelector('.err');
  const falla = !c ? 'Elegí de qué compra es el pago.'
    : dudoso(form.monto.value) || dudoso(form.equiv.value) ? 'Revisá el monto: acá la coma separa los centavos (450.000 son 450 mil).'
    : !(m > 0) ? 'Poné cuánto pagaste.'
    : v === undefined ? `Poné cuántos ${PALABRA[c.moneda]} cubrió, o marcá "Todavía no lo sé".` : '';
  if (falla) { err.textContent = falla; err.hidden = false; return; }
  const p = { id: actual, monto: m, moneda: form.moneda.value, cubre: v, fecha: form.fecha.value || '2026-11-13', quien: form.quien.value };
  hoja.close();
  aplicar(p, +1);
  avisar(p, opener);
}

// QR en grande (Hoy)
function grande(id) {
  const d = document.createElement('dialog');
  d.className = 'big';
  d.setAttribute('aria-label', 'Código QR en grande');
  d.innerHTML = `${document.getElementById(id).innerHTML}<p class="sm mute">Subí el brillo del teléfono para que lo lean mejor.</p><button type="button" class="btn solid wide">Listo</button>`;
  d.querySelector('button').onclick = () => d.close();
  d.addEventListener('close', () => d.remove());
  document.body.append(d);
  d.showModal();
}

document.addEventListener('click', e => {
  const pagar = e.target.closest('[data-pagar]');
  if (pagar) { e.preventDefault(); abrir(pagar.dataset.pagar, pagar); return; }
  const qr = e.target.closest('[data-grande]');
  if (qr) grande(qr.dataset.grande);
});
