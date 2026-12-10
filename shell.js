// Navegación, Inicio, lista de proyectos y páginas de administración. Solo presentación.
(function () {
  const $ = s => document.querySelector(s), esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const money = (n, m) => `${esc(m)} ${n.toLocaleString('es-GT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  function badge(s) {
    const [c, t] = s.estado === 'SIN DATOS' ? ['gris', 'Sin datos'] : s.neta < 0 ? ['rojo', 'Pérdida'] : s.estado === 'META CUMPLIDA' ? ['verde', 'Rentable'] : ['ambar', 'Bajo meta'];
    return `<span class="badge ${c}">${t}</span>`;
  }
  const recientes = l => [...l].reverse().sort((a, b) => (b.editado || '').localeCompare(a.editado || ''));
  function filas(l, acciones) {
    return `<div class="tabla">${l.map(p => { const s = GIS.resumen(p); return `<article class="item"><div class="nom"><a href="#p-${p.id}"><b>${esc(p.nombre || 'Sin nombre')}</b></a><small>${p.editado ? 'Editado ' + new Date(p.editado).toLocaleDateString('es-GT') : 'Sin fecha de edición'}</small></div>
      <div><small>Total a cobrar</small>${money(s.cobrar, p.params.moneda)}</div><div><small>Margen neto</small>${s.venta > 0 ? (s.mNeto * 100).toFixed(1) + ' %' : '—'}</div><div>${badge(s)}</div>
      ${acciones ? `<details><summary>Acciones</summary><div class="barra"><a href="#p-${p.id}">Abrir</a><a href="#p-${p.id}-cot">Cotización</a><button data-pdf="${p.id}">Descargar PDF</button><button data-duplicar="${p.id}">Duplicar</button><button class="peligro" data-eliminar="${p.id}">Eliminar</button></div></details>` : ''}</article>`; }).join('')}</div>`;
  }
  const titulo = (t, extra = '') => `<div class="titulo"><h1>${t}</h1>${extra}</div>`;
  const vacio = '<p class="vacio">Aún no hay proyectos. Crea el primero en Proyectos o restaura un respaldo en Administración.</p>';
  const cobro = p => p.cot.estado === 'Pendiente' ? 0 : Math.max(0, GIS.resumen(p).cobrar - p.cot.anticipo - p.cot.pagos);
  const suma = (l, f) => { const g = {}; for (const p of l) g[p.params.moneda] = (g[p.params.moneda] || 0) + f(p); return Object.entries(g).map(([m, n]) => money(n, m)).join('<br>') || '—'; };
  const tabla = (cab, filas) => `<div class="tabla ancha"><table><tr>${cab.map(c => `<th>${c}</th>`).join('')}</tr>${filas.map(f => `<tr>${f.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</table></div>`;
  const enlace = (p, tab) => `<a href="#p-${p.id}${tab}">${esc(p.nombre || 'Sin nombre')}</a>`;
  const control = l => tabla(['Número','Proyecto','Estado','Total','Anticipo','Pendiente de cobro'], l.map(p => [esc(p.cot.numero || '—'), enlace(p, '-cot'), p.cot.estado, money(GIS.resumen(p).cobrar, p.params.moneda), money(p.cot.anticipo, p.params.moneda), money(cobro(p), p.params.moneda)]));
  function inicio(l) {
    const al = l.flatMap(p => GISX.alertas(p).filter(a => a.severidad !== 'Info').map(a => ({ ...a, p }))), n = e => l.filter(p => p.cot.estado === e).length;
    const kpi = (t, v) => `<div><dt>${t}</dt><dd>${v}</dd></div>`;
    return '<img class="banner" src="img/banner.webp" alt="Gladiator Industrial Services">' + titulo('Inicio', '<a class="boton pri" href="#cotizaciones">Nueva cotización</a>') +
      `<dl class="kpis">${kpi('Cotizaciones activas', n('Pendiente') + n('En ejecución'))}${kpi('Pendientes', n('Pendiente'))}${kpi('En ejecución', n('En ejecución'))}${kpi('Finalizadas', n('Finalizada'))}${kpi('Total cotizado con IVA', suma(l, p => GIS.resumen(p).cobrar))}${kpi('Anticipos recibidos', suma(l, p => p.cot.anticipo))}${kpi('Pendiente de cobro', suma(l, cobro))}</dl>
      <h2>Cuadro de control de cotizaciones</h2>${l.length ? control(recientes(l).slice(0, 8)) : vacio}
      <h2>Requiere atención</h2>${al.length ? '<div class="tabla">' + al.slice(0, 5).map(a => `<a class="item sev-${a.severidad}" href="#p-${a.p.id}"><b>${esc(a.p.nombre || 'Sin nombre')}</b><span>${a.mensaje}</span></a>`).join('') + '</div>' : '<p class="vacio">No hay alertas activas.</p>'}`;
  }
  const alta = '<form id="nuevo" class="barra panel"><input name="n" required placeholder="Nombre del proyecto o cliente" aria-label="Proyecto / cliente"><button class="pri">Crear</button></form>';
  function vista(hash, l) {
    if (hash === '#respaldos') return '';
    if (hash === '#cotizaciones') return titulo('Cotizaciones') + alta + (l.length ? control(recientes(l)) : vacio);
    if (hash === '#costos') return titulo('Costos y utilidad', '<a class="boton" href="#dashboard">Ver indicadores</a>') + (l.length ? tabla(['Proyecto','Costo total','Venta sin IVA','Utilidad neta','Margen','Situación'], recientes(l).map(p => { const s = GIS.resumen(p), m = n => money(n, p.params.moneda); return [enlace(p, ''), m(s.total), m(s.venta), m(s.neta), s.venta ? (s.mNeto * 100).toFixed(1) + ' %' : '—', badge(s)]; })) : vacio);
    if (hash === '#config') return titulo('Configuración') + `<section class="panel"><h2>Tipos de técnico</h2><ul>${GISX.datos().tipos.map((t, i) => `<li>${esc(t)} ${GISX.esBase(t) ? '' : `<button class="peligro" data-deltipo="${i}">Eliminar</button>`}</li>`).join('')}</ul><div class="barra"><input id="nuevotipo" placeholder="Ej. Técnico 8 - Electricista" aria-label="Nuevo tipo de técnico"><button class="pri" data-addtipo>Agregar tipo</button></div></section>
    <section class="panel"><label>Factor laboral para proyectos nuevos<input type="number" min="0" step="any" data-x="factor" value="${GISX.datos().factor}"></label><h2>Control de desviaciones</h2><label>Exceso importante a partir de (%)<input type="number" min="0" step="any" data-x="umbral" value="${GISX.datos().umbral}"></label><p>IVA, ISR, meta, gastos administrativos y moneda se definen en los Parámetros de cada proyecto.</p></section>`;
    if (hash === '#proyectos') return titulo('Proyectos') + alta + `<input id="buscar" type="search" placeholder="Buscar proyecto" aria-label="Buscar proyecto">` + (l.length ? filas(recientes(l), true) : vacio);
    return inicio(l);
  }
  function marcar() {
    const h = location.hash, activo = h.startsWith('#p-') ? '#proyectos' : h === '#dashboard' ? '#costos' : h || '#';
    document.querySelectorAll('#side nav a').forEach(a => a.getAttribute('href') === activo ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    $('#respaldos').hidden = h !== '#respaldos'; menu(false);
  }
  const menu = v => { document.body.classList.toggle('menu', v); $('#hamb').setAttribute('aria-expanded', v); };
  $('#hamb').onclick = () => menu(!document.body.classList.contains('menu'));
  $('#velo').onclick = () => menu(false);
  addEventListener('keydown', e => { if (e.key === 'Escape') menu(false); });
  addEventListener('hashchange', marcar);
  $('#validar').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try { const n = GIS.leerRespaldo(await f.text()).length; $('#resultado').textContent = `Archivo válido: ${f.name}, ${n} proyecto(s). No se importó nada.`; }
    catch (err) { $('#resultado').textContent = 'Archivo no válido: ' + (err instanceof SyntaxError ? 'no es un JSON.' : err.message); }
    e.target.value = '';
  };
  marcar();
  window.GISShell = { vista };
})();
