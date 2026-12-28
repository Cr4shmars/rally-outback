// Geometría de la etapa. JavaScript puro (sin Three.js) para poder simularla en Node.
import { MAPAS } from './mapas.js';
// Todo esto cambia al llamar usarMapa(n); quien lo importa siempre ve el mapa actual.
export let MAPA, NUM = 0, ANCHO, BERMA, INICIO, META, LARGO, SALTO, PUNTOS, CHECKPOINTS, CURVAS;
export let GX, GZ, NX, NZ, REJILLA, DIST, HUNDE;   // HUNDE: cuánto baja la malla del terreno bajo el camino
let S_SALTO, TRAMOS, ALTURAS, N, CERCA;

const suave = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
function altura(s) {
  let y = ALTURAS.at(-1)[1];
  for (let i = 0; i < ALTURAS.length - 1; i++) { const [a, ya] = ALTURAS[i], [b, yb] = ALTURAS[i + 1]; if (s >= a && s < b) { y = ya + (yb - ya) * suave(a, b, s); break; } }
  const u = s - (S_SALTO - 18);
  if (u > 0 && u <= 18) y += MAPA.rampa * (u / 18) ** 1.6; else if (u > 18 && u < 27) y += MAPA.rampa * (1 - (u - 18) / 9);
  return y;
}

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
CERCA = new Int16Array(NX * NZ);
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
  SALTO = S_SALTO; LARGO = META - INICIO; PUNTOS = construir(); N = PUNTOS.length; CURVAS = buscarCurvas();
  const cp = Math.round(LARGO / 90); // checkpoints seguidos, así cortar camino no sirve
  CHECKPOINTS = [...(MAPA.checkpoints ?? Array.from({ length: cp - 1 }, (_, i) => Math.round(INICIO + LARGO * (i + 1) / cp))), META];
  terreno();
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
  const s = Math.max(0, Math.min(N - 1.001, q.s)), i = s | 0, y = PUNTOS[i].y + (PUNTOS[i + 1].y - PUNTOS[i].y) * (s - i);
  return d <= BERMA ? y : y + (alturaRejilla(x, z) - y) * suave(BERMA, 9.5, d);
}
usarMapa(1);
