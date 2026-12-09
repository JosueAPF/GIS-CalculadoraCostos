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
  function inicio(l) {
    const g = Object.entries(GISDash.metricas(l)), al = l.flatMap(p => GISX.alertas(p).filter(a => a.severidad !== 'Info').map(a => ({ ...a, p })));
    const kpi = (n, v) => `<div><dt>${n}</dt><dd>${v}</dd></div>`;
    return titulo('Inicio', '<a class="boton pri" href="#proyectos">Nuevo proyecto</a>') +
      `<dl class="kpis">${kpi('Proyectos', l.length)}${kpi('Valor cotizado sin IVA', g.map(([m, x]) => money(x.venta, m)).join('<br>') || '—')}${kpi('Margen neto ponderado', g.map(([m, x]) => (g.length > 1 ? esc(m) + ' ' : '') + (x.venta ? (x.neta / x.venta * 100).toFixed(1) + ' %' : '—')).join('<br>') || '—')}${kpi('Alertas activas', al.length)}</dl>
      <h2>Últimos proyectos editados</h2>${l.length ? filas(recientes(l).slice(0, 6)) + '<p><a href="#proyectos">Ver todos los proyectos</a></p>' : vacio}
      <h2>Requiere atención</h2>${al.length ? '<div class="tabla">' + al.slice(0, 5).map(a => `<a class="item sev-${a.severidad}" href="#p-${a.p.id}"><b>${esc(a.p.nombre || 'Sin nombre')}</b><span>${a.mensaje}</span></a>`).join('') + '</div><p><a href="#alertas">Ver todas las alertas</a></p>' : '<p class="vacio">No hay alertas activas.</p>'}`;
  }
  function vista(hash, l) {
    if (hash === '#respaldos') return '';
    if (hash === '#config') return titulo('Configuración') + `<section class="panel"><h2>Control de desviaciones</h2><label>Exceso importante a partir de (%)<input type="number" min="0" step="any" data-x="umbral" value="${GISX.datos().umbral}"></label><p>IVA, ISR, meta, gastos administrativos y moneda se definen en los Parámetros de cada proyecto.</p></section>`;
    if (hash === '#proyectos') return titulo('Proyectos') + `<form id="nuevo" class="barra panel"><input name="n" required placeholder="Nombre del proyecto o cliente" aria-label="Proyecto / cliente"><button class="pri">Nuevo proyecto</button></form><input id="buscar" type="search" placeholder="Buscar proyecto" aria-label="Buscar proyecto">` + (l.length ? filas(recientes(l), true) : vacio);
    return inicio(l);
  }
  function marcar() {
    const h = location.hash, activo = h.startsWith('#p-') ? '#proyectos' : h || '#';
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
