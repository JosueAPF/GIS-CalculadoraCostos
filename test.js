// node test.js
const assert = require('assert'), G = require('./calc.js');
const near = (a, b) => assert(Math.abs(a - b) < 1e-6, `${a} != ${b}`);
const per = G.personal({ cantidad:2, dias:3, costoDia:100, alimDia:25, noches:2, hotel:200, seguro:10 });
near(per.mano, 600); near(per.alim, 150); near(per.hosp, 800); near(per.seg, 20);
const t = { km:100, trayectos:2, viajes:1, vehiculos:1, rend:10, precio:30, otros:50 };
near(G.transporte(t), 650); near(G.transporte({ ...t, rend:0 }), 50);
near(G.compra({ cantidad:4, costo:25 }), 100);
const p = G.proyecto({ compras:[{ categoria:'Materiales', cantidad:1, costo:480 }] });
let s = G.resumen(p); near(s.sugerida, 1000); near(s.ivaF, 120); near(s.cobrar, 1120); near(s.isrE, 70); assert.equal(s.estado, 'META CUMPLIDA');
p.params.base = 'Utilidad'; s = G.resumen(p); near(s.sugerida, 930); near(s.isrE, 31.5); near(s.mNeto, 0.45);
p.params.precioAlt = 500; s = G.resumen(p); near(s.venta, 500); assert.equal(s.estado, 'BAJO META');
s = G.resumen(G.proyecto()); assert.equal(s.estado, 'SIN DATOS'); near(s.mNeto, 0);
assert.throws(() => G.leerRespaldo('{}'));
assert.deepStrictEqual(G.leerRespaldo(JSON.stringify({ app:'gis-costos', version:1, proyectos:[p] })), [p]);
assert.strictEqual(typeof G.proyecto().id, 'string');
const c = G.proyecto({ params:{ factor:1.5 }, colab:[{ salarioMensual:3000, diasTrabajo:4, alimentacionDiaria:25, diasAlimentacion:3, hospedajeDiario:200, diasHospedaje:2, seguro:50, aplicaSeguro:true }] });
const r = G.resumen(c); near(r.mano, 600); near(r.alim, 75); near(r.hosp, 400); near(r.seg, 50);
console.log('Todas las pruebas pasaron');
