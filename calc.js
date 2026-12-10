// Única implementación de las reglas del Excel GIS (sin redondeos intermedios).
(function (root) {
  const DEF = { iva: 0.12, isr: 0.07, meta: 0.45, base: 'Ventas', gastosAdmin: 0, precioAlt: 0, factor: 1, moneda: 'GTQ' };
  const CAMPOS = {
    personal: [['cargo','Técnico / cargo',1],['cantidad','Cantidad'],['dias','Días'],['costoDia','Costo diario'],['alimDia','Alimentación diaria'],['noches','Noches'],['hotel','Hotel por noche'],['seguro','Seguro por técnico']],
    transporte: [['destino','Destino / ruta',1],['km','Km ida'],['trayectos','Trayectos por viaje'],['viajes','Viajes'],['vehiculos','Vehículos'],['rend','Km por galón'],['precio','Precio por galón'],['otros','Otros gastos']],
    compras: [['descripcion','Descripción',1],['categoria','Categoría',1],['proveedor','Proveedor',1],['cantidad','Cantidad'],['costo','Costo unitario']]
  };
  const personal = r => ({ mano: r.cantidad*r.dias*r.costoDia, alim: r.cantidad*r.dias*r.alimDia, hosp: r.cantidad*r.noches*r.hotel, seg: r.cantidad*r.seguro });
  // PagoDiario = salario / 30; el factor laboral lo convierte en costo
  const colaborador = (r, factor) => { const diario = r.salarioMensual / 30 * factor; return { diario, mano: diario*r.diasTrabajo, alim: r.alimentacionDiaria*r.diasAlimentacion, hosp: r.hospedajeDiario*r.diasHospedaje, seg: r.aplicaSeguro ? r.seguro : 0 }; };
  const transporte = r => (r.rend > 0 ? r.km*r.trayectos*r.viajes*r.vehiculos/r.rend*r.precio : 0) + r.otros;
  const compra = r => r.cantidad*r.costo;
  function resumen(p) {
    const q = p.params, sum = (a, f) => a.reduce((t, r) => t + f(r), 0);
    const s = {
      mano: sum(p.personal, r => personal(r).mano), alim: sum(p.personal, r => personal(r).alim),
      hosp: sum(p.personal, r => personal(r).hosp), seg: sum(p.personal, r => personal(r).seg),
      trans: sum(p.transporte, transporte)
    };
    const es = (r, c) => r.categoria.toLowerCase() === c.toLowerCase(); // como SUMIF
    for (const r of p.colab || []) { const c = colaborador(r, q.factor ?? 1); for (const k of ['mano','alim','hosp','seg']) s[k] += c[k]; }
    const cat = c => sum(p.compras.filter(r => es(r, c)), compra);
    s.mat = cat('Materiales'); s.equ = cat('Equipos'); s.ter = cat('Terceros');
    s.otros = sum(p.compras.filter(r => !['Materiales','Equipos','Terceros'].some(c => es(r, c))), compra);
    s.directos = s.mano+s.alim+s.hosp+s.seg+s.trans+s.mat+s.equ+s.ter+s.otros;
    s.admin = q.gastosAdmin; s.total = s.directos + s.admin;
    const d = 1 - q.isr - q.meta;
    s.sugerida = d > 0 ? (q.base === 'Utilidad' ? s.total*(1-q.isr)/d : s.total/d) : 0;
    s.venta = q.precioAlt > 0 ? q.precioAlt : s.sugerida;
    s.ivaF = s.venta*q.iva; s.cobrar = s.venta + s.ivaF;
    s.bruta = s.venta - s.directos; s.mBruto = s.venta ? s.bruta/s.venta : 0;
    s.antes = s.bruta - s.admin;
    s.isrE = Math.max(0, (q.base === 'Utilidad' ? s.antes : s.venta)*q.isr);
    s.neta = s.antes - s.isrE; s.mNeto = s.venta ? s.neta/s.venta : 0;
    s.estado = s.venta <= 0 ? 'SIN DATOS' : s.mNeto + 0.0000001 >= q.meta ? 'META CUMPLIDA' : 'BAJO META';
    return s;
  }
  const num = v => Number.isFinite(+v) && +v >= 0 ? +v : 0;
  const txt = v => typeof v === 'string' ? v : '';
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const fila = (tipo, r = {}) => Object.fromEntries(CAMPOS[tipo].map(([k,, t]) => [k, t ? txt(r[k]) : num(r[k])]));
  function proyecto(p = {}) {
    const q = Object.assign({}, DEF, p.params);
    for (const k of ['iva','isr','meta','gastosAdmin','precioAlt','factor']) q[k] = num(q[k]);
    q.base = q.base === 'Utilidad' ? 'Utilidad' : 'Ventas'; q.moneda = txt(q.moneda) || 'GTQ';
    const out = { id: typeof p.id === 'string' && /^[a-z0-9]+$/i.test(p.id) ? p.id : uid(), nombre: txt(p.nombre), params: q };
    out.cot = Object.fromEntries(['numero','fecha','cliente','atencion','validez','descripcion','condiciones'].map(k => [k, txt((p.cot || {})[k])]));
    const c = p.cot || {};
    out.cot.estado = ['Pendiente','En ejecución','Finalizada'].includes(c.estado) ? c.estado : 'Pendiente';
    out.cot.anticipo = num(c.anticipo); out.cot.pagos = num(c.pagos);
    out.colab = (Array.isArray(p.colab) ? p.colab : []).filter(Boolean).map(r => ({ colaboradorId: txt(r.colaboradorId), nombre: txt(r.nombre), aplicaSeguro: r.aplicaSeguro === true,
      ...Object.fromEntries(['salarioMensual','alimentacionDiaria','hospedajeDiario','seguro','diasTrabajo','diasAlimentacion','diasHospedaje'].map(k => [k, num(r[k])])),
      ...(r.real ? { real: Object.fromEntries(Object.entries(r.real).map(([k, v]) => [k, num(v)])) } : {}) }));
    for (const t in CAMPOS) out[t] = (Array.isArray(p[t]) ? p[t] : []).map(r => fila(t, r || {}));
    return out;
  }
  function leerRespaldo(json) {
    const d = JSON.parse(json);
    if (!d || d.app !== 'gis-costos' || d.version !== 1 || !Array.isArray(d.proyectos)) throw new Error('No es un respaldo GIS compatible.');
    return d.proyectos.map(p => proyecto(p || {}));
  }
  const api = { CAMPOS, colaborador, personal, transporte, compra, resumen, proyecto, fila, leerRespaldo, uid };
  if (typeof module !== 'undefined') module.exports = api; else root.GIS = api;
})(this);
