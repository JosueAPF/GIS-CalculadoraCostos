// Resumen interno por proyecto en PDF (incluye costos y márgenes).
(function (root) {
  function descargar(p) {
    const s = GIS.resumen(p), doc = new jspdf.jsPDF({ unit: 'mm', format: 'letter' });
    const m = n => `${p.params.moneda} ${n.toLocaleString('es-GT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    const pct = n => (n * 100).toFixed(2) + ' %';
    let y = 18;
    const salto = h => { if (y + h > 265) { doc.addPage(); y = 18; } };
    const fila = (a, b = '', negrita) => {
      doc.setFont('helvetica', negrita ? 'bold' : 'normal').setFontSize(10);
      const l = doc.splitTextToSize(String(a), b ? 125 : 180); salto(l.length * 5);
      doc.text(l, 18, y); if (b) doc.text(b, 198, y, { align: 'right' }); y += l.length * 5 + 1;
    };
    const titulo = t => { salto(18); y += 3; doc.setFont('helvetica', 'bold').setFontSize(12).text(t, 18, y); doc.setDrawColor(220, 97, 34).setLineWidth(0.8).line(18, y + 2, 198, y + 2); y += 8; };
    doc.addImage(GIS_LOGO.src, 'PNG', 160, 8, 38, 38 * GIS_LOGO.ratio);
    doc.setFont('helvetica', 'bold').setFontSize(16).text('Gladiator Industrial Services', 18, y); y += 7;
    fila('Resumen del proyecto (documento interno)', '', true);
    y = Math.max(y, 12 + 38 * GIS_LOGO.ratio); fila('Proyecto / cliente: ' + (p.nombre || 'Sin nombre')); fila('Fecha: ' + new Date().toLocaleDateString('es-GT'));
    titulo('Costos');
    [['Mano de obra',s.mano],['Alimentación',s.alim],['Hospedaje',s.hosp],['Seguros',s.seg],['Transporte y combustible',s.trans],['Materiales',s.mat],['Equipos',s.equ],['Servicios tercerizados',s.ter],['Otros / sin categoría',s.otros]].forEach(([a, v]) => fila(a, m(v)));
    fila('Total costos directos', m(s.directos), true); fila('Gastos administrativos', m(s.admin)); fila('Costo total del proyecto', m(s.total), true);
    titulo('Venta y utilidad');
    fila('Venta sugerida sin IVA', m(s.sugerida)); fila('Venta aplicada sin IVA', m(s.venta)); fila(`IVA (${pct(p.params.iva)})`, m(s.ivaF)); fila('Total a cobrar', m(s.cobrar), true);
    fila('Utilidad bruta', m(s.bruta)); fila('Margen bruto', pct(s.mBruto)); fila('Utilidad antes de ISR', m(s.antes)); fila(`ISR estimado (${pct(p.params.isr)}, base ${p.params.base})`, m(s.isrE));
    fila('Utilidad neta', m(s.neta), true); fila('Margen neto / meta', `${pct(s.mNeto)} / ${pct(p.params.meta)}`); fila('Cumplimiento', s.estado, true);
    if (p.colab.length) { titulo('Colaboradores'); p.colab.forEach(r => { const c = GIS.colaborador(r, p.params.factor); fila(`${r.nombre}: ${r.diasTrabajo} día(s) de trabajo, ${r.diasAlimentacion} de alimentación, ${r.diasHospedaje} de hospedaje`, m(c.mano + c.alim + c.hosp + c.seg)); }); }
    if (p.personal.length) { titulo('Personal'); p.personal.forEach(r => { const c = GIS.personal(r); fila(`${r.cargo || 'Sin cargo'}: ${r.cantidad} persona(s), ${r.dias} día(s), ${r.noches} noche(s)`, m(c.mano + c.alim + c.hosp + c.seg)); }); }
    if (p.transporte.length) { titulo('Transporte'); p.transporte.forEach(r => fila(`${r.destino || 'Sin destino'}: ${r.km} km, ${r.trayectos} trayecto(s), ${r.viajes} viaje(s), ${r.vehiculos} vehículo(s)`, m(GIS.transporte(r)))); }
    if (p.compras.length) { titulo('Compras'); p.compras.forEach(r => fila(`${r.descripcion || 'Sin descripción'} (${r.categoria || 'sin categoría'}${r.proveedor ? ', ' + r.proveedor : ''}): ${r.cantidad} x ${m(r.costo)}`, m(GIS.compra(r)))); }
    salto(8); y += 4; fila('El ISR es una estimación, no una liquidación fiscal. El IVA no es utilidad.');
    doc.save(`resumen-${(p.nombre || 'proyecto').replace(/[^\p{L}\p{N}]+/gu, '-')}.pdf`);
  }
  root.GISPdf = { descargar };
})(this);
