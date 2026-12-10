// Cotización: muestra solo precio, IVA y total; nunca costos ni márgenes internos.
(function (root) {
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const campo = (k, n, v, tipo = 'text') => `<label>${n}${tipo === 'area' ? `<textarea rows="3" data-c="${k}">${esc(v)}</textarea>` : `<input type="${tipo}" data-c="${k}" value="${esc(v)}">`}</label>`;
  function form(p) {
    const c = p.cot;
    return `<div class="noprint"><h2>Datos de la cotización</h2><div class="grid"><label>Estado<select data-c="estado">${['Pendiente','En ejecución','Finalizada'].map(o => `<option ${c.estado === o ? 'selected' : ''}>${o}</option>`).join('')}</select></label>${campo('anticipo','Anticipo recibido',c.anticipo,'number" min="0" step="any')}${campo('pagos','Otros pagos recibidos',c.pagos,'number" min="0" step="any')}${campo('numero','Número',c.numero)}${campo('fecha','Fecha',c.fecha,'date')}${campo('cliente','Cliente',c.cliente)}${campo('atencion','Atención a',c.atencion)}${campo('validez','Validez de la oferta',c.validez)}
    <label>Precio sin IVA (0 = sugerido)<input type="number" min="0" step="any" data-q="precioAlt" data-m="1" value="${p.params.precioAlt}"></label></div>
    ${campo('descripcion','Descripción del servicio',c.descripcion,'area')}${campo('condiciones','Condiciones (pago, plazo, garantía)',c.condiciones,'area')}
    <p><button class="pri" data-imprimir>Imprimir o guardar como PDF</button></p><h2>Vista previa</h2></div><article id="hoja"></article>`;
  }
  function hoja(p, s, money) {
    const c = p.cot, m = n => money(n, p), fecha = c.fecha ? c.fecha.split('-').reverse().join('/') : new Date().toLocaleDateString('es-GT');
    const linea = (n, v) => v ? `<p><b>${n}:</b> ${esc(v)}</p>` : '';
    return `<img class="logo-hoja" src="${GIS_LOGO.src}" alt=""><h2>Gladiator Industrial Services</h2><h3>Cotización ${esc(c.numero)}</h3>${linea('Fecha',fecha)}${linea('Cliente',c.cliente || p.nombre)}${linea('Atención a',c.atencion)}
    <p class="texto">${esc(c.descripcion || 'Servicio: ' + p.nombre)}</p>
    <table><tr><td>Subtotal sin IVA</td><td>${m(s.venta)}</td></tr><tr><td>IVA (${+(p.params.iva*100).toFixed(2)} %)</td><td>${m(s.ivaF)}</td></tr><tr><th>Total</th><th>${m(s.cobrar)}</th></tr></table>
    ${linea('Validez',c.validez)}<p class="texto">${esc(c.condiciones)}</p>${s.venta > 0 ? '' : '<p class="error noprint">El precio es 0. Escribe un precio arriba o ingresa costos en Personal, Transporte o Compras.</p>'}`;
  }
  root.GISCot = { form, hoja };
})(this);
