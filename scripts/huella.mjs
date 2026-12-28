// Huella del mapa 1: si cambia, los tiempos ya guardados dejan de ser comparables.
import { createHash } from 'node:crypto';
import * as P from '../src/pista.js'; import * as E from '../src/escenario.js'; import { Carro } from '../src/fisica.js'; import { pilotar } from './piloto.js';
export function huella() {
  const h = createHash('sha256'); h.update(JSON.stringify([P.PUNTOS, P.CHECKPOINTS, P.NX, P.NZ, [...P.REJILLA], E.obstaculos, E.publico, E.arbustos, E.pasto], (k, v) => typeof v === "number" ? Math.round(v * 1000) : v)); // en milímetros: los últimos decimales cambian entre versiones de Node
  const c = new Carro(E.obstaculos); let n = 0; while (c.final === null && n++ < 9000) c.paso(pilotar(c, .85)); return h.digest('hex').slice(0, 16) + ' ' + c.final;
}
if (process.argv[1].endsWith('huella.mjs')) console.log(huella());
