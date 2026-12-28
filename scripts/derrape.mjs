// Mide el ángulo de derrape sostenido: node scripts/derrape.mjs
import { Carro } from '../src/fisica.js'; import { MANEJO } from '../src/config.js';
Object.assign(MANEJO, JSON.parse(process.argv[2] || '{}')); MANEJO.velMaxFuera = 99; MANEJO.agarreFuera = 1; MANEJO.aceleracionFuera = 1;
for (const v0 of [40, 60, 80, 110, 140]) for (const mano of [0, 1]) {
  const c = new Carro(); c.vx = Math.sin(c.h) * v0 / 3.6; c.vz = Math.cos(c.h) * v0 / 3.6; const l = []; let hv = Math.atan2(c.vx, c.vz);
  for (let i = 0; i < 150; i++) { c.paso({ giro: i < 90 ? 1 : 0, gas: 1, freno: 0, mano: mano && i < 25 }); if (i % 15 === 14) l.push((Math.atan2(c.r, c.f) * 57.3).toFixed(0)); }
  let g = Math.atan2(c.vx, c.vz) - hv; if (g < 0) g += 6.283; console.log(v0, mano ? 'mano' : '    ', 'ángulo/0.25s:', l.join(' '), '| giró', (g * 57.3).toFixed(0) + '°', 'v final', (Math.hypot(c.f, c.r) * 3.6).toFixed(0));
}
