(() => {
const KEY = 'gis-costos-v1', $ = s => document.querySelector(s), main = $('#main');
let lista = [], puedeGuardar = true;
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const aviso = m => { $('#aviso').textContent = m; };
function cargar() {
  try { const t = localStorage.getItem(KEY); lista = t ? GIS.leerRespaldo(t) : []; GISX.cargar(t); if (t && JSON.parse(t).proyectos.some(p => !p.id)) guardar(); }
  catch { puedeGuardar = false; aviso('No se pudieron leer los datos del navegador. No se sobrescribirán; exporta un respaldo antes de cerrar.'); }
}
const paquete = () => JSON.stringify({ app: 'gis-costos', version: 1, exportado: new Date().toISOString(), proyectos: lista, ...GISX.datos() }, null, 2);
function guardar() {
  if (!puedeGuardar) return;
  const abierto = ruta().p; if (abierto) abierto.editado = new Date().toISOString();
  try { localStorage.setItem(KEY, paquete()); localStorage.setItem(KEY+'-pend', '1'); estado(); }
  catch { aviso('El navegador no permitió guardar. Exporta un respaldo ahora.'); }
}
function estado() {
  let f, pend; try { f = localStorage.getItem(KEY+'-fecha'); pend = localStorage.getItem(KEY+'-pend'); } catch {}
  $('#tam').textContent = (new Blob([paquete()]).size / 1024).toFixed(1) + ' KB';
  $('#respaldo').textContent = (f ? 'Último respaldo: ' + new Date(f).toLocaleString('es-GT') : 'Sin respaldo todavía') + (pend ? '. Hay cambios sin respaldar.' : '');
}
const ruta = () => { const [, id, tab] = location.hash.split('-'); return { p: lista.find(x => x.id === id), tab: tab || 'resumen' }; };
const money = (n, p) => esc(p.params.moneda) + ' ' + n.toLocaleString('es-GT', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pct = n => (n*100).toFixed(2) + ' %';
const input = (label, attrs, val, texto) => `<label>${label}<input ${attrs} ${texto ? 'type="text"' : 'type="number" min="0" step="any" inputmode="decimal"'} value="${esc(val)}"></label>`;
// Misma lista que la validación del Excel; conserva textos antiguos distintos
function categoria(n, i, val) {
  const base = ['Materiales','Equipos','Terceros','Otros'], igual = base.find(o => o.toLowerCase() === val.toLowerCase());
  const ops = ['', ...base, ...(val && !igual ? [val] : [])];
  return `<label>${n}<select data-t="compras" data-i="${i}" data-k="categoria">${ops.map(o => `<option value="${esc(o)}" ${o === (igual || val) ? 'selected' : ''}>${esc(o || 'Sin categoría')}</option>`).join('')}</select></label>`;
}
const NOM = { personal: ['técnico', 'Personal'], transporte: ['ruta', 'Transporte'], compras: ['compra', 'Compras'] };

function pintar() {
  const { p, tab } = ruta();
  const extra = GISX.vista(location.hash); if (extra !== null) { main.innerHTML = extra; return; }
  if (location.hash === '#dashboard') { main.innerHTML = GISDash.html(lista); return; }
  if (!p) { main.innerHTML = GISShell.vista(location.hash, lista); return; }
  const tabs = [['resumen','Resumen'],['personal','Personal'],['transporte','Transporte'],['compras','Compras'],['params','Parámetros'],['cot','Cotización'],['desv','Desviaciones']];
  let h = `<a href="#proyectos">Volver a proyectos</a>${input('Proyecto / cliente', 'data-nombre', p.nombre, 1)}<nav>${tabs.map(([k,n]) => `<a href="#p-${p.id}-${k}" ${k===tab?'aria-current="page"':''}>${n}</a>`).join('')}</nav>`;
  if (GIS.CAMPOS[tab]) {
    h += p[tab].map((r, i) => `<fieldset><legend>${NOM[tab][1]} ${i+1}</legend><div class="grid">${GIS.CAMPOS[tab].map(([k,n,t]) => k === 'categoria' ? categoria(n, i, r[k]) : input(n, `data-t="${tab}" data-i="${i}" data-k="${k}"`, r[k], t)).join('')}</div><div class="calc" data-fila="${i}"></div><button data-quitar="${i}">Quitar</button></fieldset>`).join('');
    h += `<button class="pri" data-agregar>Agregar ${NOM[tab][0]}</button><div class="calc" id="sub"></div>`;
  } else if (tab === 'params') {
    const q = p.params, f = (k, n, m = 1) => input(n, `data-q="${k}" data-m="${m}"`, +(q[k]*m).toFixed(8));
    h += `<p>Estos valores aplican solo a este proyecto. El ISR es una estimación.</p><div class="grid">${f('iva','IVA (%)',100)}${f('isr','ISR estimado (%)',100)}${f('meta','Margen neto objetivo (%)',100)}
    <label>Base ISR<select data-q="base">${['Ventas','Utilidad'].map(o => `<option ${q.base===o?'selected':''}>${o}</option>`).join('')}</select></label>${f('gastosAdmin','Gastos administrativos')}${f('factor','Factor laboral (multiplica el salario diario)')}${f('precioAlt','Precio alternativo sin IVA (0 = sugerido)')}${input('Moneda', 'data-q="moneda"', q.moneda, 1)}</div>`;
  } else if (tab === 'cot') h += GISCot.form(p);
  else if (tab === 'desv') h += '<div id="desv"></div>';
  else h += `<h2>Armar este proyecto</h2><div class="barra">${[['personal',`1. Personal (${p.colab.length + p.personal.length})`],['transporte',`2. Transporte (${p.transporte.length})`],['compras',`3. Compras (${p.compras.length})`],['params','4. Ajustar parámetros'],['cot','5. Crear cotización']].map(([k,n]) => `<a class="boton pri" href="#p-${p.id}-${k}">${n}</a>`).join('')}</div>` + `<p><button data-pdf="${p.id}">Descargar resumen en PDF</button></p>` + '<div id="res"></div><button data-borrar class="peligro">Eliminar proyecto</button>';
  main.innerHTML = h; GISX.decorar(p, tab); calcular();
}

function calcular() {
  const { p, tab } = ruta(); if (!p) return;
  GISX.calculado(p, tab);
  const s = GIS.resumen(p), m = n => money(n, p), par = (n, v) => `<div><dt>${n}</dt><dd>${v}</dd></div>`;
  main.querySelectorAll('[data-fila]').forEach(el => {
    const r = p[tab][el.dataset.fila];
    if (tab === 'personal') { const c = GIS.personal(r); el.textContent = `Calculado. Mano de obra ${money(c.mano,p)}; viáticos ${money(c.alim+c.hosp,p)}; seguro ${money(c.seg,p)}`; }
    else el.textContent = 'Total calculado ' + money(GIS[tab === 'compras' ? 'compra' : 'transporte'](r), p);
  });
  if ($('#hoja')) $('#hoja').innerHTML = GISCot.hoja(p, s, money);
  if ($('#sub')) $('#sub').innerHTML = tab === 'personal' ? `Mano de obra ${m(s.mano)}<br>Alimentación ${m(s.alim)}<br>Hospedaje ${m(s.hosp)}<br>Seguros ${m(s.seg)}` : tab === 'transporte' ? `Transporte y combustible ${m(s.trans)}` : `Materiales ${m(s.mat)}<br>Equipos ${m(s.equ)}<br>Terceros ${m(s.ter)}<br>Otros / sin categoría ${m(s.otros)}`;
  if (!$('#res')) return;
  const costos = [['Mano de obra',s.mano],['Alimentación',s.alim],['Hospedaje',s.hosp],['Seguros',s.seg],['Transporte y combustible',s.trans],['Materiales',s.mat],['Equipos',s.equ],['Servicios tercerizados',s.ter],['Otros / sin categoría',s.otros]];
  $('#res').innerHTML = `<section class="total"><span>Total a cobrar</span><strong>${m(s.cobrar)}</strong><b>${s.estado}</b><span>Margen neto ${pct(s.mNeto)}, meta ${pct(p.params.meta)}</span></section>
  ${1 - p.params.isr - p.params.meta <= 0 ? '<p class="error">ISR más margen objetivo llega a 100 % o más: la venta sugerida es 0. Revisa Parámetros.</p>' : ''}
  <h2>Costos</h2><dl>${costos.map(([n,v]) => par(n, m(v) + `<i style="width:${s.directos ? v/s.directos*100 : 0}%"></i>`)).join('')}${par('Total costos directos',m(s.directos))}${par('Gastos administrativos',m(s.admin))}${par('Costo total del proyecto',m(s.total))}</dl>
  <h2>Venta y utilidad</h2><dl>${par('Venta sugerida sin IVA',m(s.sugerida))}${par('Venta aplicada sin IVA',m(s.venta))}${par('IVA facturado',m(s.ivaF))}${par('Total a cobrar',m(s.cobrar))}${par('Utilidad bruta',m(s.bruta))}${par('Margen bruto',pct(s.mBruto))}${par('Utilidad antes de ISR',m(s.antes))}${par('ISR estimado',m(s.isrE))}${par('Utilidad neta',m(s.neta))}${par('Margen neto',pct(s.mNeto))}</dl>`;
}

main.addEventListener('input', e => {
  const el = e.target, d = el.dataset, { p, tab } = ruta();
  if (el.id === 'buscar') { main.querySelectorAll('.item').forEach(a => a.hidden = !a.querySelector('b').textContent.toLowerCase().includes(el.value.toLowerCase())); return; }
  if (!p) return;
  let v = el.value;
  if (el.type === 'number') {
    const malo = el.validity.badInput || +v < 0;
    el.setAttribute('aria-invalid', malo);
    aviso(malo ? 'Valor no válido: usa un número de 0 o más. No se aplicó.' : '');
    if (malo) return;
    v = +v;
  }
  if ('nombre' in d) p.nombre = v;
  else if (d.c) p.cot[d.c] = v;
  else if (d.q) p.params[d.q] = el.type === 'number' ? v / d.m : v;
  else if (d.t) p[d.t][d.i][d.k] = v;
  else return;
  guardar(); calcular();
});
main.addEventListener('change', e => { if (e.target.getAttribute('aria-invalid') === 'true') { pintar(); aviso('Se restauró el último valor válido.'); } });
main.addEventListener('submit', e => { e.preventDefault(); const p = GIS.proyecto({ nombre: e.target.n.value.trim(), params: { factor: GISX.datos().factor } }); p.editado = new Date().toISOString(); lista.push(p); guardar(); location.hash = `p-${p.id}-personal`; });
main.addEventListener('click', e => {
  const b = e.target.closest('button'), { p, tab } = ruta(); if (!b) return;
  const { duplicar, eliminar, pdf } = b.dataset;
  if (pdf) { GISPdf.descargar(lista.find(y => y.id === pdf)); return; }
  if (duplicar || eliminar) {
    const x = lista.find(y => y.id === (duplicar || eliminar));
    if (duplicar) lista.push({ ...structuredClone(x), id: GIS.uid(), nombre: x.nombre + ' (copia)' });
    else if (confirm(`¿Eliminar "${x.nombre}"?`)) lista = lista.filter(y => y !== x);
    guardar(); pintar(); return;
  }
  if (!p) return;
  if ('imprimir' in b.dataset) { print(); return; }
  if ('agregar' in b.dataset) p[tab].push(GIS.fila(tab));
  else if (b.dataset.quitar && confirm('¿Quitar esta fila?')) p[tab].splice(+b.dataset.quitar, 1);
  else if ('borrar' in b.dataset && confirm('¿Eliminar este proyecto? Exporta un respaldo antes si lo necesitas.')) { lista = lista.filter(x => x !== p); location.hash = 'proyectos'; }
  else return;
  guardar(); pintar();
});
$('#exportar').onclick = () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([paquete()], { type: 'application/json' }));
  a.download = `gis-respaldo-${new Date().toISOString().slice(0,19).replace(/:/g,'-')}.json`;
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  try { localStorage.setItem(KEY+'-fecha', new Date().toISOString()); localStorage.removeItem(KEY+'-pend'); } catch {}
  estado(); aviso('Respaldo descargado. Guárdalo fuera de este dispositivo.');
};
$('#importar').onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  try {
    const texto = await f.text(), nuevos = GIS.leerRespaldo(texto), ids = new Set(nuevos.map(x => x.id));
    const n = lista.filter(x => ids.has(x.id)).length;
    if (confirm(`Importar ${nuevos.length} proyecto(s). ${n} existente(s) se reemplazarán; los demás se conservan.`)) {
      lista = lista.filter(x => !ids.has(x.id)).concat(nuevos); GISX.importar(texto); guardar(); pintar(); aviso('Respaldo importado.');
    }
  } catch (err) { aviso('No se importó nada. ' + (err instanceof SyntaxError ? 'El archivo no es un JSON válido.' : err.message)); }
  e.target.value = '';
};
addEventListener('hashchange', () => { aviso(''); pintar(); scrollTo(0, 0); });
addEventListener('storage', () => { cargar(); pintar(); estado(); });
GISX.init({ lista: () => lista, actual: () => ruta().p, guardar, pintar, calcular });
cargar(); pintar(); estado();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
})();
