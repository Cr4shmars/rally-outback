// Construye el outback: cielo, terreno, pista, vegetación, público y letreros.
import * as THREE from 'three';
import { MAPA, ANCHO, HUNDE, altoLado, PUNTOS, REJILLA, DIST, NX, NZ, GX, GZ, CELDA, PIE, enPista, alturaSuelo, ruido, INICIO, META } from './pista.js';
import * as E from './escenario.js'; import { materialTierra } from './tierra.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { caja, cil, unir, pintar, mover, viga, lienzo } from './geom.js';

export const SOL = new THREE.Vector3(-.62, .36, .7).normalize();
const NIEBLA = '#f0a274';
export const uTiempo = { value: 0 };

export function crearCielo() {
  return new THREE.Mesh(new THREE.SphereGeometry(900, 24, 14), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { sol: { value: SOL } },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `varying vec3 d; uniform vec3 sol;
      void main(){ vec3 n = normalize(d); float y = n.y; vec3 c = mix(vec3(.87,.36,.17), vec3(.93,.27,.23), smoothstep(.0,.13,y)); c = mix(c, vec3(.42,.13,.34), smoothstep(.1,.34,y)); c = mix(c, vec3(.07,.07,.26), smoothstep(.28,.85,y));
        float a = dot(n, sol); c += vec3(1.,.5,.15) * pow(max(a,0.), 9.) * .42; c = mix(c, vec3(1.,.86,.5), smoothstep(.9925,.9935,a));
        float b = sin(n.x*7.+n.z*3.)*.5+.5; float f = smoothstep(.0,.012, .022 - abs(y-.17-.03*sin(atan(n.x,n.z)*3.)) ) * smoothstep(.45,.8,b); c = mix(c, vec3(1.,.52,.32), f*.5);
        gl_FragColor = vec4(c,1.); 
        #include <colorspace_fragment>
      }` }));
}
// Mapa de reflejos del carro: el mismo cielo con suelo rojo, calculado una sola vez
export function crearReflejos(render) {
  const e = new THREE.Scene(), g = new THREE.PMREMGenerator(render), tono = render.toneMapping; render.toneMapping = THREE.NoToneMapping;
  const suelo = new THREE.Mesh(new THREE.CircleGeometry(850, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#a8502c' })); suelo.position.y = -14;
  const sol = new THREE.Mesh(new THREE.SphereGeometry(48, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 5.4, 3.4) })); sol.position.copy(SOL).multiplyScalar(700);
  e.add(crearCielo(), suelo, sol); const t = g.fromScene(e, .012, 1, 1000).texture; g.dispose(); render.toneMapping = tono; return t;
}

export function crearMundo(raiz) { // construye el mapa que esté activo en pista.js, en su propio grupo
  const escena = new THREE.Group(); raiz.add(escena); raiz.fog = new THREE.Fog(NIEBLA, 8, 335);
  escena.add(new THREE.HemisphereLight('#ffd6c4', '#8a5c40', 1.7));
  const sol = new THREE.DirectionalLight('#ffc68c', 3.7); escena.add(sol, sol.target);
  const relleno = new THREE.DirectionalLight('#e2a48c', .95); relleno.position.set(.5, .45, -.8); escena.add(relleno);
  sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.radius = 3.2; Object.assign(sol.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 5, far: 130 }); sol.shadow.bias = -.0012; sol.shadow.normalBias = .05;

  // ---- Cielo de atardecer con sol ----
  const cielo = crearCielo();
  cielo.renderOrder = -10; escena.add(cielo);

  // ---- Llanura y mesetas al fondo ----
  const cx = GX + NX * CELDA / 2, cz = GZ + NZ * CELDA / 2;
  const llano = new THREE.Mesh(new THREE.CircleGeometry(1300, 24).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#bd5c36' })); llano.position.set(cx, -.25, cz); escena.add(llano);
  const mesas = [], fondo = new THREE.Group();
  for (let i = 0; i < 15; i++) {
    const a = i / 15 * 6.283 + Math.sin(i * 7) * .15, r = 640 + 90 * Math.sin(i * 3.1), h = 38 + 34 * Math.abs(Math.sin(i * 2.3)), w = 70 + 60 * Math.abs(Math.cos(i * 1.7));
    const g = i % 4 === 1 ? new THREE.SphereGeometry(1, 9, 5, 0, 6.283, 0, Math.PI / 2) : new THREE.CylinderGeometry(.72, 1, 1, 9, 2).translate(0, .5, 0);
    const p = g.attributes.position; for (let k = 0; k < p.count; k++) { const n = 1 + .11 * Math.sin(p.getX(k) * 9 + i) + .09 * Math.cos(p.getZ(k) * 8); p.setX(k, p.getX(k) * n); p.setZ(k, p.getZ(k) * n); }
    mesas.push(pintar(mover(g, Math.sin(a) * r, -4, Math.cos(a) * r, 0, a, 0, w * 1.5, h, w * .8), ['#c8683f', '#ba5c40', '#b0553c'][i % 3]));
  }
  // Las mesetas están más lejos que la niebla: llevan su propia bruma, más densa al pie
  const matMesa = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, fog: false }), nb = new THREE.Color(NIEBLA).getRGB({}, THREE.SRGBColorSpace);
  matMesa.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vAlto;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAlto = position.y;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vAlto;').replace('#include <fog_fragment>', `gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(${[nb.r, nb.g, nb.b].map(x => x.toFixed(3))}), mix(.86, .42, smoothstep(-2., 52., vAlto)));`); };
  const mm = new THREE.Mesh(unir(mesas), matMesa); mm.geometry.computeVertexNormals(); fondo.add(mm); escena.add(fondo);

  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  // Capas de roca de las paredes: el color depende de la altura
  const capas = ['#8f3424', '#b8492b', '#d9763f', '#a83e29', '#e6a062', '#c4552f', '#96382a', '#d2683a'].map(c => new THREE.Color(c)), capa = y => capas[((Math.floor(y / 1.15) % 8) + 8) % 8];
  const c1 = new THREE.Color(), tonos = ['#c04a28', '#b34124', '#cc5630', '#a93b22'].map(c => new THREE.Color(c)), seco = new THREE.Color('#cf8a3c');

  // ---- Terreno en bloques (para no dibujar lo que no se ve) ----
  const BL = 26, matSuelo = materialTierra();
  for (let bj = 0; bj < NZ - 1; bj += BL) for (let bi = 0; bi < NX - 1; bi += BL) {
    const v = [], col = [];
    for (let j = bj; j < Math.min(NZ - 1, bj + BL); j++) for (let i = bi; i < Math.min(NX - 1, bi + BL); i++) {
      const q = j * NX + i, id = [q, q + 1, q + NX, q + NX + 1]; if (Math.min(...id.map(k => DIST[k])) > 108) continue;
      const P = id.map((k, n) => [GX + (i + n % 2) * CELDA, REJILLA[k] - HUNDE[k], GZ + (j + (n >> 1)) * CELDA]);
      for (const [a, b, c] of [[0, 2, 1], [1, 2, 3]]) {
        v.push(...P[a], ...P[b], ...P[c]); const t = Math.abs(Math.sin(i * 127.1 + j * 311.7 + a * 74.7) * 43758.5) % 1;
        c1.copy(tonos[t * 4 | 0]); const m = ruido(P[a][0] * 1.7 + 50, P[a][2] * 1.7); if (m > 1.2) c1.lerp(seco, Math.min(.55, (m - 1.2) * .4));
        if (MAPA.lados) { const y = [P[a][1], P[b][1], P[c][1]]; if (Math.max(...y) - Math.min(...y) > 3.4) c1.copy(capa((y[0] + y[1] + y[2]) / 3)); }
         for (let k = 0; k < 3; k++) col.push(c1.r * 255, c1.g * 255, c1.b * 255);
      }
    }
    if (!v.length) continue; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(col), 3, true)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, matSuelo); m.receiveShadow = true; escena.add(m);
  }

  // ---- Pista ----
  const medio = [10, 8.4, 7.4, 6.6, 5.9, 5.3, PIE, 3.6, ANCHO, 1.5, .55], cols = MAPA.lados ? [...medio.map(d => -d), ...medio.toReversed()] : [-9.6, -6.6, -5, -2.5, -1, 1, 2.5, 5, 6.6, 9.6];
  const tonL = ['#c25a2e', '#d08045', '#e0a066', '#c98650', '#e8ad72'], tonP = (MAPA.lados ? [...Array(7).fill('#a8482b'), ...tonL, ...tonL.slice(0, 4).reverse(), ...Array(7).fill('#a8482b')].slice(0, 21) : ['#c25a2e', '#d9793f', '#e39150', '#d47a42', '#e69a58', '#d47a42', '#e39150', '#d9793f', '#c25a2e']).map(c => new THREE.Color(c));
  const seccion = (s, d, k) => { // corte del cañón: camino plano y lados que suben o bajan con forma irregular
    const a = Math.abs(d), H = altoLado(s, d), n = Math.sin(s * .9 + k * 2.1) * .5 + Math.sin(s * .37 + k * 4.7) * .5, D = a < 5 ? d + (a > 2 && a < 4 ? n * .15 : 0) : d + Math.sign(d) * (.18 + n * .26) * Math.min(1, Math.abs(H) / 3), p = enPista(s, D);
    return [p.x, a <= PIE ? p.y : alturaSuelo(p.x, p.z) + (a > 9 ? -.25 : 0) + (a > 5 ? n * .3 * Math.min(1, Math.abs(H) / 3) : 0), p.z];
  };
  const matPista = materialTierra(true), tonM = new THREE.Color('#dc8a50'); for (let k = 0; k < tonP.length; k++) if (Math.abs(cols[k] + cols[k + 1]) < 9.2) tonP[k].lerp(tonM, .6); // franjas más parejas: el detalle lo pone el sombreador
  for (let s0 = 0; s0 < PUNTOS.length - 1; s0 += 120) {
    const v = [], via = [], col = []; const F = s => cols.map((d, k) => { if (MAPA.lados) return seccion(s, d, k); const p = enPista(s, d + (k > 1 && k < 8 ? 0 : Math.sin(s * .7 + k) * .22)); return [p.x, k === 0 || k === 9 ? alturaSuelo(p.x, p.z) - .3 : p.y, p.z]; });
    for (let s = s0; s < Math.min(PUNTOS.length - 1, s0 + 120); s += 2) {
      const a = F(s), b = F(Math.min(s + 2, PUNTOS.length - 1.001));
      for (let k = 0; k < cols.length - 1; k++) { const d0 = cols[k], d1 = cols[k + 1], z = Math.min(s + 2, PUNTOS.length - 1.001); via.push(d0, s, d0, z, d1, s, d1, s, d0, z, d1, z); v.push(...a[k], ...a[k + 1], ...b[k], ...a[k + 1], ...b[k + 1], ...b[k]); const t = .95 + .1 * (Math.abs(Math.sin(s * 91.7 + k * 47.3) * 43758.5) % 1); c1.copy(tonP[k]); if (MAPA.lados && Math.abs(cols[k] + cols[k + 1]) > 9.5 && Math.abs(altoLado(s, cols[k])) > 1.5) { const y = (a[k][1] + a[k + 1][1] + b[k][1] + b[k + 1][1]) / 4; if (Math.abs(a[k][1] - a[k + 1][1]) > .45) c1.copy(capa(y)); } c1.multiplyScalar(t); for (let n = 0; n < 6; n++) col.push(c1.r * 255, c1.g * 255, c1.b * 255); }
    }
    for (let i = 0; i < v.length; i += 9) for (let k = 0; k < 3; k++) { const t = v[i + 3 + k]; v[i + 3 + k] = v[i + 6 + k]; v[i + 6 + k] = t; } // orden de caras hacia arriba
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(col.map(x => Math.min(255, x))), 3, true)); g.setAttribute('via', new THREE.Float32BufferAttribute(via, 2)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, matPista); m.receiveShadow = true; m.castShadow = !!MAPA.lados; escena.add(m);
  }

  // ---- Vegetación y rocas (instancias por zonas) ----
  const lejos = [], O = new THREE.Object3D();
  const sembrar = (lista, geo, { hundir = 0, sombra = true, tinte = .12, ey = () => 1, max = 330 } = {}) => {
    const zonas = new Map(); for (const o of lista) { const k = `${Math.floor(o.x / 170)},${Math.floor(o.z / 170)}`; (zonas.get(k) || zonas.set(k, []).get(k)).push(o); }
    for (const l of zonas.values()) {
      const m = new THREE.InstancedMesh(geo, mat, l.length); m.castShadow = sombra;
      l.forEach((o, i) => { O.position.set(o.x, alturaSuelo(o.x, o.z) - hundir * o.e, o.z); O.rotation.set(0, o.h, 0); O.scale.set(o.e, o.e * ey(o), o.e); O.updateMatrix(); m.setMatrixAt(i, O.matrix); c1.setScalar(1 - tinte + tinte * 2 * (Math.abs(Math.sin(o.x * 7 + o.z)) )); m.setColorAt(i, c1); });
      m.computeBoundingSphere(); escena.add(m); lejos.push({ m, c: m.boundingSphere.center, r: m.boundingSphere.radius + max });
    }
  };
  const bola = (r, x, y, z, c, a = .62) => pintar(mover(new THREE.IcosahedronGeometry(1, 0), x, y, z, x, y * 3, z, r, r * a, r), c, .07);
  const PAL = '#eadfcf', PAL2 = '#cdb9a4';
  const euc = [
    unir([viga([0, -.4, 0], [.25, 2.2, .1], .34, .34, PAL), viga([.25, 2.1, .1], [-.45, 4.4, .2], .24, .24, PAL2), viga([.25, 2.1, .1], [1.3, 4, -.3], .18, .18, PAL), bola(1.55, -.6, 5, .2, '#5f8a4e'), bola(1.25, 1.5, 4.5, -.4, '#79a05a'), bola(1.05, .3, 5.8, -.3, '#8fb067')]),
    unir([viga([0, -.4, 0], [-.2, 3.4, 0], .3, .3, PAL), viga([-.2, 3.2, 0], [.7, 5.6, .3], .2, .2, PAL2), viga([-.2, 2.8, 0], [-1.3, 4.7, -.4], .15, .15, PAL), bola(1.3, .8, 6.2, .3, '#6b9553'), bola(1.15, -1.4, 5.1, -.4, '#55804a'), bola(.9, .1, 5.2, .9, '#86a95f'), bola(.8, -.3, 6.9, -.1, '#93b56c')]),
    unir([viga([0, -.4, 0], [.1, 2.6, 0], .32, .32, '#a58d7c'), viga([.1, 2.4, 0], [1.1, 4, .3], .16, .16, '#b9a291'), viga([.1, 1.9, 0], [-1, 3.6, -.3], .14, .14, '#a58d7c'), viga([-.6, 3, -.2], [-.5, 4.2, .3], .09, .09, '#b9a291'), viga([.7, 3.3, .2], [.5, 4.6, -.2], .09, .09, '#a58d7c')])];
  euc.forEach((g, t) => sembrar(E.arboles.filter(a => a.tipo === t), g));
  const roca = pintar(mover(new THREE.DodecahedronGeometry(1, 0), 0, .28, 0, .3, .5, .2, 1, .72, .9), '#a5533b', .1);
  sembrar(E.rocas, roca, { ey: o => .75 + o.t * .6, tinte: .2, max: 260 });
  const hojas = (c1, c2, n, h) => unir(Array.from({ length: n }, (_, i) => { const a = i / n * 6.283; return cil(0, .17, h * (.8 + .3 * Math.sin(i * 5)), 3, Math.cos(a) * .27, h * .4, Math.sin(a) * .27, i % 2 ? c1 : c2, Math.sin(a) * .55, 0, -Math.cos(a) * .55); }));
  sembrar(E.arbustos.filter(a => a.t < .55), unir([bola(.62, 0, .3, 0, '#b3a04a', .75), bola(.42, .5, .22, .2, '#c9b257', .75), bola(.36, -.35, .2, .4, '#8f9a4c', .8)]), { sombra: false, max: 170 });
  sembrar(E.arbustos.filter(a => a.t >= .55), hojas('#d8b04e', '#b98f3a', 9, 1.05), { sombra: false, max: 170 });
  sembrar(E.pasto, hojas('#e6c463', '#cfa347', 5, .55), { sombra: false, max: 95 });
  sembrar(E.pacas.filter(p => !p.arco).map(p => ({ ...p, e: 1 })), unir([caja(1.0, .75, 2.1, 0, .37, 0, '#e8b83e'), caja(1.03, .77, .07, 0, .37, .55, '#a8762a'), caja(1.03, .77, .07, 0, .37, -.55, '#a8762a')]));
  const cang = (() => { const c = '#b06a3c', d = '#8a4e2c', p = '#d9a273'; return unir([bola(.36, 0, .72, -.05, c, 1.25), bola(.24, 0, 1.12, .12, c, 1.2), bola(.2, 0, .72, .2, p, 1.4), viga([0, 1.2, .15], [0, 1.5, .24], .15, .15, c), caja(.17, .17, .32, 0, 1.58, .34, c, .2), caja(.05, .25, .08, .07, 1.78, .22, d, -.2, 0, -.2), caja(.05, .25, .08, -.07, 1.78, .22, d, -.2, 0, .2), viga([.17, 1.1, .25], [.14, .86, .46], .07, .07, d), viga([-.17, 1.1, .25], [-.14, .86, .46], .07, .07, d), viga([.22, .7, 0], [.24, .32, .28], .17, .2, c), viga([-.22, .7, 0], [-.24, .32, .28], .17, .2, c), caja(.12, .08, .6, .24, .05, .22, d), caja(.12, .08, .6, -.24, .05, .22, d), viga([.24, .34, .26], [.24, .05, -.02], .09, .09, d), viga([-.24, .34, .26], [-.24, .05, -.02], .09, .09, d), viga([0, .55, -.25], [0, .12, -.75], .17, .17, c), viga([0, .13, -.72], [0, .07, -1.35], .1, .1, d)]); })();
  sembrar(E.canguros, cang);

  const fijos = []; // cercas y postes en una sola malla
  // ---- Público y cintas ----
  const ropa = ['#ffc20e', '#1fb5a8', '#f4f1e8', '#e8442e', '#2f6fe0', '#ff7ab0', '#7ccf4a', '#ff8a1e'], piel = ['#8a5636', '#c98d63', '#e8b48d', '#6b4029'], gor = ['#c8a064', '#f4f1e8', '#5a4030', '#e8442e'];
  const matP = mat.clone(); matP.onBeforeCompile = s => { s.uniforms.uT = uTiempo; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 fase; uniform float uT;').replace('#include <begin_vertex>', `#include <begin_vertex>
    float br = abs(sin(uT*(5.+fase.x*3.)+fase.x*20.)); transformed.y += br*br*.24*step(.35,fase.x); transformed.y += fase.y*br*.12;`); };
  for (let g = 0; g <= E.publico.reduce((m, p) => Math.max(m, p.grupo), 0); g++) {
    const l = [];
    for (const p of E.publico.filter(p => p.grupo === g)) {
      const k = Math.floor(p.t * 997), y = alturaSuelo(p.x, p.z), c = ropa[k % 8], r = piel[k % 4], arriba = p.t > .45;
      const q = [caja(.3, .75, .2, 0, .37, 0, ['#2b3350', '#6b5138', '#3b3b42'][k % 3]), caja(.42, .6, .26, 0, 1.03, 0, c), bola(.15, 0, 1.52, 0, r, 1.15)];
      if (k % 3) q.push(cil(.12, .15, .12, 6, 0, 1.67, 0, gor[k % 4]), cil(.27, .27, .03, 7, 0, 1.61, 0, gor[k % 4]));
      const nb = q.length; for (const x of [-1, 1]) q.push(arriba ? viga([x * .24, 1.25, 0], [x * .36, 1.85, .08], .1, .1, r) : viga([x * .25, 1.27, 0], [x * .3, .75, .08], .1, .1, c));
      if (k % 11 === 0) q.push(viga([.36, 1.8, .08], [.4, 2.7, .08], .04, .04, '#eee'), caja(.75, .45, .03, .78, 2.45, .08, ropa[(k >> 2) % 8]));
      q.forEach((o, i) => { const n = o.attributes.position.count, f = new Float32Array(n * 2); for (let j = 0; j < n; j++) { f[j * 2] = p.t; f[j * 2 + 1] = i >= nb && arriba ? 1 : 0; } o.setAttribute('fase', new THREE.BufferAttribute(f, 2)); mover(o, p.x, y, p.z, 0, p.h, 0, p.e); l.push(o); });
    }
    const m = new THREE.Mesh(unir(l), matP); m.geometry.computeBoundingSphere(); escena.add(m); lejos.push({ m, c: m.geometry.boundingSphere.center, r: 280 });
    const ps = E.postes.filter(p => p.grupo === g), t = [];
    ps.forEach((p, i) => { const y = alturaSuelo(p.x, p.z); t.push(caja(.09, 1.1, .09, p.x, y + .5, p.z, '#f4f1e8')); const n = ps[i + 1]; if (n) { const yn = alturaSuelo(n.x, n.z); for (const h of [.9, .5]) t.push(viga([p.x, y + h, p.z], [(p.x + n.x) / 2, (y + yn) / 2 + h, (p.z + n.z) / 2], .03, .11, '#e8442e'), viga([(p.x + n.x) / 2, (y + yn) / 2 + h, (p.z + n.z) / 2], [n.x, yn + h, n.z], .03, .11, '#fff4e0')); } });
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
  const tex = { canguro: rombo(canguro), der: flecha(1), izq: flecha(-1), salto: rombo(c => { c.fillStyle = '#15161a'; c.beginPath(); c.moveTo(62, 160); c.quadraticCurveTo(112, 158, 142, 112); c.lineTo(150, 160); c.lineTo(194, 160); c.lineTo(194, 172); c.lineTo(62, 172); c.fill(); }) };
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

  return {
    grupo: escena, sol, actualizar(cam, x, y, z, t) {
      uTiempo.value = t; cielo.position.copy(cam.position); fondo.position.set(cam.position.x * .8 + cx * .2, 0, cam.position.z * .8 + cz * .2);
      const k = 60 / 1024 * 8; const sx = Math.round(x / k) * k, sz = Math.round(z / k) * k; sol.target.position.set(sx, y, sz); sol.position.set(sx + SOL.x * 65, y + SOL.y * 65, sz + SOL.z * 65);
      for (const l of lejos) l.m.visible = (l.c.x - cam.position.x) ** 2 + (l.c.z - cam.position.z) ** 2 < l.r * l.r;
    },
  };
}
