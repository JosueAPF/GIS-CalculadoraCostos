// Plantillas, catálogo, control (presupuesto vs real) y alertas. No modifica las fórmulas de calc.js.
(function () {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), $ = s => document.querySelector(s);
  const MAP = { cargo:'cargo', cantidad:'cantidad', dias:'dias', costoDia:'costoDiario', alimDia:'alimentacionDiaria', noches:'noches', hotel:'hotelPorNoche', seguro:'seguroPorTecnico' };
  const SIN = 'Técnico 7 - Sin especificar';
  const TIPOS = [...['Mecánica Industrial General','Automatización','Soldador','Mantenimiento A','Mantenimiento B','Temporal'].map((n, i) => `Técnico ${i + 1} - ${n}`), SIN];
  const unirTipos = l => [...new Set([...TIPOS, ...(Array.isArray(l) ? l : []).map(x => String(x).trim()).filter(Boolean)])];
  const completo = c => `${c.nombre} ${c.apellido}`.trim();
  const falta = c => { const f = ['nombre','apellido','dpi'].filter(k => !c[k].trim()).map(k => k === 'dpi' ? 'DPI' : k), d = c.dpi.replace(/\s/g, ''); return [f.length ? 'Falta: ' + f.join(', ') + '.' : '', d && !/^\d{13}$/.test(d) ? 'El DPI debe tener 13 dígitos.' : d && db.colaboradores.some(x => x !== c && x.dpi.replace(/\s/g, '') === d) ? 'Este DPI ya está registrado.' : ''].join(' ').trim(); };
  const S = {
    colaboradores: [['nombre','Nombre','txt'],['apellido','Apellido','txt'],['dpi','DPI','txt'],['tipo','Tipo de técnico','tipo'],['salarioMensual','Salario mensual','num'],['alimentacionDiariaDefault','Alimentación diaria','num'],['hospedajeDiarioDefault','Hospedaje diario','num'],['seguroDefault','Seguro','num'],['activo','Activo','bool']],
    integrantes: GIS.CAMPOS.personal.map(([k, n, t]) => [MAP[k], n, t ? 'txt' : 'num']),
    materiales: [['nombre','Nombre','txt'],['categoria','Categoría','cat'],['costoUnitarioReferencia','Costo unitario de referencia','num'],['proveedorPreferido','Proveedor preferido','prov']],
    proveedores: [['nombre','Nombre','txt'],['telefono','Teléfono','txt'],['correo','Correo','txt'],['observaciones','Observaciones','txt']]
  };
  const REAL = { personal: [['diasReales','Días reales'],['nochesReales','Noches reales']], compras: [['cantidadReal','Cantidad real'],['costoReal','Costo unitario real']], transporte: [['real','Gasto real de la ruta']] };
  const num = v => Number.isFinite(+v) && +v >= 0 ? +v : 0;
  const limpio = (tipo, o = {}) => Object.fromEntries(S[tipo].map(([k,, t]) => [k, t === 'num' ? num(o[k]) : t === 'bool' ? o[k] !== false : t === 'tipo' ? String(o[k] || SIN) : String(o[k] ?? '')]));
  const conId = (o, extra) => ({ id: /^[a-z0-9]+$/i.test(String(o.id || '')) ? String(o.id) : GIS.uid(), ...extra });
  const arr = a => Array.isArray(a) ? a.filter(Boolean) : [];
  const normal = d => ({
    plantillas: arr(d.plantillas).map(t => conId(t, { nombre: String(t.nombre || ''), descripcion: String(t.descripcion || ''), integrantes: arr(t.integrantes).map(i => limpio('integrantes', i)) })),
    catalogo: Object.fromEntries(['materiales','proveedores'].map(k => [k, arr(d.catalogo?.[k]).map(o => conId(o, limpio(k, o)))])),
    colaboradores: arr(d.colaboradores).map(o => conId(o, limpio('colaboradores', o))),
    factor: num(d.factor) || 1,
    tipos: unirTipos(d.tipos),
    umbral: d.umbral === undefined ? 10 : num(d.umbral)
  });
  // El historial de precios se conserva aparte de los campos de contacto
  const base = normal, conPrecios = d => { const n = base(d); n.catalogo.proveedores.forEach((p, i) => p.precios = GISProv.limpiar(arr(d.catalogo?.proveedores)[i]?.precios)); return n; };
  let db = conPrecios({}), api;

  // Conserva los datos nuevos que la normalización original no conoce
  const leer = GIS.leerRespaldo;
  GIS.leerRespaldo = json => {
    const crudo = JSON.parse(json).proyectos;
    return leer(json).map((p, n) => {
      const o = crudo[n] || {}; p.control = o.control === true; p.editado = typeof o.editado === 'string' ? o.editado : '';
      for (const t in REAL) p[t].forEach((r, i) => {
        const x = o[t]?.[i]?.real; if (!x) return;
        r.real = Object.fromEntries(REAL[t].filter(([k]) => x[k] !== undefined).map(([k]) => [k, num(x[k])]));
      });
      return p;
    });
  };

  const CATS = [['mano','Mano de obra','Personal'],['alim','Alimentación','Personal'],['hosp','Hospedaje','Personal'],['seg','Seguros','Personal'],['trans','Transporte','Transporte'],['Materiales','Materiales','Compras'],['Equipos','Equipos','Compras'],['Terceros','Terceros','Compras'],['otros','Otras compras','Compras']];
  function comparar(p) {
    const filas = Object.fromEntries(CATS.map(([k, n, m]) => [k, { n, m, ppto: 0, base: 0, real: 0 }]));
    let total = 0, con = 0;
    const suma = (k, ppto, real) => { const f = filas[k]; f.ppto += ppto; if (real !== null) { f.base += ppto; f.real += real; } };
    const anota = (r) => { total++; const hay = r.real && Object.keys(r.real).length; if (hay) con++; return hay ? r.real : null; };
    p.colab.forEach(r => { const x = anota(r), a = GIS.colaborador(r, p.params.factor), b = x && GIS.colaborador({ ...r, diasTrabajo: x.diasTrabajoReales ?? r.diasTrabajo, diasAlimentacion: x.diasAlimentacionReales ?? r.diasAlimentacion, diasHospedaje: x.diasHospedajeReales ?? r.diasHospedaje }, p.params.factor); for (const k of ['mano','alim','hosp','seg']) suma(k, a[k], b ? b[k] : null); });
    p.personal.forEach(r => { const x = anota(r), a = GIS.personal(r), b = x && GIS.personal({ ...r, dias: x.diasReales ?? r.dias, noches: x.nochesReales ?? r.noches }); for (const k of ['mano','alim','hosp','seg']) suma(k, a[k], b ? b[k] : null); });
    p.transporte.forEach(r => { const x = anota(r); suma('trans', GIS.transporte(r), x ? x.real : null); });
    p.compras.forEach(r => { const x = anota(r), k = ['Materiales','Equipos','Terceros'].find(c => c.toLowerCase() === r.categoria.toLowerCase()) || 'otros'; suma(k, GIS.compra(r), x ? (x.cantidadReal ?? r.cantidad) * (x.costoReal ?? r.costo) : null); });
    const juntar = (n, l) => l.reduce((t, f) => ({ n, ppto: t.ppto + f.ppto, base: t.base + f.base, real: t.real + f.real }), { n, ppto: 0, base: 0, real: 0 });
    const cats = Object.values(filas);
    return { cats, mods: ['Personal','Transporte','Compras'].map(m => juntar(m, cats.filter(f => f.m === m))), total: juntar('Proyecto completo', cats), registradas: con, partidas: total };
  }
  const money = (n, p) => `${esc(p.params.moneda)} ${n.toLocaleString('es-GT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const pc = f => f.base > 0 ? (f.real - f.base) / f.base * 100 : null;

  function alertas(p) {
    const s = GIS.resumen(p), out = [], q = p.params, f = n => (n * 100).toFixed(1) + '%';
    const add = (tipo, severidad, mensaje) => out.push({ id: `${p.id}-${out.length}`, tipo, severidad, mensaje, fechaGeneracion: new Date().toISOString() });
    if (s.venta <= 0) add('financiera', 'Info', 'Sin venta calculada todavía.');
    else {
      if (s.estado === 'BAJO META') add('financiera', 'Warning', `El margen neto actual es ${f(s.mNeto)}. La meta es ${f(q.meta)}.`);
      if (s.venta < s.sugerida - 0.005) add('financiera', 'Warning', 'La venta aplicada es menor que la sugerida: la utilidad puede quedar bajo la meta.');
      if (s.neta < 0) add('financiera', 'Critical', 'El proyecto presenta pérdida estimada.');
    }
    if (p.colab.length && q.factor === 1) add('financiera', 'Info', 'El factor laboral es 1: no incluye cargas sobre el salario.');
    if (p.control) { const c = comparar(p); for (const x of c.cats) { const d = x.real - x.base; if (d > 0.005) add('ejecucion', pc(x) === null || pc(x) > db.umbral ? 'Critical' : 'Warning', `${x.n} supera el presupuesto en ${money(d, p)}${pc(x) === null ? ' (no presupuestado)' : ` (${pc(x).toFixed(1)}%)`}.`); } }
    return out;
  }
  const centro = (p, conNombre) => alertas(p).map(a => `<a class="item sev-${a.severidad}" href="#p-${p.id}"><b>${a.severidad}${conNombre ? ' · ' + esc(p.nombre || 'Sin nombre') : ''}</b><span>${a.mensaje}</span></a>`).join('');

  function tarjeta(f, p) {
    const d = f.real - f.base, x = pc(f), c = !f.base && !f.real ? '' : d <= 0.005 ? 'ok' : x !== null && x <= db.umbral ? 'med' : 'mal';
    const texto = { ok: 'Dentro del presupuesto', med: 'Ligeramente superior', mal: 'Exceso importante', '': 'Sin gasto real' }[c];
    return `<div class="tar ${c}"><b>${f.n}</b><span>Presupuesto ${money(f.ppto, p)}</span><span>Real ${c ? money(f.real, p) : 'sin registrar'}</span><span>Desviación ${c ? (d > 0 ? '+' : '') + money(d, p) : '—'}${x === null || !c ? '' : ` (${x.toFixed(1)}%)`}</span><small>${texto}</small></div>`;
  }

  const campo = (path, [k, n, t], v) => {
    const a = `data-x="${path}.${k}"`;
    if (t === 'tipo') return `<label>${n}<select ${a}>${[...new Set([...db.tipos, v])].map(o => `<option ${o === v ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select></label>`;
    if (t === 'bool') return `<label><input ${a} type="checkbox" style="width:auto;min-height:0" ${v ? 'checked' : ''}> ${n}</label>`;
    if (t === 'cat' || t === 'prov') { const ops = ['', ...(t === 'cat' ? ['Materiales','Equipos','Terceros','Otros'] : db.catalogo.proveedores.map(x => x.nombre).filter(Boolean))]; if (v && !ops.includes(v)) ops.push(v); return `<label>${n}<select ${a}>${ops.map(o => `<option ${o === v ? 'selected' : ''} value="${esc(o)}">${esc(o || '—')}</option>`).join('')}</select></label>`; }
    return `<label>${n}<input ${a} type="${t === 'num' ? 'number' : 'text'}" min="0" step="any" value="${esc(v)}"></label>`;
  };
  const botones = (ruta, i) => `<div class="barra"><button data-dup="${ruta}.${i}">Duplicar</button><button class="peligro" data-del="${ruta}.${i}">Eliminar</button></div>`;
  const grid = (tipo, path, o) => `<div class="grid">${S[tipo].map(c => campo(path, c, o[c[0]])).join('')}</div>`;
  const buscador = '<input type="search" data-buscar placeholder="Buscar" aria-label="Buscar">';
  function vista(hash) {
    if (hash === '#plantillas') return '<div class="titulo"><h1>Cuadrillas · Colaboradores</h1><button class="pri" data-new="colaboradores">Nuevo colaborador</button></div>' + buscador + db.colaboradores.map((o, i) => `<fieldset class="reg">${grid('colaboradores', 'colaboradores.' + i, o)}<p class="falta error">${falta(o)}</p>${botones('colaboradores', i)}</fieldset>`).join('');
    if (hash === '#proveedores') return GISProv.vista();
    if (hash === '#equipos') return '<div class="titulo"><h1>Equipos</h1><button class="pri" data-equipo>Nuevo equipo</button></div>' + buscador + db.catalogo.materiales.map((o, i) => o.categoria === 'Equipos' ? `<fieldset class="reg">${grid('materiales', 'catalogo.materiales.' + i, o)}${botones('catalogo.materiales', i)}</fieldset>` : '').join('');
    if (hash === '#catalogo') return '<h1>Materiales</h1>' + buscador + ['materiales'].map(k => `<h2>${k === 'materiales' ? 'Materiales' : 'Proveedores'}</h2><button class="pri" data-new="catalogo.${k}">Crear</button>` + db.catalogo[k].map((o, i) => `<fieldset class="reg">${grid(k, `catalogo.${k}.${i}`, o)}${botones('catalogo.' + k, i)}</fieldset>`).join('')).join('');
    if (hash === '#alertas') return `<h1>Alertas</h1>` + (api.lista().map(p => centro(p, true)).join('') || '<p>No hay alertas.</p>');
    return null;
  }

  function decorar(p, tab) {
    if (!p) return;
    const main = $('#main'), nav = main.querySelector('nav');
    nav.insertAdjacentHTML('afterend', `<p class="barra"><button data-modo>Modo ${p.control ? 'Control' : 'Presupuesto'} (cambiar)</button></p>`);
    if (tab === 'personal') {
      const libres = db.colaboradores.filter(c => c.activo && !p.colab.some(r => r.colaboradorId === c.id));
      const entrada = (i, k, n, v, real) => `<label>${n}<input type="number" min="0" step="any" ${real ? 'data-cr' : 'data-c2'}="${i}.${k}" value="${v}"></label>`;
      nav.insertAdjacentHTML('afterend', `<div class="panel">${libres.length ? `<label>Colaborador<select id="colabsel">${libres.map(c => `<option value="${c.id}">${esc((completo(c) || 'Sin nombre') + ' · ' + c.tipo)}</option>`).join('')}</select></label><p><button class="pri" data-asignar>Asignar al proyecto</button></p>` : 'No hay colaboradores activos disponibles. <a href="#plantillas">Ir a Cuadrillas</a>'}</div>` + p.colab.map((r, i) => `<section class="panel"><b>${esc(r.nombre)}</b><br><small>Salario mensual ${money(r.salarioMensual, p)} · factor ${p.params.factor}</small><div class="grid">${[['diasTrabajo','Días de trabajo'],['diasAlimentacion','Días de alimentación'],['diasHospedaje','Días de hospedaje']].map(([k, n]) => entrada(i, k, n, r[k])).join('')}<label><input type="checkbox" style="width:auto;min-height:0" data-c2="${i}.aplicaSeguro" ${r.aplicaSeguro ? 'checked' : ''}> Aplica seguro</label></div>${p.control ? `<div class="calc"><b>Gasto real</b><div class="grid">${[['diasTrabajoReales','Días trabajados'],['diasAlimentacionReales','Días de alimentación'],['diasHospedajeReales','Días de hospedaje']].map(([k, n]) => entrada(i, k, n, r.real?.[k] ?? '', true)).join('')}</div></div>` : ''}<div class="calc" data-colab="${i}"></div><div class="barra"><button data-tarifa="${i}">Actualizar tarifas</button><button class="peligro" data-qc="${i}">Quitar</button></div></section>`).join(''));
      main.querySelector('[data-agregar]').remove();
      main.querySelector('fieldset')?.insertAdjacentHTML('beforebegin', '<h2>Partidas anteriores (captura manual)</h2>');
    }
    main.querySelectorAll('fieldset').forEach((fs, i) => {
      const r = p[tab]?.[i]; if (!r) return;
      if (tab === 'compras') fs.querySelector('legend').insertAdjacentHTML('afterend', `<label>Seleccionar material del catálogo<select data-mat="${i}"><option value="">—</option>${db.catalogo.materiales.map(m => `<option value="${m.id}">${esc(m.nombre)}</option>`).join('')}</select></label>`);
      if (p.control && REAL[tab]) fs.querySelector('[data-quitar]').insertAdjacentHTML('beforebegin', `<div class="calc"><b>Gasto real</b> (vacío = sin registrar)<div class="grid">${REAL[tab].map(([k, n]) => `<label>${n}<input type="number" min="0" step="any" data-r="${tab}.${i}.${k}" value="${r.real?.[k] ?? ''}"></label>`).join('')}</div></div>`);
    });
    if (p.control && REAL[tab] && tab !== 'personal') main.insertAdjacentHTML('beforeend', `<button data-extra="${tab}">Agregar gasto no presupuestado</button>`);
  }
  function calculado(p, tab) {
    document.querySelectorAll('[data-colab]').forEach(el => { const c = GIS.colaborador(p.colab[el.dataset.colab], p.params.factor); el.textContent = `Costo laboral diario ${money(c.diario, p)}. Personal ${money(c.mano, p)}, alimentación ${money(c.alim, p)}, hospedaje ${money(c.hosp, p)}, seguro ${money(c.seg, p)}`.replace(/&#\d+;/g, ''); });
    const d = $('#desv');
    if (d) { const c = comparar(p); d.innerHTML = p.control ? `<p>${c.registradas} de ${c.partidas} partidas con gasto real. La desviación compara solo esas partidas; no incluye gastos administrativos.</p>` + [['Proyecto completo', [c.total]], ['Por módulo', c.mods], ['Por categoría', c.cats]].map(([t, l]) => `<h2>${t}</h2><div class="grid">${l.map(f => tarjeta(f, p)).join('')}</div>`).join('') : '<p>Activa el Modo Control para registrar y comparar el gasto real.</p>'; }
    if (tab === 'resumen') { let a = $('#alertas'); if (!a) { $('#res').insertAdjacentHTML('beforebegin', '<div id="alertas"></div>'); a = $('#alertas'); } a.innerHTML = centro(p); }
  }

  const ir = path => path.split('.').reduce((o, k) => o[k], db);
  function init(a) {
    GISProv.init(a, () => db);
    api = a; const main = $('#main'), listo = () => { api.guardar(); api.pintar(); };
    main.addEventListener('input', e => {
      const el = e.target, d = el.dataset;
      if ('buscar' in d) { main.querySelectorAll('.reg').forEach(f => f.hidden = ![...f.querySelectorAll('input,select')].some(i => i.value.toLowerCase().includes(el.value.toLowerCase()))); return; }
      const malo = el.type === 'number' && (el.validity.badInput || +el.value < 0);
      if (d.c2 || d.cr) {
        if (malo) return; const [i, k] = (d.c2 || d.cr).split('.'), r = api.actual().colab[i];
        if (d.c2) r[k] = el.type === 'checkbox' ? el.checked : +el.value;
        else { r.real ||= {}; if (el.value === '') delete r.real[k]; else r.real[k] = +el.value; }
        api.guardar(); api.calcular(); return;
      }
      if (d.x) {
        el.setAttribute('aria-invalid', malo); if (malo) return;
        const partes = d.x.split('.'), k = partes.pop(), o = partes.length ? ir(partes.join('.')) : db;
        o[k] = el.type === 'checkbox' ? el.checked : el.type === 'number' ? +el.value : el.value; api.guardar();
        const nota = el.closest('.reg')?.querySelector('.falta'); if (nota) nota.textContent = falta(o);
      } else if (d.r && !malo) {
        const [t, i, k] = d.r.split('.'), p = api.actual(), r = p[t][i];
        r.real ||= {}; if (el.value === '') delete r.real[k]; else r.real[k] = +el.value; api.guardar();
      }
    });
    main.addEventListener('change', e => {
      const i = e.target.dataset.mat, m = db.catalogo.materiales.find(x => x.id === e.target.value); if (i === undefined || !m) return;
      Object.assign(api.actual().compras[i], { descripcion: m.nombre, categoria: m.categoria, costo: m.costoUnitarioReferencia, proveedor: m.proveedorPreferido }); listo();
    });
    main.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return; const d = b.dataset, p = api.actual();
      if ('addtipo' in d) { const v = $('#nuevotipo').value.trim(); if (!v) return; db.tipos = unirTipos([...db.tipos, v]); listo(); }
      else if (d.deltipo) { const v = db.tipos[d.deltipo]; if (db.colaboradores.some(c => c.tipo === v)) return alert('Ese tipo está asignado a un colaborador. Cámbialo antes de eliminarlo.'); db.tipos.splice(+d.deltipo, 1); listo(); }
      else if (d.new) { const l = ir(d.new), t = d.new.split('.').pop(); l.push(t === 'plantillas' ? { id: GIS.uid(), nombre: '', descripcion: '', integrantes: [] } : t === 'integrantes' ? limpio(t) : { id: GIS.uid(), ...limpio(t) }); listo(); }
      else if (d.dup || d.del) { const partes = (d.dup || d.del).split('.'), i = +partes.pop(), l = ir(partes.join('.')); if (d.dup) { const c = structuredClone(l[i]); c.id = GIS.uid(); c.nombre += ' (copia)'; if ('dpi' in c) c.dpi = ''; l.push(c); } else if (confirm('¿Eliminar?')) l.splice(i, 1); listo(); }
      else if ('modo' in d) { p.control = !p.control; listo(); }
      else if (d.extra) { p[d.extra].push(GIS.fila(d.extra, d.extra === 'personal' ? { cantidad: 1 } : {})); listo(); }
      else if ('equipo' in d) { db.catalogo.materiales.push({ id: GIS.uid(), ...limpio('materiales', { categoria: 'Equipos' }) }); listo(); }
      else if ('asignar' in d || d.tarifa) {
        const r = d.tarifa ? p.colab[d.tarifa] : null, c = db.colaboradores.find(x => x.id === (r ? r.colaboradorId : $('#colabsel').value));
        if (!c) return alert('El colaborador ya no está en el catálogo.');
        const t = { nombre: completo(c), salarioMensual: c.salarioMensualDefault ?? c.salarioMensual, alimentacionDiaria: c.alimentacionDiariaDefault, hospedajeDiario: c.hospedajeDiarioDefault, seguro: c.seguroDefault };
        if (r) Object.assign(r, t); else p.colab.push({ colaboradorId: c.id, ...t, diasTrabajo: 0, diasAlimentacion: 0, diasHospedaje: 0, aplicaSeguro: c.seguroDefault > 0 }); listo();
      }
      else if (d.qc && confirm('¿Quitar del proyecto?')) { p.colab.splice(+d.qc, 1); listo(); }
    });
  }
  window.GISX = {
    esBase: t => TIPOS.includes(t), init, vista, decorar, calculado, alertas, comparar,
    datos: () => db,
    cargar: t => { db = conPrecios(t ? JSON.parse(t) : {}); },
    importar: t => { const n = conPrecios(JSON.parse(t)), unir = (a, b) => a.filter(x => !b.some(y => y.id === x.id)).concat(b); db.plantillas = unir(db.plantillas, n.plantillas); db.colaboradores = unir(db.colaboradores, n.colaboradores); db.tipos = unirTipos([...db.tipos, ...n.tipos]); for (const k in db.catalogo) db.catalogo[k] = unir(db.catalogo[k], n.catalogo[k]); }
  };
})();
