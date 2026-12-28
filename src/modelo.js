// Sedán de rally original de los 2000: azul, toma de aire, alerón grande y faldones. Sin marcas.
import * as THREE from 'three';
import { caja, cil, viga, loft, unir, pintar, mover, lienzo } from './geom.js';
const AZUL = '#0f5cf0', OSC = '#0c2f86', NEGRO = '#15161a', VID = '#1b2a3a', ORO = '#e2a92e', GRIS = '#8e949c';

export function crearCarro(reflejos) {
  const raiz = new THREE.Group(), chasis = new THREE.Group(); raiz.add(chasis);
  const sec = (z, w, b, t) => ({ z, p: [[-w * .9, b], [w * .9, b], [w, b + .16], [w, t - .16], [w * .9, t], [-w * .9, t], [-w, t - .16], [-w, b + .16]] });
  const l = [loft([sec(-2.2, .78, .36, .9), sec(-2.02, .86, .26, 1), sec(-1.3, .88, .22, 1.01), sec(.72, .88, .22, .95), sec(1.45, .87, .22, .86), sec(1.98, .82, .22, .74), sec(2.2, .7, .28, .6)], AZUL)];
  // Cabina: cristales, techo y postes
  const B = .75, T = .575, yb = .95, yt = 1.42;
  l.push(loft([{ z: -1.42, p: [[-B, yb], [B, yb], [B * .99, yb + .02], [-B * .99, yb + .02]] }, { z: -.72, p: [[-B, yb], [B, yb], [T, yt], [-T, yt]] }, { z: .12, p: [[-B, yb], [B, yb], [T, yt], [-T, yt]] }, { z: .86, p: [[-B, yb], [B, yb], [B * .99, yb + .02], [-B * .99, yb + .02]] }], VID));
  l.push(caja(1.2, .05, .96, 0, 1.435, -.3, AZUL), caja(.3, .07, .24, 0, 1.485, -.08, OSC), caja(.24, .04, .02, 0, 1.49, .045, NEGRO));
  for (const x of [-1, 1]) {
    l.push(viga([x * B, .96, .87], [x * T, 1.42, .14], .075, .06, AZUL), viga([x * (B + .01), .95, -.32], [x * (T + .01), 1.42, -.3], .05, .09, AZUL), viga([x * B, .97, -1.42], [x * T, 1.42, -.74], .1, .16, AZUL));
    // Faldones, salpicaderas, loderas, espejos, faros
    l.push(caja(.1, .14, 1.75, x * .885, .25, 0, OSC), caja(.05, .03, 1.7, x * .93, .19, 0, NEGRO));
    for (const z of [1.33, -1.3]) {
      l.push(cil(.41, .41, .03, 14, x * .876, .36, z, '#08090b', 0, 0, Math.PI / 2));
      l.push(pintar(mover(new THREE.TorusGeometry(.425, .05, 4, 9, Math.PI), x * .88, .36, z, 0, Math.PI / 2, 0), AZUL));
      l.push(caja(.24, .2, .025, x * .79, .25, z - .5, '#d5301f', .12));
    }
    l.push(caja(.18, .1, .1, x * .9, 1.03, .62, AZUL), caja(.015, .025, .16, x * .895, .78, -.12, OSC), caja(.015, .025, .16, x * .895, .78, -.98, OSC));
    l.push(caja(.36, .13, .1, x * .56, .655, 2.08, '#fff6d8', -.35, x * .32), caja(.4, .16, .06, x * .555, .655, 2.05, NEGRO, -.35, x * .32));
    l.push(cil(.1, .1, .05, 10, x * .5, .42, 2.18, '#ffe9a8', Math.PI / 2, 0, 0), caja(.36, .15, .06, x * .53, .79, -2.2, '#d81616'), caja(.1, .1, .065, x * .42, .79, -2.205, '#ffb02e'));
    // Alerón
    l.push(caja(.05, .36, .26, x * .6, 1.17, -1.93, AZUL, -.22), caja(.045, .22, .42, x * .8, 1.36, -2.02, AZUL));
  }
  l.push(caja(1.56, .045, .36, 0, 1.36, -2.03, AZUL, .13), caja(1.56, .06, .05, 0, 1.4, -2.2, OSC));
  // Toma de aire en el cofre
  l.push(loft([{ z: .74, p: [[-.27, .93], [.27, .93], [.24, .97], [-.24, .97]] }, { z: 1.3, p: [[-.31, .86], [.31, .86], [.27, 1.03], [-.27, 1.03]] }], AZUL), caja(.48, .09, .03, 0, .955, 1.3, NEGRO));
  l.push(caja(.2, .012, .32, -.55, .905, 1.12, NEGRO, .12), caja(.2, .012, .32, .55, .905, 1.12, NEGRO, .12));
  // Frente y cola
  l.push(caja(.62, .13, .06, 0, .63, 2.13, NEGRO, -.3), caja(.72, .15, .06, 0, .4, 2.19, NEGRO), caja(1.5, .05, .3, 0, .22, 2.1, NEGRO), caja(1.3, .14, .12, 0, .32, -2.16, NEGRO), caja(.5, .13, .02, 0, .66, -2.2, '#f3f3ee'));
  l.push(cil(.065, .065, .22, 8, -.5, .33, -2.24, GRIS, Math.PI / 2, 0, 0), cil(.045, .045, .23, 8, -.5, .33, -2.245, '#050505', Math.PI / 2, 0, 0));
  const pintura = new THREE.MeshPhysicalMaterial({ vertexColors: true, flatShading: true, metalness: .6, roughness: .34, clearcoat: .55, clearcoatRoughness: .06, envMap: reflejos, envMapIntensity: .42 });
  const goma = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .8, envMap: reflejos, envMapIntensity: .25 });
  const m = new THREE.Mesh(unir(l), pintura); m.castShadow = true; chasis.add(m);
  // Número en las puertas
  const num = lienzo(128, 128, (c) => { c.fillStyle = '#ffc20e'; c.beginPath(); c.arc(64, 64, 62, 0, 7); c.fill(); c.fillStyle = '#15161a'; c.font = '800 88px "Barlow Condensed", Arial Narrow, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('26', 63, 70); });
  const mn = new THREE.MeshLambertMaterial({ map: num, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 });
  for (const x of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(.46, .46), mn); p.position.set(x * .889, .61, .3); p.rotation.y = x * Math.PI / 2; chasis.add(p); }
  // Luces emisivas (no dependen del sol) con un resplandor aditivo barato, sin posproceso
  const luzD = new THREE.MeshBasicMaterial({ color: '#fff3cf', toneMapped: false }), luzF = new THREE.MeshBasicMaterial({ color: '#8c0f0c', toneMapped: false });
  const halo = lienzo(64, 64, c => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.18, 'rgba(255,255,255,.55)'); g.addColorStop(.5, 'rgba(255,255,255,.13)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
  const brillo = (color, opacity) => new THREE.SpriteMaterial({ map: halo, color, opacity, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false });
  const hD = brillo('#ffd98a', .6), hF = brillo('#ff2412', 0), halosF = [];
  const lentes = [], calaveras = [];
  for (const x of [-1, 1]) {
    lentes.push(caja(.32, .1, .02, x * .575, .665, 2.135, '#fff', -.35, x * .32), cil(.085, .085, .02, 10, x * .5, .42, 2.21, '#fff', Math.PI / 2, 0, 0)); calaveras.push(caja(.37, .16, .02, x * .53, .79, -2.24, '#fff'));
    const d = new THREE.Sprite(hD); d.position.set(x * .56, .6, 2.36); d.scale.setScalar(1.05); const f = new THREE.Sprite(hF); f.position.set(x * .53, .79, -2.36); f.scale.setScalar(1.3); chasis.add(d, f); halosF.push(f);
  }
  chasis.add(new THREE.Mesh(unir(lentes), luzD), new THREE.Mesh(unir(calaveras), luzF)); let nivelF = 0;
  const freno = (v, dt = 1) => { nivelF += ((v ? 1 : 0) - nivelF) * Math.min(1, dt * 18); luzF.color.setRGB(.26 + .74 * nivelF, .006 + .05 * nivelF, .005 + .025 * nivelF); hF.opacity = .1 + .8 * nivelF; };

  const gr = [cil(.335, .335, .23, 14, 0, 0, 0, '#1c1a1a', 0, 0, Math.PI / 2)];
  for (const x of [-1, 1]) { gr.push(cil(.235, .235, .02, 14, x * .112, 0, 0, '#3a2c12', 0, 0, Math.PI / 2), cil(.06, .06, .03, 6, x * .122, 0, 0, ORO, 0, 0, Math.PI / 2)); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; gr.push(caja(.025, .055, .21, x * .122, Math.sin(a) * .125, Math.cos(a) * .125, ORO, -a)); } gr.push(pintar(mover(new THREE.TorusGeometry(.232, .018, 4, 14), x * .115, 0, 0, 0, Math.PI / 2, 0), ORO)); }
  const gRueda = unir(gr), ruedas = [];
  for (const [x, z] of [[.8, 1.33], [-.8, 1.33], [.8, -1.3], [-.8, -1.3]]) { const dir = new THREE.Group(), w = new THREE.Mesh(gRueda, goma); w.castShadow = true; dir.position.set(x, .335, z); dir.add(w); raiz.add(dir); ruedas.push({ dir, w, x, z, y: .335 }); }
  return { raiz, chasis, ruedas, freno };
}
