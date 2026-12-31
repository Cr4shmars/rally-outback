// Pruebas del mapa 3 (Bosque de Perth, ~8 min, piso por secciones, saltos y charcos).
import { usarMapa, PUNTOS, CURVAS, LARGO, MAPA, SALTOS, CHARCOS, relievePiso, piso, tipoPiso, nivelCharco, enPista, alturaSuelo } from '../src/pista.js';
import { montar, obstaculos, arboles, arbustos, pasto } from '../src/escenario.js';
import { Carro } from '../src/fisica.js'; import { pilotar } from './piloto.js'; import { huella } from './huella.mjs';
let mal = 0; const ok = (n, b, x) => { console.log(b ? '✓' : '✗', n, x ?? ''); if (!b) mal++; };
const antes = huella(); ok('mapa 1 sin cambios', antes === 'a9af7d3fb75fb459 54054', antes);
const t0 = performance.now(); usarMapa(3); montar(); const msCarga = performance.now() - t0;
console.log('largo', LARGO, 'carga', msCarga.toFixed(1) + 'ms', 'árboles', arboles.length, 'arbustos', arbustos.length, 'pasto', pasto.length);
const tope = process.env.CI ? 1500 : 320; // los equipos de GitHub son más lentos y variables
ok(`carga rápida (<${tope} ms)`, msCarga < tope, `${msCarga.toFixed(1)} ms`);
ok('largo ~12 km', LARGO >= 11500 && LARGO <= 13000, LARGO);
let cerca = 1e9;
for (let i = 0; i < PUNTOS.length; i += 4) for (let j = i + 80; j < PUNTOS.length; j += 4) cerca = Math.min(cerca, Math.hypot(PUNTOS[i].x - PUNTOS[j].x, PUNTOS[i].z - PUNTOS[j].z));
ok('el camino no se encima', cerca > 30, cerca.toFixed(1));
ok('hay curvas de los 6 tipos', new Set(CURVAS.map(c => c.tipo)).size === 6);
ok('múltiples saltos y charcos', SALTOS.length >= 5 && CHARCOS.length >= 6, `${SALTOS.length} saltos, ${CHARCOS.length} charcos`);
const secos = CHARCOS.filter(c => { for (let s = c.desde + 4; s < c.hasta - 4; s++) for (const d of [-2, 0, 2]) { const p = enPista(s, d); if (nivelCharco(c) <= alturaSuelo(p.x, p.z)) return true; } return false; });
ok('el agua cubre el camino en cada charco', !secos.length, secos.map(c => c.desde).join());
// Piso: casi todo firme y liso; lo suelto y lo áspero va por secciones y nada se repite como una onda
{ const n = { firme: 0, suelta: 0, aspera: 0 }; let salto = 0, corr = 0; for (let s = 80; s < LARGO; s++) { const k = tipoPiso(s); n[k]++; if (piso(s, 0).corruga > .3) corr++; if (k === 'firme') salto = Math.max(salto, Math.abs(relievePiso(s + 1, 0) - relievePiso(s - 1, 0)) / 2); }
  const T = n.firme + n.suelta + n.aspera, pc = k => Math.round(100 * n[k] / T); ok('piso mayormente firme', pc('firme') >= 60 && pc('suelta') >= 12 && pc('aspera') <= 15, `firme ${pc('firme')} %, suelta ${pc('suelta')} %, áspera ${pc('aspera')} %, corrugado ${Math.round(100 * corr / T)} %`);
  ok('lo firme es liso', salto < .025, `pendiente máx. ${(salto * 100).toFixed(1)} %`); ok('la línea limpia agarra más que la orilla', piso(600, 0).agarre > piso(600, 2.5).agarre + .08); }
{ // El copiloto muestra notas en marcha y avisa los cambios de piso
  globalThis.window = {}; const { Copiloto } = await import('../src/copiloto.js'), caja = { lastElementChild: { style: {} } }, k = new Copiloto(caja, { mudo: true }), piso = new Set(); let vistas = 0, html = ''; k.preparar();
  for (let s = 0; s < LARGO; s += .4) { k.actualizar(s, 24); if (!caja.hidden && caja.innerHTML !== html) { html = caja.innerHTML; vistas++; const m = html.match(/<em>(.*?)<\/em>/); if (m) piso.add(m[1]); } }
  ok('el copiloto canta la ruta y el piso', vistas > 90 && piso.size === 3, `${vistas} notas; ${[...piso].join(', ')}`); }
ok('flora densa', arboles.length >= 10000 && arbustos.length >= 3000 && pasto.length >= 4000);

for (const n of [1, .85, .7, .5]) {
  const c = new Carro(obstaculos); let i = 0, golpes = 0, fuerte = 0, aire = 0, enAgua = 0, vm = 0, saltos = 0;
  while (c.final === null && i++ < 60 * 900) {
    c.paso(pilotar(c, n));
    if (c.golpe > 1.2) { golpes++; fuerte = Math.max(fuerte, c.golpe); }
    if (c.tAire > .35 && c.aire) saltos++;
    aire = Math.max(aire, c.tAire); enAgua += c.agua > .2 ? 1 : 0; vm = Math.max(vm, c.f);
    if (c.perdido) c.alCheckpoint();
    if (c.evento?.tipo === 'salto') break;
  }
  const min = c.final ? `${Math.floor(c.final / 60000)}:${String(Math.floor(c.final / 1000) % 60).padStart(2, '0')}` : 'DNF';
  console.log(' piloto', n, c.final, `(${min})`, 'golpes', golpes, fuerte.toFixed(1), 'aire', aire.toFixed(2), 'agua', (enAgua / 60).toFixed(1) + 's', 'vmax', (vm * 3.6).toFixed(0));
  if (n === .7) ok('manejo normal ronda ~8 min (7:15–8:45)', c.final > 435000 && c.final < 525000, min);
  if (n === .7) ok('pasa por saltos y charcos', aire > .45 && enAgua > 180, `aire ${aire.toFixed(2)}s, agua ${(enAgua / 60).toFixed(1)}s`);
  if (n === 1) ok('tiempoMin por debajo del piloto casi perfecto', c.final !== null && c.final > MAPA.tiempoMin + 15000, `${c.final} > ${MAPA.tiempoMin}`);
}
console.log(mal ? `${mal} fallas` : 'Todo bien'); process.exit(mal ? 1 : 0);
