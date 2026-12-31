// Árboles, matas y rocas: modelos con textura y su versión lejana (una foto del propio modelo sobre un plano).
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { TEX } from './texturas.js';

let sem = 7; const az = () => { sem = (sem * 1664525 + 1013904223) >>> 0; return sem / 4294967296; }, entre = (a, b) => a + az() * (b - a);
const V = (x, y, z) => new THREE.Vector3(x, y, z), ARR = V(0, 1, 0);
function malla(p, n, u, c) { const g = new THREE.BufferGeometry(); for (const [k, a, t] of [['position', p, 3], ['normal', n, 3], ['uv', u, 2], ['color', c, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, t)); return g; }

// Tronco o rama: tubo por una curva, con radio que se afina
function tubo(puntos, r0, r1, lados, tramos, tono = 1, ancho = 1.1) {
  const cu = new THREE.CatmullRomCurve3(puntos), P = [], N = [], U = [], C = [], L = cu.getLength(), an = [];
  const F = cu.computeFrenetFrames(tramos, false);
  for (let i = 0; i <= tramos; i++) {
    const t = i / tramos, c = cu.getPointAt(t), r = r0 + (r1 - r0) * t ** .8; an.push([]);
    for (let k = 0; k <= lados; k++) { const a = k / lados * 6.2832, n = F.normals[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(F.binormals[i], Math.sin(a)); an[i].push([c.clone().addScaledVector(n, r), n, [k / lados * Math.max(1, Math.round(r0 * 6.28 / ancho * 2) / 2), t * L / ancho / 1.6]]); }
  }
  for (let i = 0; i < tramos; i++) for (let k = 0; k < lados; k++) for (const [a, b] of [[i, k], [i, k + 1], [i + 1, k], [i, k + 1], [i + 1, k + 1], [i + 1, k]]) { const [p, n, u] = an[a][b]; P.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z); U.push(...u); C.push(tono, tono, tono); }
  return malla(P, N, U, C);
}
// Follaje: tarjetas con la foto de una rama. La normal sale del centro de la copa, así la luz la envuelve como a un volumen
function follaje(centros, n, tam, copa, tinte = [1, 1, 1]) {
  const P = [], N = [], U = [], C = [], base = copa.y - copa.r;
  for (const [c, r] of centros) for (let i = 0; i < n; i++) {
    const a = az() * 6.2832, e = Math.asin(entre(-.5, 1)), d = V(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)), m = c.clone().addScaledVector(d, r * entre(.25, .8)), t = tam * entre(.8, 1.2);
    const der = V(Math.cos(a + 1.57 + entre(-.7, .7)), entre(-.15, .15), Math.sin(a + 1.57 + entre(-.7, .7))).normalize(), arr = d.clone().multiplyScalar(entre(.2, 1)).add(V(0, entre(.35, 1), 0)).addScaledVector(der, entre(-.4, .4)).normalize();
    const q = [[-.5, -.45], [.5, -.45], [-.5, .55], [.5, .55]].map(([x, y]) => m.clone().addScaledVector(der, x * t).addScaledVector(arr, y * t));
    for (const k of [0, 1, 2, 1, 3, 2]) { const v = q[k], nn = v.clone().sub(V(copa.x, copa.y - copa.r * .4, copa.z)).normalize().add(V(0, .25, 0)).normalize(), l = .5 + .5 * Math.min(1, Math.max(0, (v.y - base) / (copa.r * 1.7))) * (.75 + .25 * Math.min(1, v.distanceTo(V(copa.x, copa.y, copa.z)) / copa.r)); P.push(v.x, v.y, v.z); N.push(nn.x, nn.y, nn.z); U.push(k % 2, k > 1 ? 1 : 0); C.push(l * tinte[0], l * tinte[1], l * tinte[2]); }
  }
  return malla(P, N, U, C);
}
// Árbol a partir de sus ramas: cada una termina en una nube de follaje
function arbol({ tronco, r, punta, ramas, hojas = 7, tam = 1.9, tinte, lados = 8, tono, tonoRama = tono, sub = 2 }) {
  const maderas = [tubo(tronco, r, punta, lados, 7, tono)], centros = [], cu = new THREE.CatmullRomCurve3(tronco);
  for (const [t, dx, dy, dz, rr, copa] of ramas) {
    const o = cu.getPointAt(t), f = o.clone().add(V(dx, dy, dz)), me = o.clone().lerp(f, .5).add(V(-dx * .12 + entre(-.15, .15), dy * -.08 + .1, -dz * .12 + entre(-.15, .15)));
    maderas.push(tubo([o, me, f], rr, rr * .4, 5, 4, tonoRama)); if (copa) centros.push([f, copa]);
    for (let i = 0; i < sub; i++) { const g = me.clone().lerp(f, entre(.3, .9)), h = g.clone().add(V(entre(-.9, .9), entre(.25, 1), entre(-.9, .9))); maderas.push(tubo([g, g.clone().lerp(h, .5).add(V(0, .08, 0)), h], rr * .4, rr * .16, 4, 2, tonoRama)); if (copa) centros.push([h, copa * .75]); }
  }
  let g = null; if (hojas) { const b = new THREE.Box3().setFromPoints(centros.map(c => c[0])), m = b.getCenter(V(0, 0, 0)), s = b.getSize(V(0, 0, 0)); g = follaje(centros, hojas, tam, { x: m.x, y: m.y, z: m.z, r: Math.max(s.x, s.y, s.z) / 2 + .8 }, tinte); }
  return { madera: mergeGeometries(maderas), hojas: g };
}

// Especies. Las alturas y troncos respetan los obstáculos de la física (radio ~.36)
const ESPECIES = {
  // Ghost gum del Centro Rojo: tronco blanco sinuoso y copa abierta
  fantasma1: () => arbol({ tronco: [V(0, -.4, 0), V(.12, 1.2, .05), V(.3, 2.5, .1), V(.05, 3.9, .2), V(-.25, 5.2, .2)], r: .27, punta: .09, tono: 1, ramas: [[.52, 1.7, 1.6, -.4, .13, 1], [.66, -1.6, 1.3, .5, .11, .95], [.8, .8, 1.3, 1.1, .08, .85], [.97, -.4, .9, -.7, .06, .9]], hojas: 7, tam: 1.50, tinte: [1.53, 1.64, 1.2] }),
  fantasma2: () => arbol({ tronco: [V(0, -.4, 0), V(-.1, 1, .1), V(-.45, 2.3, 0), V(-.35, 3.7, -.25), V(.2, 5.1, -.2), V(.35, 6.2, 0)], r: .25, punta: .07, tono: .98, ramas: [[.42, 1.5, 1.9, .7, .13, .95], [.6, -1.5, 1.2, -.7, .1, .9], [.78, 1.1, 1, -1, .08, .85], [.95, -.7, .7, .6, .05, .85]], hojas: 7, tam: 1.42, tinte: [1.62, 1.67, 1.17] }),
  // Roble del desierto: oscuro y colgante
  roble: () => arbol({ tronco: [V(0, -.4, 0), V(.05, 1.6, 0), V(-.05, 3.4, .1), V(.05, 5.8, 0)], r: .24, punta: .06, tono: .62, ramas: [[.5, 1, .9, .4, .08, .8], [.6, -1, .8, .5, .08, .8], [.72, .3, .8, -1, .07, .75], [.85, -.5, .7, -.3, .05, .7], [.98, .2, .4, .3, .04, .7]], hojas: 7, tam: 1.5, tinte: [1.11, 1.21, 0.86] }),
  seco: () => arbol({ tronco: [V(0, -.4, 0), V(.1, 1.2, 0), V(-.1, 2.6, .1), V(.1, 4, 0)], r: .23, punta: .06, tono: .55, ramas: [[.45, 1.3, 1.5, .4, .1, 0], [.6, -1.2, 1.4, -.4, .09, 0], [.8, .5, 1.1, -.8, .06, 0], [.95, -.4, .9, .5, .05, 0]], hojas: 0, sub: 3 }),
  // Boab de las gargantas: botella gorda y copa rala
  boab: () => { const t = arbol({ tronco: [V(0, 3.1, 0), V(0, 3.6, 0), V(.05, 4.2, 0)], r: .5, punta: .2, tono: .74, ramas: [[.1, 1.9, 1.3, .5, .2, .8], [.2, -1.8, 1.4, .3, .2, .8], [.3, .4, 1.5, -1.7, .18, .8], [.5, -.4, 1.5, 1.6, .17, .8], [.9, .3, 1.5, 0, .14, .8]], hojas: 4, tam: 1.3, tinte: [1.65, 1.83, 1.04] }); const c = new THREE.LatheGeometry([[1.25, -.5], [1.2, .2], [1.15, .9], [1.12, 1.6], [1, 2.3], [.75, 2.9], [.5, 3.3], [.3, 3.6]].map(p => new THREE.Vector2(...p)), 12).toNonIndexed(), n = c.attributes.position.count; c.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(n * 3).fill(.72), 3)); t.madera = mergeGeometries([t.madera, c]); return t; },
  // Jarrah y marri de Perth: altos, tronco recto y corteza fibrosa
  jarrah1: () => arbol({ tronco: [V(0, -.5, 0), V(.06, 2.4, .04), V(-.05, 5, .1), V(.12, 7.6, 0)], r: .33, punta: .09, tono: .95, ramas: [[.55, 1.6, 1.5, .5, .12, 1.1], [.65, -1.6, 1.4, -.3, .11, 1.1], [.76, .4, 1.4, -1.5, .1, 1], [.86, -.5, 1.2, 1.2, .08, 1], [.98, .3, .9, .1, .06, 1.1]], hojas: 7, tam: 1.89, tinte: [1.29, 1.43, 0.86] }),
  jarrah2: () => arbol({ tronco: [V(0, -.5, 0), V(-.12, 2, 0), V(.1, 4.4, -.1), V(-.1, 6.4, .1), V(.1, 8.6, 0)], r: .29, punta: .07, tono: .82, ramas: [[.5, -1.4, 1.2, .6, .1, 1], [.62, 1.5, 1.3, .2, .1, 1], [.74, -.3, 1.2, -1.4, .09, 1], [.86, .8, 1, 1, .07, .95], [.98, -.2, .8, -.2, .05, 1]], hojas: 7, tam: 1.76, tinte: [1.41, 1.5, 0.88] }),
  // Se inclina hacia +Z: cruza su copa sobre el camino
  inclinado: () => arbol({ tronco: [V(0, -.5, 0), V(0, 2.4, .1), V(.05, 5, .6), V(0, 7.2, 1.5)], r: .31, punta: .1, tono: .88, ramas: [[.6, 1.4, 1.5, 1, .12, 1.1], [.7, -1.5, 1.5, 1.2, .11, 1.1], [.85, .3, 1.2, 2, .1, 1.15], [.97, -.3, 1, .7, .07, 1.1], [.5, .9, 1.5, -1, .08, .9]], hojas: 7, tam: 1.94, tinte: [1.35, 1.47, 0.86] }),
  secoBosque: () => arbol({ tronco: [V(0, -.5, 0), V(.08, 2, 0), V(-.05, 4.4, .1), V(.1, 6.4, 0)], r: .27, punta: .05, tono: .6, ramas: [[.5, 1.2, 1.3, .4, .09, 0], [.65, -1.1, 1.3, -.4, .08, 0], [.82, .5, 1, -.7, .05, 0]], hojas: 0, sub: 3 }),
};

// Viento suave: mueve la parte alta de las plantas en el mismo material
export const uViento = { value: 0 };
const mecer = (s, fuerza) => { s.uniforms.uV = uViento; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uV;').replace('#include <project_vertex>', `
  #ifdef USE_INSTANCING
    { vec2 f = instanceMatrix[3].xz; float w = sin(uV * 1.7 + f.x * .11 + f.y * .07) + .5 * sin(uV * 4.1 + f.x * .7 + transformed.y * 2. + transformed.x * 3.); transformed.xz += w * ${fuerza.toFixed(3)} * max(0., transformed.y); }
  #endif
  #include <project_vertex>`); };
// Hojas a contraluz: el sol las atraviesa y se encienden
const CONTRALUZ = `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS > 0
  reflectedLight.directDiffuse += directionalLights[0].color * diffuseColor.rgb * vec3(1.05, 1.1, .6) * (.045 + .17 * pow(max(0., dot(normalize(vViewPosition), -directionalLights[0].direction)), 2.));
#endif`;
const materiales = {};
export function matMadera(tex) { return materiales[tex] ??= new THREE.MeshLambertMaterial({ map: TEX[tex], vertexColors: true }); }
export function matRecorte(tex, viento = .012, corte = .42) { // follaje y matas: sin cara oscura y con algo de luz a contraluz
  if (materiales[tex]) return materiales[tex];
  const m = materiales[tex] = new THREE.MeshLambertMaterial({ map: TEX[tex + '_c'], alphaMap: TEX[tex + '_a'], alphaTest: corte, side: THREE.DoubleSide, vertexColors: true, shadowSide: THREE.DoubleSide });
  m.onBeforeCompile = s => { mecer(s, viento); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);').replace('#include <alphatest_fragment>', 'diffuseColor.a *= 1. + max(0., log2(max(fwidth(vMapUv.x), fwidth(vMapUv.y)) * 512.)) * .13;\n#include <alphatest_fragment>').replace('#include <lights_fragment_end>', CONTRALUZ); };
  m.customProgramCacheKey = () => 'recorte' + viento; return m;
}
// Mata: planos cruzados con foto. La base se oscurece para que se asiente en el suelo
export function mata(planos, ancho, alto, tinte = [1, 1, 1], inclina = .12) {
  const P = [], N = [], U = [], C = [];
  for (let i = 0; i < planos; i++) { const a = i / planos * Math.PI + .3, x = Math.cos(a), z = Math.sin(a), l = (i % 2 ? 1 : -1) * inclina; const q = [[-.5, -.04], [.5, -.04], [-.5, 1], [.5, 1]]; for (const k of [0, 1, 2, 1, 3, 2]) { const [u, v] = q[k], o = .5 + .5 * Math.max(0, v); P.push(x * u * ancho - z * l * v, v * alto, z * u * ancho + x * l * v); N.push(x * u * .5, 1, z * u * .5); U.push(u + .5, Math.max(0, v)); C.push(o * tinte[0], o * tinte[1], o * tinte[2]); } }
  return malla(P, N, U, C);
}
// Roca: esfera deformada con caras planas donde golpeó la erosión
export function roca(k, detalle = 3) {
  sem = 100 + k * 31; let g = new THREE.IcosahedronGeometry(1, detalle); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-4); const p = g.attributes.position, v = V(0, 0, 0), cortes = Array.from({ length: 13 }, () => [V(entre(-1, 1), entre(-.5, 1), entre(-1, 1)).normalize(), entre(.55, .84)]);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); for (const [n, d] of cortes) { const e = v.dot(n) - d; if (e > 0) v.addScaledVector(n, -e * .92); } const s = Math.sin(v.x * 5 + k) * Math.sin(v.y * 6 + 2) * Math.sin(v.z * 5 + k * 2) * .05; v.multiplyScalar(1 + s); p.setXYZ(i, v.x, v.y * .78 + .22, v.z); }
  g.computeVertexNormals(); const c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) c.fill(.62 + .38 * Math.min(1, Math.max(0, p.getY(i) + .2)), i * 3, i * 3 + 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}
export function matRoca(tex, tinte) { // textura proyectada desde tres lados, sin costuras
  return materiales['roca' + tex + tinte] ??= (() => { const m = new THREE.MeshLambertMaterial({ vertexColors: true, color: tinte }); m.onBeforeCompile = s => { s.uniforms.tR = { value: TEX[tex] };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO; varying vec3 vN2;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = position; vN2 = normal;\n#ifdef USE_INSTANCING\nvO *= length(instanceMatrix[0].xyz);\n#endif');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO; varying vec3 vN2; uniform sampler2D tR;').replace('#include <color_fragment>', '#include <color_fragment>\n{ vec3 w = abs(vN2); w *= w * w; w /= w.x + w.y + w.z; vec3 q = vO * .23; diffuseColor.rgb *= (texture2D(tR, q.zy).rgb * w.x + texture2D(tR, q.xz).rgb * w.y + texture2D(tR, q.xy).rgb * w.z) * 1.5; }'); }; return m; })();
}

// Retrato de un árbol: se dibuja de lado, sin luz, en una textura; la luz se aplica después según la forma redonda de la copa
const retratos = {};
function retrato(render, nombre, partes) {
  if (retratos[nombre]) return retratos[nombre];
  const b = new THREE.Box3(); for (const [g] of partes) { g.computeBoundingBox(); b.union(g.boundingBox); } const an = Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z) * 2, al = b.max.y;
  const rt = new THREE.WebGLRenderTarget(256, 512, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, type: THREE.HalfFloatType, samples: 4 }), e = new THREE.Scene();
  for (const [g, m] of partes) e.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: m.map, alphaMap: m.alphaMap, alphaTest: m.alphaTest * .8, vertexColors: true, side: THREE.DoubleSide })));
  const c = new THREE.OrthographicCamera(-an / 2, an / 2, al, 0, -40, 40), antes = render.getRenderTarget(), col = render.getClearColor(new THREE.Color()), al0 = render.getClearAlpha(); c.position.set(0, 0, 10); c.lookAt(0, 0, 0); c.updateMatrixWorld();
  render.setRenderTarget(rt); render.setClearColor(partes[1] ? '#4c5230' : '#6a5a4a', 0); render.clear(); render.render(e, c); render.setRenderTarget(antes); render.setClearColor(col, al0);
  return retratos[nombre] = { t: rt.texture, an, al };
}
function lejano({ t, an, al }) { // plano que mira siempre a la cámara
  const g = new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), m = new THREE.MeshLambertMaterial({ map: t, alphaTest: .32, side: THREE.DoubleSide });
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 cI = instanceMatrix[3].xyz; vec2 aC = normalize(cameraPosition.xz - cI.xz); vec3 dC = vec3(aC.y, 0., -aC.x); vec3 objectNormal = normalize(dC * position.x * 1.7 + vec3(0., (position.y - .45) * 1.5 + .35, 0.) + vec3(aC.x, 0., aC.y) * .55);')
      .replace('#include <defaultnormal_vertex>', 'vec3 transformedNormal = normalMatrix * objectNormal;')
      .replace('#include <project_vertex>', `float eI = length(instanceMatrix[0].xyz); transformed = cI + dC * position.x * ${an.toFixed(3)} * eI + vec3(0., position.y * ${al.toFixed(3)} * length(instanceMatrix[1].xyz), 0.); vec4 mvPosition = viewMatrix * vec4(transformed, 1.); gl_Position = projectionMatrix * mvPosition;`)
      .replace('#include <worldpos_vertex>', 'vec4 worldPosition = vec4(transformed, 1.);');
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);').replace('#include <map_fragment>', 'vec4 tL = texture2D(map, vMapUv); diffuseColor *= vec4(tL.rgb / max(tL.a, .15), tL.a);').replace('#include <lights_fragment_end>', CONTRALUZ);
  };
  m.customProgramCacheKey = () => 'lejano' + an.toFixed(3) + al.toFixed(3); return { g, m };
}
const hechos = {};
export function especie(render, nombre, corteza) { // { cerca: [[geometría, material], ...], lejos: { g, m } }
  if (hechos[nombre]) return hechos[nombre]; sem = [...nombre].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) >>> 0;
  const { madera, hojas } = ESPECIES[nombre](), partes = [[madera, matMadera(corteza)]]; if (hojas) partes.push([hojas, matRecorte('rama')]);
  return hechos[nombre] = { cerca: partes, lejos: lejano(retrato(render, nombre, partes)) };
}

// Figuras con foto (público, canguros) que giran para mirar a la cámara. casillas: cuántas figuras trae la foto
export function cartel(tex, lista, ancho, alto, casillas) {
  const g = new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), n = lista.length, d = new Float32Array(n * 2); lista.forEach((o, i) => { d[i * 2] = o.c; d[i * 2 + 1] = o.salta ?? 0; }); g.setAttribute('dato', new THREE.InstancedBufferAttribute(d, 2));
  const pon = (s, luz) => { s.uniforms.uV = uViento; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 dato; uniform float uV;').replace('#include <uv_vertex>', `#include <uv_vertex>
      { vec2 q = vec2((uv.x * .96 + .02 + dato.x) / ${casillas.toFixed(1)}, uv.y); vMapUv = q; vAlphaMapUv = q; }`).replace('#include <project_vertex>', `{ vec3 c = instanceMatrix[3].xyz; vec2 a = normalize(cameraPosition.xz - c.xz); float br = abs(sin(uV * (5. + dato.y * 3.) + dato.y * 20.)); transformed = c + vec3(a.y, 0., -a.x) * position.x * ${ancho.toFixed(3)} * length(instanceMatrix[0].xyz) + vec3(0., position.y * ${alto.toFixed(3)} * length(instanceMatrix[1].xyz) + br * br * .16 * step(.6, dato.y), 0.); }
      vec4 mvPosition = viewMatrix * vec4(transformed, 1.); gl_Position = projectionMatrix * mvPosition;`);
    if (luz) { s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', 'vec2 aN = normalize(cameraPosition.xz - instanceMatrix[3].xz); vec3 objectNormal = normalize(vec3(aN.x, .8, aN.y) + vec3(aN.y, 0., -aN.x) * position.x * 1.2);').replace('#include <defaultnormal_vertex>', 'vec3 transformedNormal = normalMatrix * objectNormal;').replace('#include <worldpos_vertex>', 'vec4 worldPosition = vec4(transformed, 1.);'); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);'); } };
  const o = { map: TEX[tex + '_c'], alphaMap: TEX[tex + '_a'], alphaTest: .45, side: THREE.DoubleSide }, m = new THREE.MeshLambertMaterial(o), dm = new THREE.MeshDepthMaterial({ ...o, depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = s => pon(s, true); dm.onBeforeCompile = s => pon(s, false); m.customProgramCacheKey = dm.customProgramCacheKey = () => 'cartel' + tex;
  const r = new THREE.InstancedMesh(g, m, n), O = new THREE.Object3D(); r.customDepthMaterial = dm; r.castShadow = true; lista.forEach((q, i) => { O.position.set(q.x, q.y, q.z); O.scale.setScalar(q.e); O.updateMatrix(); r.setMatrixAt(i, O.matrix); }); r.computeBoundingSphere(); r.boundingSphere.radius += 3; return r;
}
