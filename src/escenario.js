// Dónde va cada cosa del escenario. Sin Three.js: también define los obstáculos de la física.
import { PUNTOS, INICIO, META, SALTO, enPista, consultar } from './pista.js';
let semilla = 20260; const az = () => { semilla = (semilla * 1664525 + 1013904223) >>> 0; return semilla / 4294967296; };
const entre = (a, b) => a + az() * (b - a);
const libre = (x, z, m) => { const q = consultar(x, z); return q.dist >= m; };

export const arboles = [], rocas = [], arbustos = [], pasto = [], pacas = [], publico = [], letreros = [], canguros = [], postes = [];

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

export const obstaculos = [...arboles, ...rocas.filter(r => r.e > .5), ...pacas, ...postes, ...letreros, ...canguros];
