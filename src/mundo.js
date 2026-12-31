// Construye el mundo de cada mapa: cielo, terreno, pista, vegetación, público y letreros.
import * as THREE from 'three';
import { MAPA, ANCHO, BERMA, HUNDE, CHARCOS, altoLado, PUNTOS, REJILLA, DIST, NX, NZ, GX, GZ, CELDA, PIE, enPista, consultar, alturaSuelo, INICIO, META, enCharco, nivelCharco, piso } from './pista.js';
import * as E from './escenario.js'; import { materialTierra } from './tierra.js'; import { LUGARES, lugarDe, crearCielo, crearReflejos } from './ambiente.js';
import { especie, mata, roca, matRoca, matMadera, matRecorte, cartel, uViento } from './plantas.js'; import { Siembra } from './siembra.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { caja, cil, unir, mover, viga, lienzo } from './geom.js';

export const uTiempo = uViento;

// Malla de filas y columnas con luz suave; las aristas fuertes (pie de una pared) se conservan
function tiras(F, filas, extra) {
  const nf = F.length - 1, nc = F[0].length - 1, A = new THREE.Vector3(), B = new THREE.Vector3(), cara = [];
  const V = (f, c) => F[f][c];
  for (let f = 0; f < nf; f++) { cara.push([]); for (let c = 0; c < nc; c++) { const p = V(f, c), q = V(f + 1, c + 1), r = V(f, c + 1), t = V(f + 1, c); A.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]); B.set(r[0] - t[0], r[1] - t[1], r[2] - t[2]); cara[f].push(B.clone().cross(A).normalize()); } }
  const pos = [], nor = [], ext = [], pis = [], n = new THREE.Vector3();
  for (let f = filas[0]; f < filas[1]; f++) for (let c = 0; c < nc; c++) for (const [i, j] of [[0, 0], [0, 1], [1, 0], [0, 1], [1, 1], [1, 0]]) {
    const k = cara[f][c]; n.set(0, 0, 0); for (const a of [f + i - 1, f + i]) for (const b of [c + j - 1, c + j]) { const o = cara[a]?.[b]; if (o && o.dot(k) > .55) n.add(o); } n.normalize();
    pos.push(...V(f + i, c + j)); nor.push(n.x, n.y, n.z); const e = extra(f + i, c + j); ext.push(e[0], e[1], e[2]); pis.push(e[3].suelta, e[3].aspera, e[3].corruga);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('via', new THREE.Float32BufferAttribute(ext, 3)); g.setAttribute('piso', new THREE.Float32BufferAttribute(pis, 3)); return g;
}

// Relieves lejanos: forma según el lugar. Van detrás de la bruma y siguen a la cámara a medias, así nunca se alcanzan
function lejania(lugar) {
  const l = [], C = new THREE.Color(), poner = (g, a, r, y, tono, veta) => {
    g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); mover(g, Math.sin(a) * r, y, Math.cos(a) * r, 0, a, 0); const p = g.attributes.position, c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), h = p.getY(i), z = p.getZ(i), k = .86 + .14 * Math.sin((x - z) * veta + Math.sin(h * .2)) + .08 * Math.sin(h * .55 + x * .02); C.set(tono).multiplyScalar(k); C.toArray(c, i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); l.push(g);
  };
  // Mole de paredes empinadas y lomo redondeado, con canales de agua
  const mole = (w, h, f, sem, canal = .05) => { const g = new THREE.SphereGeometry(1, 72, 18, 0, 6.2832, 0, Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const a = Math.atan2(z, x), r = Math.hypot(x, z), k = 1 + .1 * Math.sin(a * 2 + sem) + .07 * Math.sin(a * 5 + sem * 2) + canal * Math.sin(a * 31 + sem) * (1 - y * .7); const rr = r ** .5 * k; p.setXYZ(i, Math.cos(a) * rr * w, y ** .62 * h * (1 + .07 * Math.sin(a * 3 + r * 4 + sem)), Math.sin(a) * rr * f); } g.computeVertexNormals(); return g; };
  const sierra = (largo, h, sem) => { const g = new THREE.PlaneGeometry(largo, 1, 60, 5), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), t = p.getY(i) + .5, u = x / largo * 2, e = Math.max(0, 1 - u ** 4), q = (.62 + .22 * Math.sin(x * .013 + sem) + .12 * Math.sin(x * .037 + sem * 3) + .05 * Math.sin(x * .11 + sem)) * e; p.setXYZ(i, x, t * h * q, -t * h * 1.6); } g.computeVertexNormals(); g.scale(-1, 1, -1); return g; };
  if (lugar === 'outback') {
    poner(mole(165, 58, 70, 1.3), .55, 640, -5, '#a8512f', .16);                                                    // monolito
    [[2.75, 30, 46], [2.83, 38, 62], [2.92, 34, 52], [2.99, 27, 40], [3.05, 22, 33]].forEach(([a, w, h], i) => poner(mole(w, h, w * .9, i * 2, .02), a, 650 + i % 2 * 30, -5, '#a05236', .05)); // cúpulas
    for (let i = 0; i < 9; i++) poner(sierra(420, 17 + 9 * Math.abs(Math.sin(i * 2.1)), i), i / 9 * 6.283 + .2, 700, -5, '#96573f', .03);
  } else if (lugar === 'canon') for (let i = 0; i < 12; i++) { const h = 34 + 30 * Math.abs(Math.sin(i * 2.3)); poner(i % 3 ? sierra(380, h * 1.2, i) : mole(120, h, 60, i, .04), i / 12 * 6.283, 640 + 50 * Math.sin(i * 3), -5, ['#9c4d32', '#8d4a35', '#a65a3a'][i % 3], .05); }
  else for (let i = 0; i < 12; i++) poner(sierra(520, 34 + 20 * Math.abs(Math.sin(i * 1.9)), i * 1.7), i / 12 * 6.283, 600 + 60 * Math.sin(i * 2.7), -5, ['#5b6a49', '#66724f', '#536347'][i % 3], .06);
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vAlto;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAlto = position.y;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vAlto;').replace('#include <fog_fragment>', 'gl_FragColor.rgb = mix(gl_FragColor.rgb, min(vec3(1.), fogColor + resplandor(normalize(vAire))), mix(.96, .5, smoothstep(-4., 46., vAlto)));'); };
  return new THREE.Mesh(unir(l), m);
}

export function crearMundo(raiz, render) { // construye el mapa que esté activo en pista.js, en su propio grupo
  const nombre = lugarDe(MAPA), L = LUGARES[nombre], bosque = nombre === 'bosque', canon = nombre === 'canon', c1 = new THREE.Color();
  const escena = new THREE.Group(); raiz.add(escena); const niebla = new THREE.Fog(c1.setRGB(...L.horizonte, THREE.SRGBColorSpace), 6, L.aire); raiz.fog = niebla;
  const cieloT = crearCielo(render, L, render.capabilities.maxTextureSize >= 8192 && innerWidth * devicePixelRatio > 1300 ? 6144 : 3072), reflejos = crearReflejos(render, L, cieloT);
  escena.add(new THREE.HemisphereLight(L.cielo, L.suelo, L.ambiente));
  const sol = new THREE.DirectionalLight(L.luz, L.fuerza); escena.add(sol, sol.target);
  const CAJA = 44, ADELANTE = 25; sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.radius = 2.4; Object.assign(sol.shadow.camera, { left: -CAJA, right: CAJA, top: CAJA, bottom: -CAJA, near: 5, far: 170 }); sol.shadow.bias = -.0009; sol.shadow.normalBias = .06;
  const cielo = cieloT.domo; cielo.renderOrder = -10; escena.add(cielo);

  // ---- Llanura y relieves al fondo ----
  const cx = GX + NX * CELDA / 2, cz = GZ + NZ * CELDA / 2, fondo = new THREE.Group(), matSuelo = materialTierra(nombre, false, ANCHO);
  const llano = new THREE.Mesh(new THREE.CircleGeometry(bosque ? 3400 : 1500, 24).rotateX(-Math.PI / 2).translate(cx, -.3, cz), matSuelo); escena.add(llano);
  fondo.add(lejania(nombre)); escena.add(fondo);
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), lejos = [], largoMapa = PUNTOS.length > 3000;
  const lejosDe = (m, r) => { m.geometry.computeBoundingSphere(); lejos.push({ m, c: m.geometry.boundingSphere.center, r: m.geometry.boundingSphere.radius + r }); };

  // ---- Terreno en bloques (para no dibujar lo que no se ve) ----
  const BL = 26, H = (i, j) => REJILLA[Math.min(NZ - 1, Math.max(0, j)) * NX + Math.min(NX - 1, Math.max(0, i))];
  for (let bj = 0; bj < NZ - 1; bj += BL) for (let bi = 0; bi < NX - 1; bi += BL) {
    const v = [], nn = [], ix = [], id = new Map(), n = new THREE.Vector3(), V = (i, j) => { const q = j * NX + i; if (id.has(q)) return id.get(q); v.push(GX + i * CELDA, REJILLA[q] - HUNDE[q], GZ + j * CELDA); n.set(H(i - 1, j) - H(i + 1, j), CELDA * 2, H(i, j - 1) - H(i, j + 1)).normalize(); nn.push(n.x, n.y, n.z); id.set(q, id.size); return id.size - 1; };
    for (let j = bj; j < Math.min(NZ - 1, bj + BL); j++) for (let i = bi; i < Math.min(NX - 1, bi + BL); i++) {
      const q = j * NX + i; if (Math.min(DIST[q], DIST[q + 1], DIST[q + NX], DIST[q + NX + 1]) > 108) continue;
      const a = V(i, j), b = V(i + 1, j), c = V(i, j + 1), d = V(i + 1, j + 1); ix.push(a, c, b, b, c, d);
    }
    if (!ix.length) continue; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); g.setIndex(ix);
    const m = new THREE.Mesh(g, matSuelo); m.receiveShadow = true; escena.add(m); if (largoMapa) lejosDe(m, L.aire);
  }

  // ---- Pista ----
  const medio = [10, 8.4, 7.4, 6.6, 6.3, 6, 5.7, 5.4, 5.1, PIE, 3.6, ANCHO, 1.5, .55];
  const cols = MAPA.lados ? [...medio.map(d => -d), ...medio.toReversed()] : bosque ? [-7.2, -4.6, -3.3, -2.4, -1.5, -.8, 0, .8, 1.5, 2.4, 3.3, 4.6, 7.2] : [-9.6, -6.6, -5, -2.5, -1, 1, 2.5, 5, 6.6, 9.6];
  const seccion = (s, d, k) => { // corte del cañón: camino plano y lados que suben o bajan con forma irregular
    const a = Math.abs(d), H = altoLado(s, d), n = Math.sin(s * .9 + k * 2.1) * .5 + Math.sin(s * .37 + k * 4.7) * .5, D = a < 5 ? d + (a > 2 && a < 4 ? n * .15 : 0) : d + Math.sign(d) * (.18 + n * .26) * Math.min(1, Math.abs(H) / 3), p = enPista(s, D);
    if (a > PIE && H > 1.5) { // pared: repisas de roca que se meten hacia afuera del camino, nunca hacia el carro
      const y = alturaSuelo(p.x, p.z), b = Math.floor((y - PUNTOS[Math.min(PUNTOS.length - 1, s | 0)].y) / 1.15), hz = (i, j) => Math.abs(Math.sin(i * 127.1 + j * 311.7) * 43758.5) % 1, u = s / 9 + b * .37, i = Math.floor(u), w = u - i, fuera = ((hz(b, i) * (1 - w) + hz(b, i + 1) * w) * .2 + hz(3, Math.floor(s / 14)) * .2) * Math.min(1, Math.max(0, a - PIE - .2) * 1.6) * (a < 8 ? 1 : .3), q = enPista(s, D + Math.sign(d) * fuera);
      return [q.x, y + (a > 9 ? -.25 : 0) + n * .12, q.z];
    }
    return [p.x, a <= PIE ? p.y : alturaSuelo(p.x, p.z) + (a > 9 ? -.25 : 0) + (a > 5 ? n * .3 * Math.min(1, Math.abs(H) / 3) : 0), p.z];
  };
  const matPista = materialTierra(nombre, true, ANCHO), NP = PUNTOS.length - 1.001;
  const fila = s => cols.map((d, k) => {
    if (MAPA.lados) return seccion(s, d, k);
    const orilla = k === 0 || k === cols.length - 1, p = enPista(s, d + (k > 1 && k < cols.length - 2 ? 0 : Math.sin(s * .65 + k) * .2));
    return [p.x, orilla ? alturaSuelo(p.x, p.z) - .3 : bosque ? alturaSuelo(p.x, p.z) : p.y, p.z];
  });
  for (let s0 = 0; s0 < PUNTOS.length - 1; s0 += 120) {
    const S = []; for (let s = s0 - 2; s <= s0 + 122; s += 2) if (s >= 0 && (s < PUNTOS.length + 1)) S.push(Math.min(s, NP)); const F = S.map(fila), a = S.indexOf(Math.min(s0, NP)), b = Math.min(F.length - 1, a + 60); if (b <= a) continue;
    const hum = S.map(s => CHARCOS.length ? Math.max(enCharco(s, 0), enCharco(s - 3, 0) * .6, enCharco(s + 3, 0) * .6, piso(s, 0).humeda * .5) : 0), PI = S.map(s => piso(s, 0));
    const m = new THREE.Mesh(tiras(F, [a, b], (f, c) => [cols[c], S[f], Math.abs(cols[c]) < BERMA + 1.4 ? hum[f] : 0, PI[f]]), matPista); m.receiveShadow = true; m.castShadow = !!MAPA.lados; escena.add(m); if (largoMapa) lejosDe(m, L.aire);
  }

  // ---- Charcos reflectantes de agua lodosa ----
  if (CHARCOS.length) {
    const matAgua = new THREE.MeshStandardMaterial({ color: '#3d2413', roughness: .16, metalness: 0, envMap: reflejos, envMapIntensity: .5, transparent: true, opacity: .9, polygonOffset: true, polygonOffsetFactor: -1 });
    matAgua.onBeforeCompile = s => { // ondas suaves: mueven el reflejo, no la superficie
      s.uniforms.tiempo = uTiempo; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vAgua;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAgua = position.xz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vAgua; uniform float tiempo;').replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec2 o = vec2(sin(vAgua.x*2.1+vAgua.y*1.3+tiempo*1.4)+.6*sin(vAgua.y*4.7-vAgua.x*2.9+tiempo*2.1), cos(vAgua.y*1.9-vAgua.x*1.1+tiempo*1.2)+.6*cos(vAgua.x*5.3+vAgua.y*3.1-tiempo*1.8));
        normal = normalize(normal + (viewMatrix * vec4(o.x, 0., o.y, 0.)).xyz * .05 * (1. - smoothstep(15., 60., length(vViewPosition))));`);
    };
    for (const ch of CHARCOS) {
      const yA = nivelCharco(ch), v = [], i0 = ch.desde + 1.2, i1 = ch.hasta - 1.2;
      const orilla = (s, l) => l * (BERMA + .45) * Math.min(1, Math.sqrt(Math.max(0, Math.min(s - i0, i1 - s)) / 4)) * (.93 + .07 * Math.sin(s * .9 + l * 2)); // puntas redondeadas y borde irregular
      for (let s = i0; s < i1; s += .5) {
        const s2 = Math.min(s + .5, i1), a1 = enPista(s, orilla(s, -1)), a2 = enPista(s, orilla(s, 1)), b1 = enPista(s2, orilla(s2, -1)), b2 = enPista(s2, orilla(s2, 1));
        v.push(a1.x, yA, a1.z, a2.x, yA, a2.z, b1.x, yA, b1.z, a2.x, yA, a2.z, b2.x, yA, b2.z, b1.x, yA, b1.z); // caras hacia arriba
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); g.computeBoundingSphere();
      const m = new THREE.Mesh(g, matAgua); m.receiveShadow = true; escena.add(m); lejos.push({ m, c: g.boundingSphere.center, r: g.boundingSphere.radius + 300 });
    }
  }


  // ---- Vegetación y rocas ----
  const plantas = new Siembra(escena), suelo = (o, mas = {}) => ({ ...o, y: alturaSuelo(o.x, o.z) - .05, ...mas }), esp = n => especie(render, n, bosque || n === 'roble' || n === 'seco' ? 'corteza_jarrah' : 'corteza_blanca');
  const reparto = bosque ? [['jarrah1'], ['jarrah2'], ['secoBosque'], ['inclinado'], ['jarrah1', 'jarrah2']] : canon ? [['fantasma1'], ['fantasma2'], ['boab', 'seco']] : [['fantasma1'], ['fantasma2', 'roble'], ['seco']];
  const porEspecie = {}; E.arboles.forEach((a, i) => { const l = reparto[a.tipo]; (porEspecie[l[i % l.length]] ??= []).push(suelo(a, { ey: a.tipo === 4 ? 1.15 : 1 })); });
  if (bosque) { // relleno lejano, solo visual: cierra el horizonte más allá de los árboles con los que se puede chocar
    let s = 99; const az = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
    for (let k = 0; k < 9000; k++) { const p = enPista(4 + az() * (PUNTOS.length - 8), (az() < .5 ? -1 : 1) * (41 + az() * 56)), h = az() * 6.28, e = .9 + az() * .6; if (consultar(p.x, p.z).dist > 40) porEspecie[k % 2 ? 'jarrah1' : 'jarrah2'].push(suelo({ x: p.x, z: p.z, h, e }, { ey: 1.15 })); }
  }
  for (const n in porEspecie) plantas.fija(porEspecie[n], { ...esp(n), corte: bosque ? 46 : 85, max: bosque ? 330 : 520, tinte: .14, topeC: bosque ? 420 : 300 });
  const tR = bosque ? '#c9a585' : '#e9b296', tx = bosque ? 'grava' : 'roca';
  for (let k = 0; k < 3; k++) plantas.fija(E.rocas.filter((_, i) => i % 3 === k).map(o => suelo(o, { ey: .75 + o.t * .6 })), { cerca: [[roca(k), matRoca(tx, tR)]], max: bosque ? 160 : 300, tinte: .18, topeC: 400 });
  if (E.troncos.length) plantas.fija(E.troncos.map(o => suelo(o)), { cerca: [[(() => { const g = new THREE.CylinderGeometry(.13, .2, 3.4, 8, 1).rotateX(Math.PI / 2).translate(0, .16, 0).toNonIndexed(); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(.7), 3)); return g; })(), matMadera('corteza_jarrah')]], max: 120, topeC: 60 });
  const M = { spinifex: [mata(3, 1.75, 1.05, [1.75, 1.6, 1.2]), matRecorte('spinifex', .01)], pasto: [mata(3, 1.05, .8, bosque ? [.85, .9, .7] : [.95, .92, .85]), matRecorte('pasto', .06, .4)], helecho: [mata(3, 1.5, 1.25, bosque ? [1.15, 1.5, .85] : [1.5, 1.35, .95]), matRecorte('helecho', .02)], balga: [mata(3, 2.5, 2.35, [1.45, 1.45, 1.1]), matRecorte('balga', .012)] };
  const matas = (l, k, max, ey = 1) => plantas.fija(l.map(o => suelo(o, { ey })), { cerca: [M[k]], max, sombra: k !== 'pasto', tinte: .2, topeC: 900 });
  if (bosque) { matas(E.arbustos.filter(a => a.t < .72), 'helecho', 130); matas(E.arbustos.filter(a => a.t >= .72), 'balga', 170); } else { matas(E.arbustos.filter(a => a.t < .3), 'helecho', 200, .8); matas(E.arbustos.filter(a => a.t >= .3), 'spinifex', 230); }
  matas(E.pasto, 'pasto', 90);
  // Alfombra de matas chicas alrededor de la cámara; no choca con nada
  const gente = E.publico, orden = bosque ? ['pasto', 'helecho'] : ['pasto', 'spinifex'], limite = MAPA.lados ? 10.6 : BERMA + (bosque ? .7 : 1.6);
  plantas.alfombra(orden.map((k, i) => ({ g: bosque && i ? mata(2, 1.15, .8, [1.15, 1.5, .85]) : i ? mata(2, 1.1, .62, [1.75, 1.6, 1.2]) : M[k][0], m: M[k][1], tope: 2200 })), { celda: 12, radio: bosque ? 70 : 90, crear: (i, j) => {
    const l = []; let s = (Math.imul(i, 73856093) ^ Math.imul(j, 19349663)) >>> 0; const az = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296; az();
    for (let k = 0, n = bosque ? 34 : 16; k < n; k++) { const x = (i + az()) * 12, z = (j + az()) * 12, t = az(), h = az() * 6.28, e = .55 + az() * .7, q = consultar(x, z), claro = Math.sin(x * .07) * Math.cos(z * .083) + Math.sin(x * .19 + z * .13) * .5; if (q.dist < limite + (t > .6 ? .5 : 0) || q.dist > 100 || claro < -.35 - az() * .5) continue; if (q.dist < 16 && gente.some(p => (p.x - x) ** 2 + (p.z - z) ** 2 < 2)) continue; l.push({ tipo: t > (bosque ? .42 : .5) ? 1 : 0, x, y: alturaSuelo(x, z) - .04, z, h, e }); }
    return l; } });
  sembrarPacas(); function sembrarPacas() { const l = E.pacas.filter(p => !p.arco); if (l.length) plantas.fija(l.map(p => suelo(p, { e: 1 })), { cerca: [[unir([caja(1.0, .75, 2.1, 0, .37, 0, '#bb9c58'), caja(1.03, .77, .05, 0, .37, .55, '#7d6234'), caja(1.03, .77, .05, 0, .37, -.55, '#7d6234')]), mat]], max: 300, topeC: 60 }); }
  if (E.canguros.length) escena.add(cartel('canguro', E.canguros.map(o => suelo(o, { c: 0 })), 1.75, 1.75, 1));

  const fijos = []; // cercas y postes en una sola malla
  // ---- Público y cintas ----
  for (let g = 0; g <= E.publico.reduce((m, p) => Math.max(m, p.grupo), 0); g++) {
    const l = E.publico.filter(p => p.grupo === g); if (!l.length) continue;
    const m = cartel('publico', l.map((p, i) => suelo(p, { c: (Math.floor(p.t * 997) + i) % 8, salta: p.t })), .87, 2.2, 8); escena.add(m); lejos.push({ m, c: m.boundingSphere.center, r: m.boundingSphere.radius + 330 });
    const ps = E.postes.filter(p => p.grupo === g), t = [];
    ps.forEach((p, i) => { const y = alturaSuelo(p.x, p.z); t.push(caja(.06, 1.1, .06, p.x, y + .5, p.z, '#d8d5cc')); const n = ps[i + 1]; if (n) { const yn = alturaSuelo(n.x, n.z); for (const h of [.95]) t.push(viga([p.x, y + h, p.z], [(p.x + n.x) / 2, (y + yn) / 2 + h - .05, (p.z + n.z) / 2], .012, .085, '#c8321f'), viga([(p.x + n.x) / 2, (y + yn) / 2 + h - .05, (p.z + n.z) / 2], [n.x, yn + h, n.z], .012, .085, '#efe9dc')); } });
    fijos.push(...t);
  }

  // ---- Letreros ----
  const canguro = c => { // silueta saltando
    c.fillStyle = c.strokeStyle = '#15161a'; c.lineCap = c.lineJoin = 'round';
    const curva = (w, ...p) => { c.lineWidth = w; c.beginPath(); c.moveTo(p[0], p[1]); if (p.length === 6) c.quadraticCurveTo(...p.slice(2)); else for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
    c.save(); c.translate(128, 132); c.scale(.92, .92);
    c.beginPath(); c.ellipse(-14, 4, 38, 24, -.62, 0, 7); c.fill(); c.beginPath(); c.ellipse(14, -20, 24, 15, -.75, 0, 7); c.fill();
    curva(13, 24, -32, 38, -52); c.beginPath(); c.ellipse(47, -57, 16, 8.5, .28, 0, 7); c.fill(); curva(6, 38, -62, 29, -80); curva(6, 43, -63, 39, -82);
    curva(7, 22, -12, 38, -2, 48, -9); curva(16, -34, 16, -72, 34, -88, 2); curva(9, -80, 14, -88, 2);
    curva(20, -18, 14, 4, 30); curva(10, 4, 32, -16, 52); curva(8, -16, 53, 16, 62); c.restore();
  };
  const placa = (f) => lienzo(256, 256, c => { c.clearRect(0, 0, 256, 256); f(c); });
  const rombo = f => placa(c => { c.translate(128, 128); c.rotate(Math.PI / 4); c.fillStyle = '#ffc20e'; c.beginPath(); c.roundRect(-86, -86, 172, 172, 14); c.fill(); c.lineWidth = 6; c.strokeStyle = '#15161a'; c.beginPath(); c.roundRect(-77, -77, 154, 154, 9); c.stroke(); c.setTransform(1, 0, 0, 1, 0, 0); f(c); });
  const flecha = d => placa(c => { c.fillStyle = '#15161a'; c.fillRect(0, 48, 256, 160); c.strokeStyle = '#ffc20e'; c.lineWidth = 30; for (const x of [40, 118, 196]) { c.beginPath(); c.moveTo(x - 22 * d, 70); c.lineTo(x + 24 * d, 128); c.lineTo(x - 22 * d, 186); c.stroke(); } });
  const tex = {
    canguro: rombo(canguro), der: flecha(1), izq: flecha(-1),
    salto: rombo(c => { c.fillStyle = '#15161a'; c.beginPath(); c.moveTo(62, 160); c.quadraticCurveTo(112, 158, 142, 112); c.lineTo(150, 160); c.lineTo(194, 160); c.lineTo(194, 172); c.lineTo(62, 172); c.fill(); }),
    agua: rombo(c => { c.strokeStyle = '#155fa0'; c.lineWidth = 14; c.lineCap = 'round'; for (const y of [108, 138, 168]) { c.beginPath(); c.moveTo(66, y); c.quadraticCurveTo(96, y - 16, 128, y); c.quadraticCurveTo(160, y + 16, 190, y); c.stroke(); } }),
  };
  for (const m of E.mojones) fijos.push(caja(.26, .5, .26, m.x, m.y + .2, m.z, '#fff4e0', 0, m.h, 0), caja(.28, .13, .28, m.x, m.y + .36, m.z, '#e8442e', 0, m.h, 0));
  const placas = {};
  for (const l of E.letreros) {
    const t = l.tam ?? (l.tipo === 'canguro' || l.tipo === 'salto' ? 2.1 : 2), y = l.base ?? alturaSuelo(l.x, l.z), en = g => mover(g, l.x, y, l.z, 0, l.h + Math.PI, 0);
    fijos.push(en(cil(.055, .055, 2.6, 6, 0, 1.2, -.09, '#9aa0a6'))); (placas[l.tipo] ??= []).push(en(new THREE.PlaneGeometry(t, t).translate(0, l.alto ?? (t === 2 ? 1.55 : 2.05), 0)));
  }
  for (const k in placas) escena.add(new THREE.Mesh(mergeGeometries(placas[k]), new THREE.MeshLambertMaterial({ map: tex[k], alphaTest: .5, side: THREE.DoubleSide, emissive: '#ffffff', emissiveMap: tex[k], emissiveIntensity: .25 })));
  const mf = new THREE.Mesh(unir(fijos), mat); mf.castShadow = true; escena.add(mf);

  // ---- Arcos de salida y meta ----
  const arco = (s, texto, color) => {
    const p = enPista(s), g = new THREE.Group(); g.position.set(p.x, p.y, p.z); g.rotation.y = p.h + Math.PI;
    const l = []; const w = MAPA.arco; for (const x of [-w, w]) l.push(caja(.9, 6.2, .9, x, 2.9, 0, color), caja(1.3, .6, 1.3, x, .2, 0, '#15161a')); l.push(caja(w * 2 + .9, .25, .95, 0, 6.05, 0, '#15161a'));
    const m = new THREE.Mesh(unir(l), mat); m.castShadow = true;
    const t = lienzo(1024, 128, (c, w, h) => { c.fillStyle = color; c.fillRect(0, 0, w, h); c.fillStyle = '#15161a'; for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) { c.fillRect(i * 32, j * 32, 32, 32); c.fillRect(w - 32 - i * 32, j * 32, 32, 32); } c.font = 'italic 800 118px "Barlow Condensed", "Arial Narrow", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(texto, w / 2, h / 2 + 7); });
    const tela = new THREE.Mesh(new THREE.BoxGeometry(w * 2 - .8, 1.7, .25), new THREE.MeshLambertMaterial({ map: t, emissive: '#fff', emissiveMap: t, emissiveIntensity: .2 })); tela.position.y = 5.05; tela.castShadow = true; g.add(m, tela); escena.add(g);
    const c = lienzo(320, 64, (c) => { for (let i = 0; i < 20; i++) for (let j = 0; j < 4; j++) { c.fillStyle = (i + j) % 2 ? '#15161a' : '#f6efe0'; c.fillRect(i * 16, j * 16, 16, 16); } });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(ANCHO * 2, 2).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: c, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); const a = enPista(s - 1), b = enPista(s + 1); q.position.y = .035; q.rotation.x = Math.atan2(b.y - a.y, 2); q.receiveShadow = true; g.add(q);
  };
  arco(INICIO, 'SALIDA', '#ffc20e'); arco(META, 'META', '#1fb5a8');

  let vista = 1, bajo = false;
  return {
    grupo: escena, sol, niebla, reflejos, lugar: L, plantas,
    calidad(b) { if (bajo !== b) { bajo = b; vista = b ? .62 : 1; plantas.vista = vista; plantas.x = 1e9; } },
    actualizar(cam, x, y, z, t) {
      uTiempo.value = t; cielo.position.copy(cam.position); fondo.position.set(cam.position.x * .8 + cx * .2, 0, cam.position.z * .8 + cz * .2);
      cam.updateMatrixWorld(); const e = cam.matrixWorld.elements, l = Math.hypot(e[8], e[10]) || 1, k = CAJA * 2 / 1024 * 8, sx = Math.round((x - e[8] / l * ADELANTE) / k) * k, sz = Math.round((z - e[10] / l * ADELANTE) / k) * k; sol.target.position.set(sx, y, sz); sol.position.set(sx + L.sol.x * 85, y + L.sol.y * 85, sz + L.sol.z * 85);
      for (const l of lejos) l.m.visible = (l.c.x - cam.position.x) ** 2 + (l.c.z - cam.position.z) ** 2 < l.r * l.r;
      plantas.actualizar(cam);
    },
  };
}
