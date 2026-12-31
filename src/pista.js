// Geometría de la etapa. JavaScript puro (sin Three.js) para poder simularla en Node.
import { MAPAS } from './mapas.js';
// Todo esto cambia al llamar usarMapa(n); quien lo importa siempre ve el mapa actual.
export let MAPA, NUM = 0, ANCHO, BERMA, INICIO, META, LARGO, SALTO, SALTOS, CHARCOS, PUNTOS, CHECKPOINTS, CURVAS;
export let GX, GZ, NX, NZ, REJILLA, DIST, HUNDE;   // HUNDE: cuánto baja la malla del terreno bajo el camino
let S_SALTO, TRAMOS, ALTURAS, N, CERCA;

const suave = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
function alturaBase(s) {
  let y = ALTURAS.at(-1)[1];
  for (let i = 0; i < ALTURAS.length - 1; i++) { const [a, ya] = ALTURAS[i], [b, yb] = ALTURAS[i + 1]; if (s >= a && s < b) { y = ya + (yb - ya) * suave(a, b, s); break; } }
  return y;
}
function altura(s) {
  let y = alturaBase(s);
  if (MAPA.saltos) {
    for (const r of SALTOS) {
      const l = r.largo ?? 18, b = r.bajada ?? 9, u = s - (r.s - l);
      if (u > 0 && u <= l) y += r.rampa * (u / l) ** 1.6;
      else if (u > l && u < l + b) y += r.rampa * (1 - (u - l) / b);
    }
  } else {
    const u = s - (S_SALTO - 18);
    if (u > 0 && u <= 18) y += MAPA.rampa * (u / 18) ** 1.6; else if (u > 18 && u < 27) y += MAPA.rampa * (1 - (u - 18) / 9);
  }
  if (MAPA.charcos) {
    for (const c of CHARCOS) if (s > c.desde && s < c.hasta) {
      const w = Math.min(1, (s - c.desde) / 4.5, (c.hasta - s) / 4.5);
      y -= (c.prof ?? .11) * w * w * (3 - 2 * w);
    }
  }
  return y;
}
export function enCharco(s, d = 0) {
  if (!CHARCOS?.length || Math.abs(d) > BERMA + .7) return 0;
  for (const c of CHARCOS) if (s > c.desde && s < c.hasta) {
    const w = Math.min(1, (s - c.desde) / 3.5, (c.hasta - s) / 3.5), lat = 1 - suave(BERMA - .2, BERMA + .7, Math.abs(d));
    return w * lat;
  }
  return 0;
}
export function nivelCharco(c) { return Math.min(alturaBase(c.desde), alturaBase(c.hasta)) - .022; }
// ---------- Piso ----------
// Por metro de camino: cuánto hay de piedrita suelta, piso áspero, corrugado, humedad, y la inclinación de las curvas (peralte)
let PISO = null; const azar1 = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
export const onda = x => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return (azar1(i) * (1 - u) + azar1(i + 1) * u) * 2 - 1; }; // ruido: nunca se repite como lo haría un seno
function construirPiso() {
  PISO = null; const S = MAPA.superficies; if (!S) return;
  const P = PISO = Object.fromEntries(['suelta', 'aspera', 'corruga', 'humeda', 'peralte', 'rodada', 'libre'].map(k => [k, new Float32Array(N)]));
  S.forEach(([a, tipo], i) => { if (tipo === 'firme') return; const b = S[i + 1]?.[0] ?? N; for (let s = Math.max(0, a - 12); s < Math.min(N, b + 12); s++) P[tipo][s] = Math.max(P[tipo][s], suave(a - 12, a + 12, s) * (1 - suave(b - 12, b + 12, s))); });
  for (const c of CHARCOS) for (let s = Math.max(0, c.desde - 30 | 0); s < Math.min(N, c.hasta + 30); s++) P.humeda[s] = Math.max(P.humeda[s], suave(c.desde - 30, c.desde - 4, s) * (1 - suave(c.hasta + 4, c.hasta + 30, s)));
  const parche = (a, b, v) => { for (let s = Math.max(0, a | 0); s < Math.min(N, b); s++) P.corruga[s] = Math.max(P.corruga[s], v * suave(a, a + 5, s) * (1 - suave(b - 5, b, s))); };
  CURVAS.forEach((c, i) => { // el corrugado nace donde se frena y donde se acelera con fuerza; las rodadas, dentro de las curvas lentas
    if (c.tipo > 3) return; const m = Math.round((c.desde + c.hasta) / 2), z = azar1(i + 5), largo = 16 + azar1(i + 90) * 20;
    if (z < .34 || P.aspera[Math.max(0, c.desde - 20)] > .5) parche(c.desde - 4 - largo, c.desde - 4, .7 + .3 * azar1(i + 40)); if (c.tipo === 1 && z > .45) parche(c.hasta, c.hasta + 18, .7);
    if (c.tipo <= 2) for (let s = c.desde; s < c.hasta; s++) P.rodada[s] = Math.max(P.rodada[s], suave(c.desde, c.desde + 9, s) * (1 - suave(c.hasta - 9, c.hasta, s)) * (.6 + .4 * azar1(m)));
  });
  for (let s = 0; s < N; s++) {
    P.peralte[s] = Math.max(-1, Math.min(1, PUNTOS[s].k * 26)); let l = suave(INICIO + 14, INICIO + 34, s) * (1 - suave(META - 34, META - 16, s));
    for (const r of SALTOS) l *= 1 - suave(r.s - (r.largo ?? 18) - 12, r.s - (r.largo ?? 18) - 2, s) * (1 - suave(r.s + (r.bajada ?? 9) + 6, r.s + (r.bajada ?? 9) + 16, s));
    for (const c of CHARCOS) l *= 1 - suave(c.desde - 8, c.desde - 1, s) * (1 - suave(c.hasta + 1, c.hasta + 8, s)); P.libre[s] = l;
  }
}
// Forma del piso: bombeo en recta, peralte en curva, ondulación larga y suave, y detalle solo en lo áspero
export function relievePiso(s, d) {
  if (!PISO) return 0; const i = Math.max(0, Math.min(N - 1, Math.round(s))), l = PISO.libre[i], a = Math.abs(d), lat = 1 - suave(BERMA + .2, BERMA + 2.2, a); if (l <= 0 || lat <= 0) return 0;
  const p = PISO.peralte[i], c = Math.abs(p), D = Math.min(a, BERMA) * Math.sign(d);
  let y = -Math.min(a, BERMA) * .03 * (1 - c) + D * p * .045 + (onda(s / 31 + 7) * .05 + onda(s / 13 + 60) * .022) * (1 + d * .06 * onda(s / 23));
  const as = PISO.aspera[i]; if (as > 0) y += as * (onda(s / 5.3 + d * .31) * .034 + onda(s / 2.4 - d * .5 + 40) * .012);
  const ro = PISO.rodada[i]; if (ro > 0) { const x = Math.abs(d) - .8; y -= ro * .05 * Math.exp(-x * x * 14); }
  y += .07 * c * Math.exp(-((D * Math.sign(p) - BERMA + .25) ** 2) * 6);                                 // grava que los carros echan por fuera de la curva
  return y * l * lat;
}
const FIRME = { agarre: 1, suelta: 0, aspera: 0, corruga: 0, humeda: 0 };
// Lo que siente el carro. La línea limpia (centro) agarra más que la orilla, donde se junta la piedrita
export function piso(s, d) {
  if (!PISO) return FIRME; const i = Math.max(0, Math.min(N - 1, Math.round(s))), l = PISO.libre[i], su = PISO.suelta[i], as = PISO.aspera[i], co = PISO.corruga[i] * l, hu = PISO.humeda[i], orilla = suave(1.1, 2.7, Math.abs(d));
  return { agarre: (1 - .25 * su - .07 * as - .08 * hu - .07 * co) * (1 - (.13 - .06 * hu) * orilla), suelta: Math.max(su, orilla * .55 * (1 - hu)), aspera: as, corruga: co * (1 - orilla * .4), humeda: hu };
}
export const tipoPiso = s => { if (!PISO) return 'firme'; const i = Math.max(0, Math.min(N - 1, Math.round(s))); return PISO.suelta[i] > .5 ? 'suelta' : PISO.aspera[i] > .5 ? 'aspera' : 'firme'; };

function construir() {
  const total = TRAMOS.reduce((a, t) => a + t[0], 0);
  const k = new Float64Array(total + 1); let s = 0;
  for (const [l, g] of TRAMOS) { for (let i = 0; i < l; i++) k[s + i] = -g * Math.PI / 180 / l; s += l; }
  const pts = []; let x = 0, z = 0, h = 0;
  for (let i = 0; i <= total; i++) {
    let c = 0, n = 0; for (let j = -MAPA.suavizado; j <= MAPA.suavizado; j++) if (i + j >= 0 && i + j <= total) { c += k[i + j]; n++; } // entradas de curva suaves
    c /= n; pts.push({ x, z, y: altura(i), h, k: c, s: i });
    h += c; x += Math.sin(h); z += Math.cos(h);
  }
  return pts;
}

// Curvas para el copiloto. Tipo 1 = la más cerrada, 6 = la más abierta, según el radio.
const RADIOS = [17, 25, 36, 52, 76];
function buscarCurvas() {
  const l = []; let s = 0;
  for (const [largo, g] of TRAMOS) {
    if (g) { let k = 0; for (let i = s; i <= s + largo; i++) k = Math.max(k, Math.abs(PUNTOS[i].k)); const n = RADIOS.findIndex(r => 1 / k < r); l.push({ desde: s, hasta: s + largo, dir: g > 0 ? 'der' : 'izq', tipo: n < 0 ? 6 : n + 1, radio: 1 / k }); }
    s += largo;
  }
  return l;
}

// Consulta por distancia: lateral "d" es + a la derecha.
export function enPista(s, d = 0) {
  const i = Math.max(0, Math.min(N - 2, Math.floor(s))), f = s - i, a = PUNTOS[i], b = PUNTOS[i + 1], h = a.h + (b.h - a.h) * f;
  return { x: a.x + (b.x - a.x) * f - Math.cos(h) * d, z: a.z + (b.z - a.z) * f + Math.sin(h) * d, y: a.y + (b.y - a.y) * f, h, k: a.k };
}

// ---------- Terreno ----------
export const CELDA = 4, BORDE = 4.3, PIE = 4.7, ALCANCE = 10; const MARGEN = 116;
// Altura de los lados del camino: + pared, - barranco. lado < 0 = izquierda
export function altoLado(s, lado) {
  const L = MAPA.lados; if (!L) return 0; const k = lado < 0 ? 1 : 2;
  for (let i = 0; i < L.length - 1; i++) if (s < L[i + 1][0]) return L[i][k] + (L[i + 1][k] - L[i][k]) * suave(L[i][0], L[i + 1][0], s);
  return L.at(-1)[k];
}
const perfil = (H, d) => H * (H > 0 ? suave(PIE, 6.6, d) : suave(BORDE, 8.4, d));
export const ruido = (x, z) => Math.sin(x * 0.043 + 1.3) * Math.cos(z * 0.037) * 1.5 + Math.sin(x * 0.017 - z * 0.021) * 2.4 + Math.sin(x * 0.11 + z * 0.09) * 0.45;
function terreno() {
  const HI = new Float32Array(N), HD = new Float32Array(N); if (MAPA.lados) for (let q = 0; q < N; q++) { HI[q] = altoLado(q, -1); HD[q] = altoLado(q, 1); }
  const SN = PUNTOS.map(p => Math.sin(p.h)), CS = PUNTOS.map(p => Math.cos(p.h));
let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
for (const p of PUNTOS) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
x0 -= MARGEN; z0 -= MARGEN;
GX = x0; GZ = z0; NX = Math.ceil((x1 + MARGEN - x0) / CELDA) + 1; NZ = Math.ceil((z1 + MARGEN - z0) / CELDA) + 1;
  REJILLA = new Float32Array(NX * NZ); DIST = new Float32Array(NX * NZ); HUNDE = new Float32Array(NX * NZ);
  CERCA = N > 32700 ? new Int32Array(NX * NZ) : new Int16Array(NX * NZ);
  if (N > 3000) { // rejilla espacial para etapas largas (>3 km): O(N) en lugar de O(NX*NZ*N)
    const B = 36, bx = Math.ceil((x1 + MARGEN - x0) / B) + 2, bz = Math.ceil((z1 + MARGEN - z0) / B) + 2;
    const cubos = Array.from({ length: bx * bz }, () => []), activo = new Uint8Array(bx * bz), R = 3;
    for (let q = 0; q < N; q += 6) {
      const ci = Math.floor((PUNTOS[q].x - x0) / B), cj = Math.floor((PUNTOS[q].z - z0) / B);
      cubos[cj * bx + ci].push(q);
      for (let dj = -R; dj <= R; dj++) for (let di = -R; di <= R; di++) { const ni = ci + di, nj = cj + dj; if (ni >= 0 && ni < bx && nj >= 0 && nj < bz) activo[nj * bx + ni] = 1; }
    }
    DIST.fill(999);
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      const x = GX + i * CELDA, z = GZ + j * CELDA, ci = Math.floor((x - x0) / B), cj = Math.floor((z - z0) / B);
      if (!activo[cj * bx + ci]) continue;
      let m = 1e12, mi = 0, w = 0, y = 0;
      for (let dj = -R; dj <= R; dj++) for (let di = -R; di <= R; di++) {
        const ni = ci + di, nj = cj + dj; if (ni < 0 || ni >= bx || nj < 0 || nj >= bz) continue;
        for (const q of cubos[nj * bx + ni]) {
          const p = PUNTOS[q], d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < m) { m = d; mi = q; }
          const g = 1 / (d + 20) ** 2; w += g; y += g * p.y;
          if (MAPA.lados) y += g * ((z - p.z) * SN[q] - (x - p.x) * CS[q] < 0 ? HI : HD)[q];
        }
      }
      if (!w) continue;
      const d = Math.sqrt(m), c = j * NX + i; CERCA[c] = mi; DIST[c] = d;
      const borde = MAPA.tema === 'bosque' ? suave(4.4, 9.5, d) * (1.2 + .65 * Math.sin(x * .08 + z * .06)) : 0; // taludes suaves de bosque
      REJILLA[c] = y / w + borde + (ruido(x, z) + 1.4) * suave(9, 45, d);
      REJILLA[c] *= 1 - suave(65, 105, d);
      HUNDE[c] = d < (MAPA.tema === 'bosque' ? 5.8 : 8.2) ? .4 : 0;
    }
    return;
  }
for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
  const x = GX + i * CELDA, z = GZ + j * CELDA; let m = 1e12, mi = 0, w = 0, y = 0;
  for (let q = 0; q < N; q += 4) {
    const p = PUNTOS[q], d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < m) { m = d; mi = q; }
    const g = 1 / (d + 20) ** 2; w += g; y += g * (p.s > S_SALTO - 18 && p.s < S_SALTO + 9 ? 5 : p.y);
    if (MAPA.lados) y += g * ((z - p.z) * SN[q] - (x - p.x) * CS[q] < 0 ? HI : HD)[q];
  }
  const d = Math.sqrt(m), c = j * NX + i; CERCA[c] = mi; DIST[c] = d;
  REJILLA[c] = y / w + (ruido(x, z) + 1.4) * suave(9, 45, d);
  REJILLA[c] *= 1 - suave(65, 105, d); // se aplana hacia el horizonte
  if (!MAPA.lados) HUNDE[c] = d < 8.2 ? .4 : 0;
  else if (d < ALCANCE + .6) { const p = PUNTOS[mi], H = ((z - p.z) * SN[mi] - (x - p.x) * CS[mi] < 0 ? HI : HD)[mi]; HUNDE[c] = Math.max(1, REJILLA[c] - (p.y + Math.min(0, H) - 3)); }
}
}
export function usarMapa(n) {
  if (n === NUM) return; NUM = n; MAPA = MAPAS[n]; ({ tramos: TRAMOS, alturas: ALTURAS, ancho: ANCHO, berma: BERMA, salida: INICIO, meta: META, salto: S_SALTO } = MAPA);
  SALTO = S_SALTO; SALTOS = MAPA.saltos ?? (S_SALTO ? [{ s: S_SALTO, largo: 18, bajada: 9, rampa: MAPA.rampa }] : []); CHARCOS = MAPA.charcos ?? [];
  LARGO = META - INICIO; PUNTOS = construir(); N = PUNTOS.length; CURVAS = buscarCurvas();
  const cp = Math.round(LARGO / (LARGO > 4000 ? 150 : 90)); // checkpoints seguidos, así cortar camino no sirve
  CHECKPOINTS = [...(MAPA.checkpoints ?? Array.from({ length: cp - 1 }, (_, i) => Math.round(INICIO + LARGO * (i + 1) / cp))), META];
  construirPiso(); terreno();
}
export function alturaRejilla(x, z) {
  const u = Math.max(0, Math.min(NX - 1.001, (x - GX) / CELDA)), v = Math.max(0, Math.min(NZ - 1.001, (z - GZ) / CELDA));
  const i = u | 0, j = v | 0, f = u - i, g = v - j, c = j * NX + i;
  const a = REJILLA[c], b = REJILLA[c + 1], e = REJILLA[c + NX], h = REJILLA[c + NX + 1];
  return f + g < 1 ? a + (b - a) * f + (e - a) * g : h + (e - h) * (1 - f) + (b - h) * (1 - g); // mismos triángulos que la malla
}
// Punto de la pista más cercano. "pista" = índice previo para seguir solo ese tramo.
export function consultar(x, z, previo = -1) {
  let a, b;
  if (previo >= 0) { a = previo - 14; b = previo + 14; }
  else {
    const i = Math.max(0, Math.min(NX - 1, Math.round((x - GX) / CELDA))), j = Math.max(0, Math.min(NZ - 1, Math.round((z - GZ) / CELDA)));
    a = CERCA[j * NX + i] - 8; b = a + 16;
  }
  a = Math.max(0, a); b = Math.min(N - 1, b); let m = 1e12, k = a;
  for (let q = a; q <= b; q++) { const p = PUNTOS[q], d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < m) { m = d; k = q; } }
  const p = PUNTOS[k], dx = x - p.x, dz = z - p.z, av = dx * Math.sin(p.h) + dz * Math.cos(p.h);
  return { i: k, s: k + Math.max(-1, Math.min(1, av)), d: -dx * Math.cos(p.h) + dz * Math.sin(p.h), dist: Math.sqrt(m) };
}
export function alturaSuelo(x, z) {
  const q = consultar(x, z), d = Math.max(Math.abs(q.d), q.dist - 1); // fuera de los extremos también vale
  if (MAPA.lados) {
    if (d >= ALCANCE) return alturaRejilla(x, z);
    const s = Math.max(0, Math.min(N - 1.001, q.s)), i = s | 0, y = PUNTOS[i].y + (PUNTOS[i + 1].y - PUNTOS[i].y) * (s - i); if (d <= BORDE) return y;
    const a = y + perfil(altoLado(s, q.d), d); return d < 8.4 ? a : a + (alturaRejilla(x, z) - a) * suave(8.4, ALCANCE, d);
  }
  if (d > 9.5) return alturaRejilla(x, z);
  const s = Math.max(0, Math.min(N - 1.001, q.s)), i = s | 0, y = PUNTOS[i].y + (PUNTOS[i + 1].y - PUNTOS[i].y) * (s - i) + relievePiso(s, q.d);
  return d <= BERMA ? y : y + (alturaRejilla(x, z) - y) * suave(BERMA, 9.5, d);
}
usarMapa(1);
