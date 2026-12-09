// Dashboard: indicadores derivados de GIS.resumen. No guarda ni modifica datos.
(function (root) {
  const G = typeof module !== 'undefined' ? require('./calc.js') : root.GIS;
  const CATS = [['mano','Mano de obra'],['alim','Alimentación'],['hosp','Hospedaje'],['seg','Seguros'],['trans','Transporte y combustible'],['mat','Materiales'],['equ','Equipos'],['ter','Servicios tercerizados'],['otros','Otros / sin categoría'],['admin','Gastos administrativos']];
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  function analizar(p) {
    const s = G.resumen(p), q = p.params;
    // Precio con el que la utilidad neta estimada es cero
    const equilibrio = q.base === 'Utilidad' ? s.total : q.isr < 1 ? s.total / (1 - q.isr) : null;
    const alertas = [];
    if (s.estado === 'SIN DATOS') alertas.push('Sin venta calculada: no entra en los totales.');
    if (s.estado === 'BAJO META') alertas.push(s.sugerida > s.venta ? 'Bajo meta: falta subir el precio para alcanzarla.' : 'Bajo meta.');
    if (s.venta > 0 && s.neta < 0) alertas.push('Pérdida estimada.');
    if (p.transporte.some(r => r.km > 0 && !(r.rend > 0))) alertas.push('Hay rutas sin rendimiento: su combustible no se suma.');
    if (p.compras.some(r => !['materiales','equipos','terceros','otros'].includes(r.categoria.toLowerCase()))) alertas.push('Hay compras sin categoría reconocida.');
    return { p, s, equilibrio, alertas };
  }
  function metricas(lista) {
    const grupos = {};
    for (const a of lista.map(analizar)) {
      const g = grupos[a.p.params.moneda] ||= { items: [], n: 0, venta: 0, total: 0, neta: 0, iva: 0, cobrar: 0, meta: 0, costos: {} };
      g.items.push(a);
      const s = a.s;
      if (s.venta <= 0) continue;
      g.n++; g.venta += s.venta; g.total += s.total; g.neta += s.neta; g.iva += s.ivaF; g.cobrar += s.cobrar;
      if (s.estado === 'META CUMPLIDA') g.meta++;
      for (const [k] of CATS) g.costos[k] = (g.costos[k] || 0) + s[k];
    }
    return grupos;
  }
  function html(lista) {
    if (!lista.length) return '<h1>Indicadores</h1><p>Crea un proyecto o importa un respaldo para ver métricas.</p>';
    return '<h1>Indicadores</h1>' + Object.entries(metricas(lista)).map(([moneda, g]) => {
      const m = n => esc(moneda) + ' ' + n.toLocaleString('es-GT', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      const pct = n => (n * 100).toFixed(1) + ' %';
      const par = (n, v, barra) => `<div><dt>${n}</dt><dd>${v}${barra === undefined ? '' : `<i style="width:${barra * 100}%"></i>`}</dd></div>`;
      const orden = [...g.items].sort((a, b) => (a.s.venta > 0 ? a.s.mNeto : -Infinity) - (b.s.venta > 0 ? b.s.mNeto : -Infinity));
      const alertas = orden.filter(a => a.alertas.length);
      return `<section class="total"><span>Utilidad neta estimada (${esc(moneda)})</span><strong>${m(g.neta)}</strong><span>Margen neto ponderado ${pct(g.venta ? g.neta / g.venta : 0)}</span></section>
      <dl>${par('Proyectos con venta', `${g.n} de ${g.items.length}`)}${par('Cumplen la meta', `${g.meta} de ${g.n}`, g.n ? g.meta / g.n : 0)}${par('Venta sin IVA', m(g.venta))}${par('Costo total', m(g.total))}${par('IVA facturado', m(g.iva))}${par('Total a cobrar', m(g.cobrar))}${par('Venta promedio por proyecto', m(g.n ? g.venta / g.n : 0))}</dl>
      <h2>En qué se va el dinero</h2><dl>${CATS.map(([k, n]) => [n, g.costos[k] || 0]).filter(c => c[1] > 0).sort((a, b) => b[1] - a[1]).map(([n, v]) => par(n, `${m(v)} (${pct(v / g.total)})`, v / g.total)).join('') || par('Sin costos', m(0))}</dl>
      <h2>Requieren atención</h2>${alertas.length ? alertas.map(a => `<a class="item" href="#p-${a.p.id}"><b>${esc(a.p.nombre || 'Sin nombre')}</b>${a.alertas.map(t => `<span>${t}</span>`).join('')}</a>`).join('') : '<p>Ningún proyecto tiene alertas.</p>'}
      <h2>Rentabilidad por proyecto</h2><p>De menor a mayor margen neto.</p>${orden.filter(a => a.s.venta > 0).map(({ p, s, equilibrio }) => `<a class="item" href="#p-${p.id}"><b>${esc(p.nombre || 'Sin nombre')}</b><span>Margen neto ${pct(s.mNeto)} (meta ${pct(p.params.meta)}). ${s.estado}</span><span>Utilidad neta ${m(s.neta)}</span><span>Precio de equilibrio sin IVA ${equilibrio === null ? 'no calculable' : m(equilibrio)}</span><span>${s.sugerida <= 0 ? 'Meta no calculable: revisa ISR y margen' : s.venta - s.sugerida >= -0.005 ? 'Descuento posible sin bajar de la meta: ' + m(Math.max(0, s.venta - s.sugerida)) : 'Falta para la meta: ' + m(s.sugerida - s.venta)}</span></a>`).join('')}`;
    }).join('');
  }
  const api = { analizar, metricas, html };
  if (typeof module !== 'undefined') module.exports = api; else root.GISDash = api;
})(this);
