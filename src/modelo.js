// Carros hechos en Blender (blender/carro.py y carro_rojo.py generan los .glb). Solo cambia el aspecto: la física es la misma. Aquí se cargan sus piezas, se juntan por material y se encienden las luces. Sin marcas.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { lienzo } from './geom.js';
import azul from './carro.glb?url'; import rojo from './carro_rojo.glb?url'; import blanco from './carro_blanco.glb?url';
const EJES = [1.33, -1.3], RADIO = .335, APARTE = { Pintura: 'pintura', Cristal: 'cristal', Faro: 'faro', Freno: 'freno' };

// via: distancia de cada rueda al centro; faro y freno: [x, y, z] de sus resplandores
export const CARROS = {
  azul: { url: azul, via: .78, faro: [.7, .64, 2.16], freno: [.68, .74, -2.2] },
  rojo: { url: rojo, via: .835, faro: [.68, .64, 2.04], freno: [.68, .86, -1.97], cristal: .46 },
  blanco: { url: blanco, via: .775, ejes: [1.32, -1.295], radio: .3265, faro: [.66, .69, 2.06], freno: [.69, .86, -2.02], cristal: .46 },
};

// Junta las mallas de una pieza en pocos grupos; el color de cada material pasa a los vértices
function grupos(nodo, aparte = APARTE) {
  const r = {};
  nodo.traverse(o => {
    if (!o.isMesh) return; const g = o.geometry, n = g.attributes.position.count, c = new Float32Array(n * 3), k = o.material.color; for (let i = 0; i < n; i++) k.toArray(c, i * 3);
    for (const a of Object.keys(g.attributes)) if (a !== 'position' && a !== 'normal') g.deleteAttribute(a); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); (r[aparte[o.material.name] ?? 'resto'] ??= []).push(g);
  });
  for (const k in r) r[k] = mergeGeometries(r[k]); return r;
}

export async function crearCarro(reflejos, nombre) {
  const { url, via: VIA, faro: pD, freno: pF, cristal: opC, ejes = EJES, radio = RADIO } = CARROS[nombre];
  const { scene } = await new GLTFLoader().loadAsync(url), pieza = n => scene.getObjectByName(n);
  const raiz = new THREE.Group(), chasis = new THREE.Group(); raiz.add(chasis);
  const pintura = new THREE.MeshPhysicalMaterial({ vertexColors: true, metalness: .3, roughness: .36, clearcoat: .6, clearcoatRoughness: .05, envMap: reflejos, envMapIntensity: .32 });
  const cristal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .06, metalness: .35, envMap: reflejos, envMapIntensity: .8, ...(opC ? { transparent: true, opacity: opC, depthWrite: false, side: THREE.DoubleSide } : {}) }), resto = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .75, envMap: reflejos, envMapIntensity: .2 });
  // Luces emisivas (no dependen del sol) con un resplandor aditivo barato, sin posproceso
  const faro = new THREE.MeshBasicMaterial({ color: '#fff3cf', toneMapped: false }), luzF = new THREE.MeshBasicMaterial({ toneMapped: false }), mats = { pintura, cristal, resto, faro, freno: luzF };
  for (const [k, g] of Object.entries(grupos(pieza('Carro')))) { const m = new THREE.Mesh(g, mats[k]); m.castShadow = k === 'pintura' || (k === 'cristal' && !opC) || (opC && k === 'resto'); chasis.add(m); }
  const halo = lienzo(64, 64, c => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.18, 'rgba(255,255,255,.55)'); g.addColorStop(.5, 'rgba(255,255,255,.13)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
  const brillo = (color, opacity) => new THREE.SpriteMaterial({ map: halo, color, opacity, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }), hD = brillo('#ffd98a', .55), hF = brillo('#ff2412', 0);
  for (const x of [-1, 1]) { const d = new THREE.Sprite(hD), f = new THREE.Sprite(hF); d.position.set(x * pD[0], pD[1], pD[2]); f.position.set(x * pF[0], pF[1], pF[2]); d.scale.setScalar(1); f.scale.setScalar(1.3); chasis.add(d, f); }
  let nivelF = 0; const freno = (v, dt = 1) => { nivelF += ((v ? 1 : 0) - nivelF) * Math.min(1, dt * 18); luzF.color.setRGB(.36 + .64 * nivelF, .012 + .05 * nivelF, .008 + .025 * nivelF); hF.opacity = .1 + .8 * nivelF; };
  // Ruedas: giran; el cáliper solo acompaña la dirección
  const gR = grupos(pieza('Rueda'), {}).resto, gC = grupos(pieza('Caliper'), {}).resto, ruedas = [];
  for (const [x, z] of [[VIA, ejes[0]], [-VIA, ejes[0]], [VIA, ejes[1]], [-VIA, ejes[1]]]) {
    const dir = new THREE.Group(), w = new THREE.Mesh(gR, resto), c = new THREE.Mesh(gC, resto); w.castShadow = true; w.scale.x = c.scale.x = Math.sign(x); dir.position.set(x, radio, z); dir.add(w, c); raiz.add(dir); ruedas.push({ dir, w, x, z, y: radio });
  }
  return { raiz, chasis, ruedas, freno, pintura, reflejar: t => { for (const m of [pintura, cristal, resto]) m.envMap = t; } };
}
