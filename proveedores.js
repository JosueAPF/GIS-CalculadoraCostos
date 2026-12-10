// Proveedores e historial de precios cotizados.
(function () {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const q = n => 'Q ' + n.toLocaleString('es-GT', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fecha = f => f.split('-').reverse().join('/'), clave = s => s.trim().toLowerCase();
  const hoy = () => new Date().toLocaleDateString('en-CA');
  let sel = '', filtro = '', api, db; const cmp = {};
  const limpiar = l => (Array.isArray(l) ? l : []).filter(x => x && /^\d{4}-\d{2}-\d{2}$/.test(x.fecha) && +x.precio >= 0 && x.producto)
    .map(x => ({ id: /^[a-z0-9]+$/i.test(x.id) ? String(x.id) : GIS.uid(), fecha: x.fecha, producto: String(x.producto), precio: +x.precio, nota: String(x.nota ?? '') }));
  function productos(pv) {
    const g = new Map();
    for (const x of [...(pv.precios || [])].sort((a, b) => a.fecha.localeCompare(b.fecha))) { const k = clave(x.producto); if (!g.has(k)) g.set(k, []); g.get(k).push(x); }
    return g;
  }
  function variacion(de, a) {
    const d = a - de, p = de > 0 ? ` (${(d / de * 100).toFixed(1)} %)` : '';
    return Math.abs(d) < 0.005 ? '<span class="gris">Sin cambio</span>' : `<span class="${d > 0 ? 'rojo' : 'verde'}">${d > 0 ? 'Subió' : 'Bajó'} ${q(Math.abs(d))}${p}</span>`;
  }
  function mejor(k) {
    const l = db().catalogo.proveedores.map(p => ({ p, u: productos(p).get(k)?.at(-1) })).filter(x => x.u);
    if (l.length < 2) return '';
    const m = l.sort((a, b) => a.u.precio - b.u.precio)[0];
    return `<p class="mejor">Mejor último precio entre ${l.length} proveedores: <b>${esc(m.p.nombre || 'Sin nombre')}</b>, ${q(m.u.precio)} (${fecha(m.u.fecha)})</p>`;
  }
  function bloque(pv, k, h) {
    const c = cmp[pv.id + k] || {}, a = h.find(x => x.id === c.a) || h[0], b = h.find(x => x.id === c.b) || h.at(-1), max = Math.max(...h.map(x => x.precio)) || 1;
    const opciones = (lado, actual) => `<select data-pvcmp="${lado}" data-k="${esc(k)}">${h.map((x, i) => `<option value="${x.id}" ${x === actual ? 'selected' : ''}>${i + 1}. ${fecha(x.fecha)} · ${q(x.precio)}</option>`).join('')}</select>`;
    return `<section class="panel"><h2>${esc(h.at(-1).producto)}</h2>${h.length > 1 ? `<div class="comparar"><label>Cotización inicial${opciones('a', a)}</label><label>Comparar con${opciones('b', b)}</label><div><small>Diferencia</small><br>${variacion(a.precio, b.precio)}</div></div>` : '<p class="vacio">Registra una segunda cotización para comparar.</p>'}${mejor(k)}
      <div class="ancha"><table><tr><th>Fecha</th><th>Precio unitario</th><th>Frente a la anterior</th><th>Nota</th><th></th></tr>${h.map((x, i) => `<tr><td>${fecha(x.fecha)}</td><td>${q(x.precio)}<i class="nivel" style="width:${x.precio / max * 100}%"></i></td><td>${i ? variacion(h[i - 1].precio, x.precio) : 'Primera'}</td><td>${esc(x.nota)}</td><td><button class="peligro" data-pvdel="${x.id}">Quitar</button></td></tr>`).join('')}</table></div></section>`;
  }
  function vista() {
    const l = db().catalogo.proveedores, pv = l.find(p => p.id === sel) || l[0], i = l.indexOf(pv);
    const cab = '<div class="titulo"><h1>Proveedores</h1><button class="pri" data-pvnew>Nuevo proveedor</button></div>';
    if (!pv) return cab + '<p class="vacio">Aún no hay proveedores.</p>';
    sel = pv.id;
    const g = productos(pv), todos = [...new Set([...db().catalogo.materiales.map(m => m.nombre), ...l.flatMap(p => (p.precios || []).map(x => x.producto))].filter(Boolean))];
    const campo = (k, n) => `<label>${n}<input data-x="catalogo.proveedores.${i}.${k}" value="${esc(pv[k])}"></label>`;
    return cab + `<div class="maestro"><div><input type="search" data-pvbuscar placeholder="Buscar proveedor" aria-label="Buscar proveedor" value="${esc(filtro)}"><div class="lista">${l.map(p => `<button data-pvsel="${p.id}" ${p === pv ? 'aria-current="true"' : ''} ${(p.nombre || '').toLowerCase().includes(filtro) ? '' : 'hidden'}><b>${esc(p.nombre || 'Sin nombre')}</b><small>${productos(p).size} producto(s), ${(p.precios || []).length} cotización(es)</small></button>`).join('')}</div></div>
      <div><section class="panel"><h2>Datos de contacto</h2><div class="grid">${campo('nombre','Nombre')}${campo('telefono','Teléfono')}${campo('correo','Correo')}${campo('observaciones','Observaciones')}</div><p><button class="peligro" data-del="catalogo.proveedores.${i}">Eliminar proveedor</button></p></section>
      <section class="panel alta"><h2>Registrar precio cotizado</h2><div class="grid"><label>Fecha<input type="date" id="pvf" value="${hoy()}"></label><label>Producto o material<input id="pvp" list="pvlista"></label><label>Precio unitario (Q)<input id="pvv" type="number" min="0" step="any"></label><label>Nota (n.º de cotización)<input id="pvn"></label></div><datalist id="pvlista">${todos.map(n => `<option value="${esc(n)}">`).join('')}</datalist><p><button class="pri" data-pvadd>Agregar precio</button> <span id="pverr" class="error" role="alert"></span></p></section>
      ${[...g].map(([k, h]) => bloque(pv, k, h)).join('')}</div></div>`;
  }
  function init(a, datos) {
    api = a; db = datos; const main = document.querySelector('#main'), $ = s => main.querySelector(s);
    const actual = () => db().catalogo.proveedores.find(p => p.id === sel);
    main.addEventListener('input', e => { if (!('pvbuscar' in e.target.dataset)) return; filtro = e.target.value.toLowerCase(); main.querySelectorAll('[data-pvsel]').forEach(b => b.hidden = !b.querySelector('b').textContent.toLowerCase().includes(filtro)); });
    main.addEventListener('change', e => { const d = e.target.dataset; if (!d.pvcmp) return; (cmp[sel + d.k] ||= {})[d.pvcmp] = e.target.value; api.pintar(); });
    main.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
      if ('pvnew' in d) { const p = { id: GIS.uid(), nombre: '', telefono: '', correo: '', observaciones: '', precios: [] }; db().catalogo.proveedores.push(p); sel = p.id; filtro = ''; }
      else if (d.pvsel) { sel = d.pvsel; api.pintar(); return; }
      else if ('pvadd' in d) {
        const producto = $('#pvp').value.trim(), v = $('#pvv').value, f = $('#pvf').value;
        if (!producto || !f || v === '' || !(+v >= 0)) { $('#pverr').textContent = 'Completa fecha, producto y un precio válido.'; return; }
        (actual().precios ||= []).push({ id: GIS.uid(), fecha: f, producto, precio: +v, nota: $('#pvn').value.trim() }); delete cmp[sel + clave(producto)];
      } else if (d.pvdel && confirm('¿Quitar este precio del historial?')) actual().precios = actual().precios.filter(x => x.id !== d.pvdel);
      else return;
      api.guardar(); api.pintar();
    });
  }
  window.GISProv = { vista, init, limpiar };
})();
