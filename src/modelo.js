// Sedán de rally original de los 2000: azul, toma de aire, alerón grande y faldones. Sin marcas.
import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { caja, cil, viga, loft, unir, pintar, mover, lienzo } from './geom.js';
const AZUL = '#0f5cf0', OSC = '#0a3aa8', NEGRO = '#15161a', VID = '#10161d', ORO = '#e2a92e', GRIS = '#8e949c';
const EJES = [1.33, -1.3], ARCO = .405;

// Curva suave que pasa por los puntos [z, valor]
function curva(pts) { return z => { let i = 0; while (i < pts.length - 2 && z > pts[i + 1][0]) i++; const [a, b] = [pts[i], pts[i + 1]], t = Math.max(0, Math.min(1, (z - a[0]) / (b[0] - a[0]))), m = k => k <= 0 || k >= pts.length - 1 ? 0 : (pts[k + 1][1] - pts[k - 1][1]) / (pts[k + 1][0] - pts[k - 1][0]), h = b[0] - a[0], t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * a[1] + (t3 - 2 * t2 + t) * h * m(i) + (3 * t2 - 2 * t3) * b[1] + (t3 - t2) * h * m(i + 1); }; }
const alto = curva([[-2.2, .9], [-2.08, .985], [-1.5, 1], [-.6, .965], [.5, .94], [.95, .915], [1.5, .845], [1.95, .755], [2.1, .69], [2.2, .6]]);
const ancho = curva([[-2.2, .78], [-2.05, .84], [-1.3, .872], [0, .868], [1.3, .868], [1.85, .835], [2.08, .77], [2.2, .68]]);
const suave = (g, a = .62) => toCreasedNormals(g, a);

function carroceria() {
  const zs = [-2.2, -2.13, -2.05, -1.9, -1.8, -.8, -.55, -.2, .2, .6, .83, 1.82, 1.92, 2.02, 2.1, 2.16, 2.2]; for (const e of EJES) for (let k = 0; k <= 12; k++) zs.push(e - ARCO * Math.cos(k / 12 * Math.PI)); zs.sort((a, b) => a - b);
  const secs = zs.map(z => {
    const w = ancho(z), t = alto(z); let b = Math.abs(z) > 2.1 ? .3 : .225, ab = 0;
    for (const e of EJES) { const d = Math.abs(z - e); if (d < ARCO) b = Math.max(b, .335 + Math.sqrt(ARCO * ARCO - d * d)); ab = Math.max(ab, 1 - Math.max(0, d - ARCO * .75) / .26); } // salpicaderas anchas
    ab = Math.min(1, Math.max(0, ab)) ** 2 * (3 - 2 * Math.min(1, Math.max(0, ab))); const y = k => b + (t - .055 - b) * k, f = .075 * ab;
    const d = [[w - .02 + f, b], [w + f, b + .012], [w + .012 + f * .95, y(.35)], [w + .012 + f * .7, y(.56)], [w + .01 + f * .6, y(.64)], [w - .004 + f * .3, y(.86)], [w - .03 + f * .1, y(1)], [w * .9, t - .012], [w * .62, t + .008], [w * .3, t + .018]];
    return { z, p: [...d.map(([x, y]) => [-x, y]).slice(0, 1), ...d, [0, t + .02], ...d.slice(1).reverse().map(([x, y]) => [-x, y])] };
  });
  // Franja dorada y faldón oscuro pintados sobre la misma lámina
  const n = secs[0].p.length; return suave(loft(secs, (si, i) => { const k = i <= 10 ? i : n - i; if (i === 0) return NEGRO; const z = zs[si]; return (k === 4 && z >= EJES[1] - .02 && z < EJES[0] - .02) ? ORO : k <= 1 && Math.abs(z) > 2 ? NEGRO : AZUL; }));
}

export function crearCarro(reflejos) {
  const raiz = new THREE.Group(), chasis = new THREE.Group(); raiz.add(chasis);
  const l = [carroceria()], neg = [], vid = [];
  // Cabina: cristal curvo de una pieza, techo abombado y postes
  const techoY = curva([[-1.52, .99], [-1.1, 1.215], [-.72, 1.385], [-.3, 1.42], [.16, 1.39], [.52, 1.195], [.92, .925]]), B = .765, T = .575, lado = (z, y) => { const b = alto(z) - .02; return B + (T - B) * Math.max(0, y - b) / (1.41 - b); };
  vid.push(suave(loft([-1.52, -1.3, -1.1, -.9, -.72, -.5, -.3, 0, .16, .34, .52, .72, .92].map(z => { const b = alto(z) - .03, y = Math.max(b + .01, techoY(z)), x = lado(z, y); return { z, p: [[-B, b], [B, b], [x, y - .012], [x * .8, y + .008], [0, y + .018], [-x * .8, y + .008], [-x, y - .012]] }; }), VID), .5));
  l.push(suave(loft([-.8, -.74, -.5, -.3, 0, .16, .22].map((z, i) => { const y = techoY(z), x = lado(z, y) + .012, e = i === 0 || i === 6 ? .004 : .022; return { z, p: [[-x, y - .035], [x, y - .035], [x + .006, y - .01], [x * .9, y + e], [x * .45, y + e + .014], [0, y + e + .018], [-x * .45, y + e + .014], [-x * .9, y + e], [-x - .006, y - .01]] }; }), AZUL), .7));
  l.push(suave(loft([{ z: -.3, p: [[-.2, 1.43], [.2, 1.43], [.17, 1.45], [-.17, 1.45]] }, { z: -.1, p: [[-.2, 1.42], [.2, 1.42], [.17, 1.5], [-.17, 1.5]] }, { z: .06, p: [[-.19, 1.41], [.19, 1.41], [.17, 1.5], [-.17, 1.5]] }], AZUL), .4)); neg.push(caja(.29, .045, .012, 0, 1.468, .062, '#08090b'));
  for (const x of [-1, 1]) {
    const en = (z, y, m = .008) => [x * (lado(z, y) + m), y, z], poste = (a, b, w, h, c = AZUL) => l.push(viga(a, b, w, h, c));
    poste(en(.92, .925), en(.54, 1.19), .055, .05); poste(en(.55, 1.185), en(.16, 1.395), .055, .05); neg.push(viga(en(-.3, .95, .004), en(-.27, 1.4, .004), .03, .075, NEGRO), viga(en(-1.02, .975, .003), en(-1, 1.24, .003), .03, .03, NEGRO));
    poste(en(-1.5, 1, .002), en(-1.08, 1.235, .002), .075, .09); poste(en(-1.12, 1.215, .002), en(-.72, 1.395, .002), .075, .09); l.push(viga(en(-1.38, 1.01, -.002), en(-1.08, 1.15, -.002), .04, .16, AZUL));
    neg.push(viga(en(.84, .945, .012), en(-1.38, .985, .012), .016, .022, NEGRO)); // moldura bajo las ventanas
    // Puertas, manijas, espejos, faldones y loderas
    for (const z of [.72, -.3]) neg.push(caja(.008, .56, .012, x * .881, .6, z, '#071b4d')); neg.push(caja(.008, .24, .012, x * .876, .83, -1.0, '#071b4d', .5));
    for (const z of [-.16, -.86]) neg.push(caja(.02, .028, .15, x * .872, .835, z, NEGRO)); neg.push(viga([x * .8, .97, .66], [x * .9, 1.02, .64], .03, .04, NEGRO));
    l.push(suave(loft([{ z: .57, p: [[-.08, -.05], [.08, -.05], [.085, .05], [-.075, .05]] }, { z: .64, p: [[-.09, -.055], [.09, -.055], [.095, .06], [-.085, .06]] }, { z: .73, p: [[-.045, -.03], [.045, -.03], [.045, .03], [-.045, .03]] }], AZUL).translate(x * .97, 1.035, 0), .9));
    l.push(suave(loft([{ z: -.85, p: [[-.05, .16], [.06, .16], [.05, .29], [-.05, .31]] }, { z: .87, p: [[-.05, .16], [.06, .16], [.05, .29], [-.05, .31]] }], OSC).translate(x * .875, 0, 0), .5)); neg.push(caja(.13, .02, 1.74, x * .885, .16, .01, NEGRO));
    for (const z of EJES) neg.push(caja(.23, .22, .018, x * .82, .235, z - .47, '#d5301f', .1));
    // Faros con marco, tomas del parachoques, faros de niebla, calaveras
    neg.push(caja(.36, .03, .19, x * .49, .664, 2.112, NEGRO, .66, 0, x * -.1), caja(.27, .19, .06, x * .53, .43, 2.18, NEGRO), cil(.115, .115, .04, 16, x * .52, .43, 2.205, GRIS, Math.PI / 2, 0, 0));
    neg.push(caja(.42, .2, .03, x * .545, .775, -2.2, NEGRO), caja(.1, .13, .035, x * .69, .775, -2.203, '#ffb02e'), caja(.07, .13, .035, x * .385, .775, -2.203, '#f2ece2'));
    // Alerón con soportes y placas laterales
    l.push(suave(loft([{ z: -2.1, p: [[-.02, .97], [.02, .97], [.02, 1.37], [-.02, 1.37]] }, { z: -1.8, p: [[-.02, .97], [.02, .97], [.02, 1.33], [-.02, 1.33]] }], AZUL).translate(x * .52, 0, 0), .3), caja(.03, .22, .42, x * .8, 1.36, -2.03, AZUL));
  }
  l.push(suave(loft([[-2.24, 1.42, .012], [-2.14, 1.395, .03], [-2, 1.372, .04], [-1.88, 1.365, .032], [-1.83, 1.365, .01]].map(([z, y, g]) => ({ z, p: [[-.79, y - g / 2], [.79, y - g / 2], [.79, y + g / 2], [-.79, y + g / 2]] })), AZUL), .7), caja(1.1, .02, .14, 0, 1.19, -1.98, OSC, .1));
  // Cofre: toma de aire y rejillas
  l.push(suave(loft([[.8, .92, .935, .25], [.95, .9, .985, .28], [1.15, .88, 1.005, .3], [1.32, .85, .995, .31]].map(([z, a, b, w]) => ({ z, p: [[-w, a], [w, a], [w * .97, b - .025], [w * .85, b], [-w * .85, b], [-w * .97, b - .025]] })), AZUL), .7)); neg.push(caja(.5, .085, .02, 0, .945, 1.322, '#08090b'));
  for (const x of [-.55, .55]) for (let k = 0; k < 4; k++) neg.push(caja(.2, .01, .035, x, alto(1.0 + k * .065) + .016, 1.0 + k * .065, NEGRO, .25));
  // Frente y cola
  neg.push(caja(.56, .1, .05, 0, .57, 2.19, NEGRO), caja(.52, .012, .06, 0, .57, 2.2, GRIS), caja(.66, .2, .05, 0, .4, 2.19, NEGRO), caja(1.5, .03, .32, 0, .235, 2.12, NEGRO)); for (let k = 0; k < 3; k++) neg.push(caja(.64, .012, .06, 0, .345 + k * .055, 2.2, '#34373d'));
  l.push(suave(loft([[2.02, .8, .3, .52], [2.14, .78, .27, .52], [2.23, .68, .27, .5], [2.27, .56, .3, .48]].map(([z, w, a, b]) => ({ z, p: [[-w, a], [w, a], [w, a + .05], [-w, a + .05]] })), AZUL), .8));
  neg.push(caja(1.35, .15, .1, 0, .33, -2.17, NEGRO), caja(.46, .12, .02, 0, .775, -2.205, '#f3f3ee')); for (let k = -2; k <= 2; k++) neg.push(caja(.015, .13, .16, k * .17 + .1, .29, -2.2, '#2a2c31'));
  l.push(suave(loft([[-2.27, .62, .42, .52], [-2.24, .74, .4, .55], [-2.1, .82, .4, .56]].map(([z, w, a, b]) => ({ z, p: [[-w, a], [w, a], [w, b], [-w, b]] })), AZUL), .8));
  neg.push(cil(.07, .07, .24, 16, -.5, .31, -2.26, GRIS, Math.PI / 2, 0, 0), cil(.055, .055, .245, 12, -.5, .31, -2.262, '#050505', Math.PI / 2, 0, 0), cil(.006, .004, .5, 5, .3, 1.62, -.62, NEGRO, -.5, 0, 0));
  for (const z of EJES) neg.push(caja(1.06, .5, .8, 0, .52, z, '#0a0a0c')); neg.push(caja(1.5, .06, 1.7, 0, .23, 0, '#0a0a0c')); // bajos

  const pintura = new THREE.MeshPhysicalMaterial({ vertexColors: true, metalness: .55, roughness: .32, clearcoat: .6, clearcoatRoughness: .05, envMap: reflejos, envMapIntensity: .45 });
  pintura.onBeforeCompile = s => { // polvo rojo pegado en la parte baja
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCarro;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCarro = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCarro;').replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      vec3 q = vCarro; float on = sin(q.z * 9. + sin(q.y * 23.)) * .05 + sin(q.z * 31. + q.y * 47.) * .02, lodo = (1. - smoothstep(.3, .47, q.y + on * 1.6)) * .88; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.4, .17, .06), lodo); roughnessFactor = mix(roughnessFactor, 1., lodo);`).replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= 1. - lodo;').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat *= 1. - lodo;\n#endif');
  };
  const goma = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7, envMap: reflejos, envMapIntensity: .3 }), cristal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .06, metalness: .35, envMap: reflejos, envMapIntensity: .85 });
  for (const [g, mt] of [[l, pintura], [neg, goma], [vid, cristal]]) { const m = new THREE.Mesh(unir(g), mt); m.castShadow = true; chasis.add(m); }
  // Número en las puertas
  const num = lienzo(128, 128, (c) => { c.fillStyle = '#ffc20e'; c.beginPath(); c.arc(64, 64, 62, 0, 7); c.fill(); c.fillStyle = '#15161a'; c.font = '800 88px "Barlow Condensed", Arial Narrow, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('26', 63, 70); });
  const mn = new THREE.MeshStandardMaterial({ roughness: .5, map: num, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 });
  for (const x of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(.44, .44), mn); p.position.set(x * .887, .56, .22); p.rotation.y = x * Math.PI / 2; chasis.add(p); }
  // Luces emisivas (no dependen del sol) con un resplandor aditivo barato, sin posproceso
  const luzD = new THREE.MeshBasicMaterial({ color: '#fff3cf', toneMapped: false }), luzF = new THREE.MeshBasicMaterial({ color: '#8c0f0c', toneMapped: false });
  const halo = lienzo(64, 64, c => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.18, 'rgba(255,255,255,.55)'); g.addColorStop(.5, 'rgba(255,255,255,.13)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
  const brillo = (color, opacity) => new THREE.SpriteMaterial({ map: halo, color, opacity, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false });
  const hD = brillo('#ffd98a', .6), hF = brillo('#ff2412', 0), halosF = [];
  const lentes = [], calaveras = [];
  for (const x of [-1, 1]) {
    lentes.push(caja(.32, .02, .15, x * .49, .674, 2.118, '#fff', .66, 0, x * -.1), cil(.09, .09, .02, 16, x * .52, .43, 2.222, '#fff', Math.PI / 2, 0, 0)); calaveras.push(caja(.19, .13, .02, x * .53, .775, -2.215, '#fff'));
    const d = new THREE.Sprite(hD); d.position.set(x * .53, .6, 2.36); d.scale.setScalar(1.05); const f = new THREE.Sprite(hF); f.position.set(x * .53, .775, -2.36); f.scale.setScalar(1.3); chasis.add(d, f); halosF.push(f);
  }
  chasis.add(new THREE.Mesh(unir(lentes), luzD), new THREE.Mesh(unir(calaveras), luzF)); let nivelF = 0;
  const freno = (v, dt = 1) => { nivelF += ((v ? 1 : 0) - nivelF) * Math.min(1, dt * 18); luzF.color.setRGB(.26 + .74 * nivelF, .006 + .05 * nivelF, .005 + .025 * nivelF); hF.opacity = .1 + .8 * nivelF; };

  // Llantas: perfil torneado con hombro redondo, rin de rayos y disco
  const perfil = [[.2, -.1], [.235, -.115], [.3, -.115], [.325, -.095], [.335, -.06], [.335, .06], [.325, .095], [.3, .115], [.235, .115], [.2, .1]].map(p => new THREE.Vector2(...p));
  const gr = [pintar(suave(new THREE.LatheGeometry(perfil, 24).rotateZ(Math.PI / 2).toNonIndexed(), .6), '#1d1b1b'), cil(.215, .215, .12, 20, 0, 0, 0, '#17130d', 0, 0, Math.PI / 2)];
  for (const x of [-1, 1]) {
    gr.push(cil(.15, .15, .02, 18, x * .062, 0, 0, '#7d7f83', 0, 0, Math.PI / 2), cil(.05, .055, .03, 10, x * .098, 0, 0, ORO, 0, 0, Math.PI / 2), pintar(mover(new THREE.TorusGeometry(.222, .016, 6, 24), x * .11, 0, 0, 0, Math.PI / 2, 0), ORO));
    for (let i = 0; i < 6; i++) for (const o of [-.1, .1]) { const a = i * Math.PI / 3 + o; gr.push(viga([x * .1, Math.sin(a + o * -2) * .03, Math.cos(a + o * -2) * .03], [x * .108, Math.sin(a) * .222, Math.cos(a) * .222], .018, .024, ORO)); }
  }
  for (let i = 0; i < 24; i++) { const a = (i + .5) * Math.PI / 12; gr.push(caja(.2, .012, .03, 0, Math.sin(a) * .335, Math.cos(a) * .335, '#262323', Math.PI / 2 - a + 0)); } // tacos
  const gRueda = unir(gr), ruedas = [];
  for (const [x, z] of [[.8, EJES[0]], [-.8, EJES[0]], [.8, EJES[1]], [-.8, EJES[1]]]) { const dir = new THREE.Group(), w = new THREE.Mesh(gRueda, goma); w.castShadow = true; dir.position.set(x, .335, z); dir.add(w); raiz.add(dir); ruedas.push({ dir, w, x, z, y: .335 }); }
  return { raiz, chasis, ruedas, freno, pintura };
}
