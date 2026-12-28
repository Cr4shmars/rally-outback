// Pruebas del mapa 2 (Los Barrancos). Se corre junto con las del mapa 1 en npm test.
import { usarMapa, PUNTOS, CURVAS, LARGO, MAPA } from '../src/pista.js'; import { montar, obstaculos } from '../src/escenario.js';
import { Carro } from '../src/fisica.js'; import { pilotar } from './piloto.js'; import { huella } from './huella.mjs';
let mal = 0; const ok = (n, b, x) => { console.log(b ? '✓' : '✗', n, x ?? ''); if (!b) mal++; };
const antes = huella(); ok('mapa 1 sin cambios', antes === '387654f653039797 54054', antes);
usarMapa(2); montar(); console.log('largo', LARGO, CURVAS.map(c => c.dir[0] + c.tipo).join(' '));
let cerca = 1e9; for (let i = 0; i < PUNTOS.length; i += 3) for (let j = i + 60; j < PUNTOS.length; j += 3) cerca = Math.min(cerca, Math.hypot(PUNTOS[i].x - PUNTOS[j].x, PUNTOS[i].z - PUNTOS[j].z)); ok('el camino no se encima', cerca > 25, cerca.toFixed(1));
ok('hay curvas de los 6 tipos', new Set(CURVAS.map(c => c.tipo)).size === 6);
for (const n of [1, .85, .7, .5]) {
  const c = new Carro(obstaculos); let i = 0, caidas = 0, golpes = 0, fuerte = 0, aire = 0, vm = 0; const donde = [];
  while (c.final === null && i++ < 60 * 300) { c.paso(pilotar(c, n)); if (c.golpe > 1.2) { golpes++; fuerte = Math.max(fuerte, c.golpe); donde.push(Math.round(c.q.s)); } aire = Math.max(aire, c.tAire); vm = Math.max(vm, c.f); if (c.perdido) { caidas++; donde.push('B' + Math.round(c.q.s)); c.alCheckpoint(); } if (c.evento?.tipo === 'salto') { donde.push('!' + c.q.s); break; } }
  console.log(' piloto', n, c.final, 'caídas', caidas, 'golpes', golpes, fuerte.toFixed(1), 'aire', aire.toFixed(2), 'vmax', (vm * 3.6).toFixed(0), donde.slice(0, 14).join(' '));
  if (n === .7) ok('se puede terminar con manejo normal', c.final > MAPA.tiempoMin && c.final < 130000 && caidas === 0, c.final); if (n === 1) ok('el mínimo aceptado queda por debajo del casi perfecto', c.final === null || c.final > MAPA.tiempoMin + 5000);
}
const tirar = (s, giro) => { const c = new Carro(obstaculos); c.colocar(s); let i = 0, g = 0; while (i++ < 600 && !c.perdido) { c.paso({ giro, gas: 1, freno: 0 }); g = Math.max(g, c.golpe); } return { c, g, i }; };
{ const r = tirar(1090, 1); ok('salirse en el filo cae al barranco', r.c.barranco, `en ${(r.i / 60).toFixed(1)} s`); r.c.alCheckpoint(); ok('y regresa al camino', Math.abs(r.c.q.d) < 1 && !r.c.barranco); }
{ let malos = 0, n = 0; for (let s = 640; s < 1680; s += 20) for (const g of [1, -1]) { const c = new Carro(obstaculos); c.colocar(s); c.vx = Math.sin(c.h) * 25; c.vz = Math.cos(c.h) * 25; let cayo = false; for (let i = 0; i < 400 && !c.perdido; i++) { c.paso({ giro: i < 60 ? g * .5 : -g, gas: 1, freno: 0 }); cayo ||= c.cae > 0; if (cayo && c.y > PUNTOS[c.q.i].y - .5 && Math.abs(c.q.d) < 4) malos++; } n += cayo; if (cayo && !c.barranco) malos++; } ok('nadie trepa de regreso desde el barranco', malos === 0 && n > 10, `${n} caídas, ${malos} mal`); }
{ const c = new Carro(obstaculos); c.colocar(120); let g = 0, mx = 0; for (let i = 0; i < 1500; i++) { c.paso({ giro: i % 90 < 45 ? .8 : -.8, gas: 1, freno: 0 }); g = Math.max(g, c.golpe); if (c.q.s < 235) mx = Math.max(mx, Math.abs(c.q.d)); if (c.perdido) break; } ok('la pared detiene sin atravesarse ni atorar', g > 1 && mx < 4.6 && c.q.s > 180, `golpe ${g.toFixed(1)}, máx ${mx.toFixed(2)} m, s=${c.q.s.toFixed(0)}`); }
console.log(mal ? `${mal} fallas` : 'Todo bien'); process.exit(mal ? 1 : 0);
