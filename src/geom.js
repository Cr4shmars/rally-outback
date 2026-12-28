// Utilidades para armar modelos low poly con color por vértice.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const C = new THREE.Color(), O = new THREE.Object3D();
export function pintar(g, color, variar = 0) {
  g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); C.set(color); const n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i += 3) { const v = 1 + (Math.sin(i * 12.9898 + n) * 43758.5453 % 1) * variar; for (let k = 0; k < 3; k++) { a[(i + k) * 3] = C.r * v; a[(i + k) * 3 + 1] = C.g * v; a[(i + k) * 3 + 2] = C.b * v; } }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
export function mover(g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) { O.position.set(x, y, z); O.rotation.set(rx, ry, rz); O.scale.set(sx, sy, sz); O.updateMatrix(); return g.applyMatrix4(O.matrix); }
export const caja = (w, h, l, x, y, z, color, rx = 0, ry = 0, rz = 0) => pintar(mover(new THREE.BoxGeometry(w, h, l), x, y, z, rx, ry, rz), color);
export function viga(a, b, w, h, color) { // caja entre dos puntos
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), g = new THREE.BoxGeometry(w, h, A.distanceTo(B)); O.position.copy(A).lerp(B, .5); O.scale.set(1, 1, 1); O.rotation.set(0, 0, 0); O.lookAt(B); O.updateMatrix(); return pintar(g.applyMatrix4(O.matrix), color);
}
export const cil = (r0, r1, h, n, x, y, z, color, rx = 0, ry = 0, rz = 0) => pintar(mover(new THREE.CylinderGeometry(r0, r1, h, n), x, y, z, rx, ry, rz), color);
export const unir = l => mergeGeometries(l.map(g => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); return g; }));
// Superficie que une secciones con igual número de puntos [[x,y],...] en distintas z
export function loft(secs, color, tapas = true) {
  const v = [], n = secs[0].p.length, P = (s, i) => [secs[s].p[(i + n) % n][0], secs[s].p[(i + n) % n][1], secs[s].z];
  for (let s = 0; s < secs.length - 1; s++) for (let i = 0; i < n; i++) v.push(...P(s, i), ...P(s + 1, i + 1), ...P(s + 1, i), ...P(s, i), ...P(s, i + 1), ...P(s + 1, i + 1));
  if (tapas) for (let i = 1; i < n - 1; i++) { v.push(...P(0, 0), ...P(0, i + 1), ...P(0, i)); const u = secs.length - 1; v.push(...P(u, 0), ...P(u, i), ...P(u, i + 1)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); if (typeof color !== 'function') return pintar(g, color);
  pintar(g, color(0, 1)); const c = g.attributes.color; for (let s = 0; s < secs.length - 1; s++) for (let i = 0; i < n; i++) { C.set(color(s, i)); for (let k = 0; k < 6; k++) c.setXYZ((s * n + i) * 6 + k, C.r, C.g, C.b); } return g; // color por tira
}
export function lienzo(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
