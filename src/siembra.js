// Dibuja miles de plantas con pocas llamadas: cerca de la cámara va el modelo completo; lejos, su retrato plano. Se reparte de nuevo solo cuando la cámara avanza o gira.
import * as THREE from 'three';
const O = new THREE.Object3D(), C = new THREE.Color();
export class Siembra {
  constructor(padre) { this.padre = padre; this.g = []; this.x = this.z = 1e9; this.dx = this.dz = 0; this.vista = 1; }
  malla(geo, mat, n, sombra) { const m = new THREE.InstancedMesh(geo, mat, n); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.setColorAt(0, C.set('#fff')); m.instanceColor.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.count = 0; m.castShadow = sombra; m.receiveShadow = true; this.padre.add(m); return m; }
  // lista: [{x, y, z, h, e, ey?, t}] fija. cerca: [[geo, mat], ...]; lejos: {g, m}; corte: distancia del cambio; max: hasta dónde se dibuja
  fija(lista, { cerca, lejos, corte = 60, max = 330, sombra = true, tinte = .16, topeC = 700, topeL = 5000 }) {
    if (!lista.length) return; const n = lista.length, M = new Float32Array(n * 16), T = new Float32Array(n * 3), P = new Float32Array(n * 2);
    lista.forEach((o, i) => { O.position.set(o.x, o.y, o.z); O.rotation.set(o.rx ?? 0, o.h, 0); O.scale.set(o.e, o.e * (o.ey ?? 1), o.e); O.updateMatrix(); O.matrix.toArray(M, i * 16); this.tono(o, tinte).toArray(T, i * 3); P[i * 2] = o.x; P[i * 2 + 1] = o.z; });
    const a = Math.min(n, topeC), b = Math.min(n, topeL); this.g.push({ n, M, T, P, corte, max, mc: cerca.map(([g, m]) => this.malla(g, m, lejos ? a : b, sombra)), ml: lejos ? this.malla(lejos.g, lejos.m, b, false) : null, tc: lejos ? a : b, tl: b });
  }
  tono(o, f) { const k = Math.abs(Math.sin(o.x * 12.9 + o.z * 78.2) * 43758.5) % 1, j = Math.abs(Math.sin(o.x * 39.3 + o.z * 11.1) * 24634.6) % 1, v = 1 - f + 2 * f * k; return C.setRGB(v * (1 + (j - .5) * f), v, v * (1 - (j - .5) * f)); }
  // Alfombra: matas generadas por celdas alrededor de la cámara. crear(i, j) devuelve [{tipo, x, y, z, h, e}]
  alfombra(tipos, { celda = 12, radio = 70, crear }) { this.al = { celda, radio, crear, memo: new Map(), t: tipos.map(({ g, m, tope }) => ({ m: this.malla(g, m, tope, false), tope })) }; }
  actualizar(cam, forzar) {
    const e = cam.matrixWorld.elements, l = Math.hypot(e[8], e[10]) || 1, dx = -e[8] / l, dz = -e[10] / l, x = cam.position.x, z = cam.position.z;
    if (!forzar && Math.hypot(x - this.x, z - this.z) < 5 && dx * this.dx + dz * this.dz > .985) return; this.x = x; this.z = z; this.dx = dx; this.dz = dz;
    for (const g of this.g) {
      const co = (g.corte * this.vista) ** 2, mx = (g.max * (.4 + .6 * this.vista)) ** 2; let c = 0, f = 0;
      for (let i = 0; i < g.n; i++) {
        const a = g.P[i * 2] - x, b = g.P[i * 2 + 1] - z, d = a * a + b * b; if (d > mx) continue; const ad = a * dx + b * dz; if (ad < -22 || (d > 2500 && ad * ad < d * .16)) continue; // detrás o muy de lado
        if (!g.ml || d < co) { if (c < g.tc) { for (const m of g.mc) this.pon(m, c, g, i); c++; } } else if (f < g.tl) this.pon(g.ml, f++, g, i);
      }
      for (const m of g.mc) this.cierra(m, c); if (g.ml) this.cierra(g.ml, f);
    }
    const al = this.al; if (!al) return; const R = al.radio * this.vista, i0 = Math.floor((x - R) / al.celda), i1 = Math.floor((x + R) / al.celda), j0 = Math.floor((z - R) / al.celda), j1 = Math.floor((z + R) / al.celda), n = al.t.map(() => 0); if (al.memo.size > 1500) al.memo.clear();
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const cx = (i + .5) * al.celda - x, cz = (j + .5) * al.celda - z; if (cx * cx + cz * cz > R * R || cx * dx + cz * dz < -14) continue; const k = i * 8192 + j; let l = al.memo.get(k);
      if (!l) { const q = al.crear(i, j); l = q.map(o => { O.position.set(o.x, o.y, o.z); O.rotation.set(0, o.h, 0); O.scale.set(o.e, o.e * (o.ey ?? 1), o.e); O.updateMatrix(); return { t: o.tipo, m: O.matrix.toArray(new Float32Array(16)), c: this.tono(o, .2).toArray() }; }); al.memo.set(k, l); }
      const lej = cx * cx + cz * cz > R * R * .3; for (let q = 0; q < l.length; q++) { if (lej && q % 2) continue; const o = l[q], a = al.t[o.t]; if (n[o.t] < a.tope) { const w = n[o.t]++; a.m.instanceMatrix.array.set(o.m, w * 16); a.m.instanceColor.array.set(o.c, w * 3); } }
    }
    al.t.forEach((a, i) => this.cierra(a.m, n[i]));
  }
  pon(m, k, g, i) { const A = m.instanceMatrix.array, B = m.instanceColor.array, a = k * 16, b = i * 16; for (let q = 0; q < 16; q++) A[a + q] = g.M[b + q]; B[k * 3] = g.T[i * 3]; B[k * 3 + 1] = g.T[i * 3 + 1]; B[k * 3 + 2] = g.T[i * 3 + 2]; }
  cierra(m, n) { m.count = n; m.visible = n > 0; if (!n) return; for (const [a, t] of [[m.instanceMatrix, 16], [m.instanceColor, 3]]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * t); a.needsUpdate = true; } }
}
