// Texturas fotográficas del juego (hechas con IA; ver CREDITOS.md). Se cargan una vez, antes de construir el primer mapa.
import * as THREE from 'three';
const URL = import.meta.glob('./texturas/*.webp', { query: '?url', import: 'default', eager: true });
export const TEX = {};
// Mata de pasto dibujada hoja por hoja: color y silueta por separado, como los recortes
function pasto() {
  const L = [0, 1].map(() => { const c = document.createElement('canvas'); c.width = c.height = 512; return c.getContext('2d'); }), [a, b] = L; let s = 5; const az = () => (s = (s * 16807) % 2147483647) / 2147483647;
  a.fillStyle = '#a58a4c'; a.fillRect(0, 0, 512, 512); b.fillStyle = '#000'; b.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 120; i++) { const x = 256 + (az() - .5) * 110, q = (az() - .5) * 2, h = 170 + az() * 310, px = x + q * 215 * (.25 + az() * .75), w = 2 + az() * 2.2, col = ['#c9ad68', '#b8974f', '#d8c385', '#97894a', '#8a7a42', '#a9a05c'][i % 6];
    for (const g of L) { g.strokeStyle = g === a ? col : '#fff'; g.lineCap = 'round'; for (let k = 0; k < 6; k++) { const t = k / 6, u = (k + 1) / 6, P = t => [(1 - t) ** 2 * x + 2 * t * (1 - t) * (x + q * 24) + t * t * px, 512 - (2 * t * (1 - t) * h * .75 + t * t * h)]; g.lineWidth = w * (1 - t * .75); g.beginPath(); g.moveTo(...P(t)); g.lineTo(...P(u)); g.stroke(); } } }
  TEX.pasto_c = new THREE.CanvasTexture(a.canvas); TEX.pasto_a = new THREE.CanvasTexture(b.canvas); TEX.pasto_c.colorSpace = THREE.SRGBColorSpace;
}
export async function cargarTexturas(anisotropia = 4) {
  pasto(); const c = new THREE.TextureLoader();
  await Promise.all(Object.entries(URL).map(async ([ruta, url]) => {
    const n = ruta.slice(11, -5), t = await c.loadAsync(url), recorte = /_[ca]$/.test(n);
    if (!n.endsWith('_a')) t.colorSpace = THREE.SRGBColorSpace; if (!recorte) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = recorte ? 2 : anisotropia; TEX[n] = t;
  }));
}
