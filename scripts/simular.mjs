// Pruebas del manejo y de la pista sin navegador: npm test
import { Carro } from '../src/fisica.js'; import { MANEJO as M } from '../src/config.js';
import { PUNTOS, LARGO, META, CHECKPOINTS, INICIO } from '../src/pista.js'; import { pilotar } from './piloto.js'; import { obstaculos } from '../src/escenario.js';
let mal = 0; const ok = (n, b, x) => { console.log(b ? '✓' : '✗', n, x ?? ''); if (!b) mal++; };
let cerca = 1e9, en = ''; for (let i = 0; i < PUNTOS.length; i += 3) for (let j = i + 60; j < PUNTOS.length; j += 3) { const d = Math.hypot(PUNTOS[i].x - PUNTOS[j].x, PUNTOS[i].z - PUNTOS[j].z); if (d < cerca) { cerca = d; en = `${i}/${j}`; } }
ok('largo ~1.4 km', LARGO === 1400, LARGO); ok('la pista no se cruza', cerca > 22, `${cerca.toFixed(1)} m en ${en}`);
{ const c = new Carro(); let t = 0; while (c.f < 100 / 3.6 && t < 999) { c.paso({ giro: 0, gas: 1, freno: 0 }); t++; } ok('0-100 en ~5 s', t / 60 > 4.4 && t / 60 < 5.6, (t / 60).toFixed(2)); }
const correr = (nivel, obs) => { const c = new Carro(obs); let vm = 0, aire = 0, der = 0, fuera = 0; const cps = []; let n = 0;
  while (c.final === null && n++ < 60 * 240) { c.paso(pilotar(c, nivel)); vm = Math.max(vm, c.f); aire = Math.max(aire, c.tAire); der += c.derrape > .1; fuera += c.fuera; if (c.evento) cps.push(c.evento.tipo === 'salto' ? '!' : (c.evento.ms / 1000).toFixed(1)); if (c.evento?.tipo === 'salto') break; }
  return { t: c.final, vmax: (vm * 3.6).toFixed(0), aire: aire.toFixed(2), derrape: (der / 60).toFixed(1), fuera: (fuera / 60).toFixed(1), cps: cps.join(' ') }; };
for (const n of [1, .85, .7, .5]) { const r = correr(n, obstaculos); console.log(' piloto', n, JSON.stringify(r)); if (n === .7) ok('buen manejo ~60 s', r.t > 54000 && r.t < 67000, r.t); if (n === .7) ok('hay salto', +r.aire > .4, r.aire); }
const a = correr(.85).t, b = correr(.85).t; ok('determinista', a === b && a !== null);
{ const c = new Carro([{ x: PUNTOS[80].x + .5, z: PUNTOS[80].z, r: .6 }]); let g = 0; for (let i = 0; i < 900; i++) { c.paso({ giro: 0, gas: 1, freno: 0 }); g = Math.max(g, c.golpe); } ok('choque frena sin atorar', g > 5 && c.q.s > 95, `golpe ${g.toFixed(1)}, llegó a s=${c.q.s.toFixed(0)}`); }
{ const c = new Carro(); for (let i = 0; i < 200; i++) c.paso({ giro: 0, gas: 1, freno: 0 }); const v = c.f; let b = 0; for (let i = 0; i < 40; i++) { c.paso({ giro: 1, gas: 1, freno: 0, mano: true }); b = Math.max(b, Math.abs(Math.atan2(c.r, c.f))); } ok('freno de mano cruza el carro', b > .35 && b < 1.6, `${(b * 57.3).toFixed(0)}° a ${(v * 3.6).toFixed(0)} km/h`); }
{ const c = new Carro(); c.x += 25; for (let i = 0; i < 900; i++) c.paso({ giro: 0, gas: 1, freno: 0 }); }
console.log(mal ? `${mal} fallas` : 'Todo bien'); process.exit(mal ? 1 : 0);
