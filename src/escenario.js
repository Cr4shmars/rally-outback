// Dónde va cada cosa del escenario. Sin Three.js: también define los obstáculos de la física.
import { MAPA, CURVAS, PUNTOS, INICIO, META, SALTO, SALTOS, CHARCOS, enPista, consultar, altoLado, enCharco } from './pista.js';
let semilla; const az = () => { semilla = (semilla * 1664525 + 1013904223) >>> 0; return semilla / 4294967296; };
const entre = (a, b) => a + az() * (b - a);
const libre = (x, z, m) => { const q = consultar(x, z); return q.dist >= m; };

export const arboles = [], rocas = [], arbustos = [], pasto = [], pacas = [], publico = [], letreros = [], canguros = [], postes = [], mojones = [], troncos = [], obstaculos = [];

function outback() {
// Zonas de público: [desde, hasta, lado (+ derecha), separación]
const GRADAS = [[INICIO - 12, INICIO + 22, 1, 9.6], [INICIO - 6, INICIO + 16, -1, 9.6], [415, 440, -1, 10.5], [SALTO + 4, SALTO + 30, 1, 11], [SALTO + 8, SALTO + 26, -1, 11], [994, 1020, -1, 10.5], [META - 26, META + 16, -1, 9.6], [META - 20, META + 14, 1, 9.6]];
const enGrada = (x, z) => publico.some(p => (p.x - x) ** 2 + (p.z - z) ** 2 < 20);
GRADAS.forEach(([a, b, lado, sep], grupo) => {
  for (let s = a; s < b; s += 0.95) for (let f = 0; f < 2; f++) {
    if (az() < 0.22) continue; const p = enPista(s + entre(-.25, .25), lado * (sep + 1.1 + f * 1.1 + entre(-.2, .2)));
    publico.push({ x: p.x, z: p.z, h: p.h + lado * Math.PI / 2, grupo, t: az(), e: entre(.88, 1.08) });
  }
  for (let s = a - 1; s <= b + 1; s += 3) { const p = enPista(s, lado * sep); postes.push({ x: p.x, z: p.z, grupo, r: 0.15 }); }
});
// Pacas de paja por fuera de las horquillas y bajo los arcos
for (const [a, b, lado] of [[398, 412, -1], [443, 458, -1], [978, 991, -1], [1023, 1038, -1]]) for (let s = a; s <= b; s += 2.3) { const p = enPista(s, lado * 9); pacas.push({ x: p.x, z: p.z, h: p.h + entre(-.12, .12), r: .75 }); }
for (const s of [INICIO, META]) for (const l of [-1, 1]) { const p = enPista(s, l * 7.6); pacas.push({ x: p.x, z: p.z, h: p.h, r: .75, arco: true }); }

const N = PUNTOS.length;
for (let n = 0; n < 1500 && arboles.length < 430; n++) {
  const d = 10.5 + az() ** 1.6 * 70, p = enPista(entre(2, N - 3), az() < .5 ? d : -d);
  if (!libre(p.x, p.z, 10.5) || enGrada(p.x, p.z) || arboles.some(a => (a.x - p.x) ** 2 + (a.z - p.z) ** 2 < 14)) continue;
  arboles.push({ x: p.x, z: p.z, h: az() * 6.28, e: entre(.8, 1.45), tipo: az() < .12 ? 2 : az() < .5 ? 0 : 1, r: .38 });
}
for (let n = 0; n < 700 && rocas.length < 190; n++) {
  const d = 9 + az() ** 1.8 * 70, p = enPista(entre(2, N - 3), az() < .5 ? d : -d), e = az() < .12 ? entre(1.6, 3) : entre(.35, 1.1);
  if (!libre(p.x, p.z, 8.6 + e) || enGrada(p.x, p.z)) continue; rocas.push({ x: p.x, z: p.z, h: az() * 6.28, e, r: e * .85, t: az() });
}
const regar = (l, n, d0, dd) => { for (let i = 0; i < n; i++) { const d = d0 + az() ** 1.7 * dd, p = enPista(entre(2, N - 3), az() < .5 ? d : -d); if (libre(p.x, p.z, d0) && !enGrada(p.x, p.z)) l.push({ x: p.x, z: p.z, h: az() * 6.28, e: entre(.6, 1.35), t: az() }); } };
regar(arbustos, 720, 7.8, 55); regar(pasto, 1300, 7, 35);

// Letreros: canguro (precaución), flechas de curva
for (const [s, l] of [[95, 1], [268, -1], [668, 1], [905, 1], [1235, -1]]) { const p = enPista(s, l * 8.3); letreros.push({ ...p, tipo: 'canguro', r: .2 }); }
for (const [s, l, dir] of [[165, -1, 'der'], [287, 1, 'izq'], [418, -1, 'der'], [427, -1, 'der'], [436, -1, 'der'], [598, -1, 'der'], [642, 1, 'izq'], [872, 1, 'izq'], [998, -1, 'der'], [1007, -1, 'der'], [1016, -1, 'der'], [1155, 1, 'izq'], [1298, -1, 'der']]) { const p = enPista(s, l * 8.9); letreros.push({ ...p, tipo: dir, r: .25 }); }
{ const p = enPista(SALTO - 75, 8.3); letreros.push({ ...p, tipo: 'salto', r: .2 }); }
for (const [s, d] of [[182, 24], [330, -26], [515, 22], [722, -21], [1100, 24], [1255, 23], [1262, 27]]) { const p = enPista(s, d); if (libre(p.x, p.z, 12)) canguros.push({ x: p.x, z: p.z, h: az() * 6.28, e: entre(.85, 1.15), r: .4 }); }

obstaculos.push(...arboles, ...rocas.filter(r => r.e > .5), ...pacas, ...postes, ...letreros, ...canguros);
}
function barrancos() {
  // Público: a nivel del camino en salida y meta, y arriba de las paredes en las curvas cerradas
  [[INICIO - 14, INICIO + 24, 1, 6.6], [INICIO - 14, INICIO + 24, -1, 6.6], [362, 392, -1, 7.6], [560, 594, 1, 7.6], [1000, 1040, -1, 7.6], [1375, 1410, 1, 7.6], [META - 28, META + 18, -1, 6.6], [META - 28, META + 18, 1, 6.6]].forEach(([a, b, lado, sep], grupo) => {
    for (let s = a; s < b; s += .95) for (let f = 0; f < 2; f++) { if (az() < .3) continue; const p = enPista(s + entre(-.25, .25), lado * (sep + .8 + f * .9)); publico.push({ x: p.x, z: p.z, h: p.h + lado * Math.PI / 2, grupo, t: az(), e: entre(.88, 1.08) }); }
    for (let s = a - 1; s <= b + 1; s += 3) { const p = enPista(s, lado * sep); postes.push({ x: p.x, z: p.z, grupo, r: .15 }); }
  });
  for (const s of [INICIO, META]) for (const l of [-1, 1]) { const p = enPista(s, l * MAPA.arco); pacas.push({ x: p.x, z: p.z, h: p.h, r: .6, arco: true }); }
  const N = PUNTOS.length, cerca = (x, z) => publico.some(p => (p.x - x) ** 2 + (p.z - z) ** 2 < 14);
  // Mojones blancos en la orilla de cada barranco: marcan dónde se acaba el camino
  for (let s = 60; s < N - 4; s += 4) for (const l of [-1, 1]) if (altoLado(s, l) < -1.5) { const p = enPista(s, l * 4.25); mojones.push({ x: p.x, y: p.y, z: p.z, h: p.h }); }
  for (let n = 0; n < 1800 && arboles.length < 400; n++) {
    const d = 11.5 + az() ** 1.6 * 65, p = enPista(entre(2, N - 3), az() < .5 ? d : -d); if (!libre(p.x, p.z, 11) || cerca(p.x, p.z) || arboles.some(a => (a.x - p.x) ** 2 + (a.z - p.z) ** 2 < 14)) continue;
    arboles.push({ x: p.x, z: p.z, h: az() * 6.28, e: entre(.75, 1.4), tipo: az() < .2 ? 2 : az() < .5 ? 0 : 1, r: .38 });
  }
  for (let n = 0; n < 900 && rocas.length < 260; n++) {
    const d = 10.5 + az() ** 1.7 * 60, p = enPista(entre(2, N - 3), az() < .5 ? d : -d), e = az() < .2 ? entre(1.6, 3.4) : entre(.4, 1.3); if (!libre(p.x, p.z, 9.8 + e * .6) || cerca(p.x, p.z)) continue; rocas.push({ x: p.x, z: p.z, h: az() * 6.28, e, r: e * .85, t: az() });
  }
  const regar = (l, n, d0, dd) => { for (let i = 0; i < n; i++) { const d = d0 + az() ** 1.7 * dd, p = enPista(entre(2, N - 3), az() < .5 ? d : -d); if (libre(p.x, p.z, d0 - .3) && !cerca(p.x, p.z)) l.push({ x: p.x, z: p.z, h: az() * 6.28, e: entre(.6, 1.35), t: az() }); } };
  regar(arbustos, 620, 7.2, 50); regar(pasto, 900, 7, 30);
  // Flechas por fuera de las curvas 1 a 3, sobre la pared o al filo del barranco
  for (const c of CURVAS) if (c.tipo <= 3) { const l = c.dir === 'der' ? -1 : 1, m = (c.desde + c.hasta) / 2; for (const s of c.tipo === 1 ? [m - 11, m, m + 11] : [m - 6, m + 6]) { const p = enPista(s, l * 4.95); letreros.push({ ...p, tipo: c.dir, r: .1, base: p.y, tam: 1.4, alto: 2.35 }); } }
  { const p = enPista(SALTO - 70, 4.95); letreros.push({ ...p, tipo: 'salto', r: .1, base: p.y, tam: 1.4, alto: 2.35 }); }
  for (const [s, d] of [[52, -16], [66, 19], [300, -15], [1230, 16], [1800, 17], [1815, -18]]) { const p = enPista(s, d); if (libre(p.x, p.z, 11)) canguros.push({ x: p.x, z: p.z, h: az() * 6.28, e: entre(.85, 1.15), r: .4 }); }
  obstaculos.push(...arboles, ...rocas.filter(r => r.e > .5), ...pacas, ...postes, ...canguros);
}
function bosque() {
  // Público en salida, meta, doble salto tipo Bunnings + gran charco, doble vado central y salto/charco final
  const GRADAS = [
    [INICIO - 12, INICIO + 22, 1, 6.2], [INICIO - 8, INICIO + 18, -1, 6.2],
    [852, 956, 1, 7.0], [860, 948, -1, 7.0],
    [5104, 5146, 1, 6.8], [5196, 5236, -1, 6.8],
    [9492, 9600, 1, 7.0], [9504, 9590, -1, 7.0],
    [11248, 11358, 1, 7.0], [11258, 11348, -1, 7.0],
    [META - 24, META + 16, -1, 6.2], [META - 20, META + 14, 1, 6.2],
  ];
  const celda = (x, z, t = 8) => Math.floor(x / t) * 65536 + Math.floor(z / t);
  const gMap = new Map(), aMap = new Map();
  const meter = (M, x, z, o, t = 8) => { const k = celda(x, z, t); (M.get(k) || M.set(k, []).get(k)).push(o); };
  const cercaDe = (M, x, z, r2, t = 8) => {
    const cx = Math.floor(x / t), cz = Math.floor(z / t);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = M.get((cx + i) * 65536 + cz + j); if (l) for (const o of l) if ((o.x - x) ** 2 + (o.z - z) ** 2 < r2) return true; }
    return false;
  };
  GRADAS.forEach(([a, b, lado, sep], grupo) => {
    for (let s = a; s < b; s += 1.05) for (let f = 0; f < 2; f++) {
      if (az() < .26) continue;
      const p = enPista(s + entre(-.25, .25), lado * (sep + .9 + f * 1.0 + entre(-.15, .15)));
      const q = { x: p.x, z: p.z, h: p.h + lado * Math.PI / 2, grupo, t: az(), e: entre(.88, 1.08) };
      publico.push(q); meter(gMap, q.x, q.z, q, 10);
    }
    for (let s = a - 1; s <= b + 1; s += 3.2) { const p = enPista(s, lado * sep); postes.push({ x: p.x, z: p.z, grupo, r: .14 }); }
  });
  for (const s of [INICIO, META]) for (const l of [-1, 1]) { const p = enPista(s, l * MAPA.arco); pacas.push({ x: p.x, z: p.z, h: p.h, r: .6, arco: true }); }

  const N = PUNTOS.length;
  // Dos capas: eucaliptos completos junto al camino y, detrás, árboles ligeros (tipo 4) que cierran el horizonte
  const plantar = (cuantos, intentos, distancia, sep2, elegir) => {
    for (let n = 0, van = 0; n < intentos && van < cuantos; n++) {
      const d = distancia(), s = entre(4, N - 5), lado = az() < .5 ? 1 : -1, p = enPista(s, lado * d);
      if (!libre(p.x, p.z, 5.1) || cercaDe(gMap, p.x, p.z, 18, 10) || cercaDe(aMap, p.x, p.z, sep2, 6)) continue;
      const tipo = elegir(d);
      // Los árboles tipo 3 inclinan su copa hacia el camino para proyectar sombras cruzadas
      const h = tipo === 3 ? p.h + (lado > 0 ? Math.PI / 2 : -Math.PI / 2) + entre(-.35, .35) : az() * 6.28;
      const o = { x: p.x, z: p.z, h, e: entre(.85, 1.55), tipo, r: .36 };
      arboles.push(o); meter(aMap, o.x, o.z, o, 6); van++;
    }
  };
  plantar(4300, 13000, () => 5.25 + az() ** 1.3 * 9, 11, d => { const r = az(); return d < 9.5 && r < .4 ? 3 : r < .46 ? 0 : r < .94 ? 1 : 2; });
  plantar(9000, 19000, () => 13 + az() * 27, 9, () => 4);
  // Matorrales, helechos y arbustos densos hasta la orilla misma de la grava (no sólidos)
  for (let i = 0; i < 3800; i++) {
    const d = 3.65 + az() ** 1.8 * 24, s = entre(4, N - 5), p = enPista(s, az() < .5 ? d : -d);
    if (libre(p.x, p.z, 3.55) && !cercaDe(gMap, p.x, p.z, 12, 10)) arbustos.push({ x: p.x, z: p.z, h: az() * 6.28, e: entre(.65, 1.45), t: az() });
  }
  // Pasto espinoso / matas pegadas al borde del camino
  for (let i = 0; i < 4800; i++) {
    const d = 3.15 + az() ** 1.7 * 13, s = entre(4, N - 5), p = enPista(s, az() < .5 ? d : -d);
    if (libre(p.x, p.z, 3.05) && !cercaDe(gMap, p.x, p.z, 10, 10) && enCharco(s, 0) < .05) pasto.push({ x: p.x, z: p.z, h: az() * 6.28, e: entre(.6, 1.35), t: az() });
  }
  // Rocas de laterita y troncos caídos a los costados
  for (let n = 0; n < 1200 && rocas.length < 420; n++) {
    const d = 5.6 + az() ** 1.7 * 30, p = enPista(entre(6, N - 6), az() < .5 ? d : -d), e = az() < .15 ? entre(1.3, 2.4) : entre(.35, 1.0);
    if (!libre(p.x, p.z, 5.4 + e * .55) || cercaDe(gMap, p.x, p.z, 14, 10)) continue;
    rocas.push({ x: p.x, z: p.z, h: az() * 6.28, e, r: e * .82, t: az() });
  }
  for (let n = 0; n < 450 && troncos.length < 180; n++) {
    const d = 4.6 + az() ** 1.4 * 7.5, s = entre(25, N - 25), p = enPista(s, az() < .5 ? d : -d);
    if (!libre(p.x, p.z, 4.4) || cercaDe(gMap, p.x, p.z, 14, 10)) continue;
    troncos.push({ x: p.x, z: p.z, h: p.h + entre(-.5, .5), e: entre(.85, 1.5), t: az() });
  }
  // Flechas de curvas cerradas (tipos 1 a 3), avisos de salto y avisos de charco/agua
  for (const c of CURVAS) if (c.tipo <= 3) {
    const l = c.dir === 'der' ? -1 : 1, m = (c.desde + c.hasta) / 2;
    for (const s of c.tipo === 1 ? [m - 10, m, m + 10] : [m]) { const p = enPista(s, l * 4.55); letreros.push({ ...p, tipo: c.dir, r: .12, tam: 1.35, alto: 1.75 }); }
  }
  for (const r of SALTOS) {
    if (r.rampa < .9) continue; // evita duplicar cartel en el pre-salto Bunnings
    const p = enPista(r.s - 60, 4.65); letreros.push({ ...p, tipo: 'salto', r: .12, tam: 1.45, alto: 1.85 });
  }
  for (const ch of CHARCOS) {
    const p = enPista(ch.desde - 48, -4.65); letreros.push({ ...p, tipo: 'agua', r: .12, tam: 1.45, alto: 1.85 });
  }
  for (const s of [420, 2900, 6100, 8750]) {
    const p = enPista(s, 4.65); letreros.push({ ...p, tipo: 'canguro', r: .12, tam: 1.45, alto: 1.85 });
    const k = enPista(s + 45, 14); if (libre(k.x, k.z, 10)) canguros.push({ x: k.x, z: k.z, h: az() * 6.28, e: entre(.85, 1.15), r: .4 });
  }
  obstaculos.push(...arboles, ...rocas.filter(r => r.e > .55), ...pacas, ...postes, ...canguros);
}
export function montar() { // rellena las listas para el mapa actual
  semilla = 20260; for (const l of [arboles, rocas, arbustos, pasto, pacas, publico, letreros, canguros, postes, mojones, troncos, obstaculos]) l.length = 0;
  if (MAPA.tema === 'bosque') bosque(); else if (MAPA.lados) barrancos(); else outback();
}
montar();
