import '@fontsource/barlow-condensed/latin-600.css'; import '@fontsource/barlow-condensed/latin-800.css'; import '@fontsource/barlow-condensed/latin-800-italic.css';
import './estilos.css';
import * as THREE from 'three';
import { PASO, VISUAL as V, CAMARA as K } from './config.js';
import { Carro } from './fisica.js';
import { MAPA, NUM, INICIO, LARGO, PUNTOS, PIE, usarMapa, altoLado, onda, enPista, alturaSuelo, consultar } from './pista.js'; import { MAPAS } from './mapas.js';
import { obstaculos, publico, montar } from './escenario.js'; import { Copiloto } from './copiloto.js';
import { crearMundo } from './mundo.js'; import { cargarTexturas } from './texturas.js'; import { crearCarro, CARROS } from './modelo.js'; import { Polvo, Piedras, Marcas, Agua } from './efectos.js';
import { tierras } from './tierra.js'; import { Controles, TACTIL } from './controles.js'; import { Sonido } from './audio.js'; import * as T from './tabla.js';

const $ = id => document.getElementById(id), cl = document.documentElement.classList; if (TACTIL) cl.add('es-tactil');
export const fmt = ms => ms == null ? 'sin tiempo' : `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}.${String(ms % 1000).padStart(3, '0')}`;
try { await Promise.race([Promise.all(['800 80px', 'italic 800 80px'].map(f => document.fonts.load(`${f} "Barlow Condensed"`))), new Promise(r => setTimeout(r, 2500))]); } catch {}

let render; try { render = new THREE.WebGLRenderer({ canvas: $('lienzo'), antialias: !TACTIL || devicePixelRatio < 2, powerPreference: 'high-performance' }); } catch { $('carga').firstElementChild.textContent = 'Este navegador no puede mostrar gráficos 3D (WebGL). Prueba con Chrome o Safari actualizados.'; throw new Error('sin WebGL'); }
render.shadowMap.enabled = true; render.shadowMap.type = THREE.PCFShadowMap; // con shadow.radius da bordes suaves
render.toneMapping = THREE.ACESFilmicToneMapping; 
const escena = new THREE.Scene(), cam = new THREE.PerspectiveCamera(K.fovBase, 1, .3, 1500);
let guardado = +localStorage.getItem('rally.mapa'); if (MAPAS[guardado]) { usarMapa(guardado); montar(); }
await cargarTexturas(TACTIL ? 4 : 8).catch(e => { $('carga').firstElementChild.textContent = 'No se pudieron cargar las imágenes del juego. Revisa tu conexión y recarga la página.'; throw e; });
const mundos = {}; let mundo = mundos[NUM] = crearMundo(escena, render); const modelos = {}; let nombreCarro = localStorage.getItem('rally.carro'); if (!Object.hasOwn(CARROS, nombreCarro)) nombreCarro = 'azul';
let modelo = modelos[nombreCarro] = await crearCarro(mundo.reflejos, nombreCarro).catch(e => { $('carga').firstElementChild.textContent = 'No se pudo cargar el carro. Revisa tu conexión y recarga la página.'; throw e; }), polvo = new Polvo(escena, TACTIL ? 190 : 280), agua = new Agua(escena, TACTIL ? 120 : 210), piedras = new Piedras(escena), marcas = new Marcas(escena); escena.add(modelo.raiz); modelo.raiz.rotation.order = 'YXZ';
let carro = new Carro(obstaculos); const sonido = new Sonido(), copiloto = new Copiloto($('nota'), sonido);

let estado = 'menu', pausa = false, cuenta = 0, ultimaCifra = '', acum = 0, reloj = 0, espera = 0, parciales = [], mejores = leerParciales(), avisoT = 0, avisoSalto = false, sacudida = 0;
function leerParciales() { try { return JSON.parse(localStorage.getItem('rally.parciales' + MAPA.sufijo)) ?? []; } catch { return []; } }
const ctl = new Controles($('tactil'), () => volverCheckpoint(), () => ponerPausa(!pausa), () => silenciar());

// ---------- Mapas ----------
function cambiarMapa(n) {
  if (n === NUM || estado !== 'menu') return; usarMapa(n); montar(); localStorage.setItem('rally.mapa', n);
  mundo.grupo.visible = false; const sombra = mundo.sol.castShadow; mundo = mundos[n] ??= crearMundo(escena, render); mundo.grupo.visible = true; mundo.sol.castShadow = sombra; escena.fog = mundo.niebla; aplicarCalidad();
  carro = new Carro(obstaculos); mejores = leerParciales(); centros = centrosPublico(); camReset = true; menu();
}
let cargando = false; const botonesMapa = [...document.querySelectorAll('[data-mapa]')];
for (const b of botonesMapa) { const m = MAPAS[b.dataset.mapa]; b.innerHTML = `${m.nombre}<small>${((m.meta - m.salida) / 1000).toFixed(1)} km. ${m.detalle}</small>`; b.addEventListener('click', () => { const n = +b.dataset.mapa; if (n === NUM || cargando) return; cargando = true; $('carga').classList.remove('fuera'); setTimeout(() => { try { cambiarMapa(n); render.compile(escena, cam); } finally { cargando = false; previo = performance.now(); $('carga').classList.add('fuera'); } }, 60); }); }

// ---------- Carros: solo cambia el aspecto ----------
const botonesCarro = [...document.querySelectorAll('[data-carro]')]; let pedido = nombreCarro;
function marcarCarro() { for (const b of botonesCarro) b.setAttribute('aria-pressed', b.dataset.carro === nombreCarro); }
async function cambiarCarro(n) {
  pedido = n; if (n === nombreCarro) return;
  if (!modelos[n]) { let m; try { m = await crearCarro(mundo.reflejos, n); } catch { if (pedido === n) { pedido = nombreCarro; aviso('No se pudo cargar el carro. Revisa tu conexión.'); } return; } modelos[n] ??= m; }
  if (pedido !== n || n === nombreCarro) return; if (estado !== 'menu') { pedido = nombreCarro; return; } // ya eligió otro o empezó a correr
  escena.remove(modelo.raiz); modelo = modelos[n]; modelo.raiz.rotation.order = 'YXZ'; escena.add(modelo.raiz); nombreCarro = n; localStorage.setItem('rally.carro', n); aplicarCalidad(); marcarCarro();
}
for (const b of botonesCarro) b.addEventListener('click', () => cambiarCarro(b.dataset.carro)); marcarCarro();

// ---------- Estados ----------
const PANELES = ['pNombre', 'pMenu', 'pPausa', 'pFin', 'pTabla'];
function ver(p) { for (const k of PANELES) $(k).hidden = k !== p; }
function menu() {
  estado = 'menu'; pausa = false; ctl.activo = false; ctl.soltar(); cl.remove('corriendo'); $('hud').hidden = $('tactil').hidden = $('bPausa').hidden = true; $('cuenta').textContent = ''; $('aviso').classList.remove('v'); carro.reiniciar(); copiloto.preparar(); for (const b of botonesMapa) b.setAttribute('aria-pressed', +b.dataset.mapa === NUM); polvo.tema(MAPA.tema); $('mNotas').hidden = !MAPA.copiloto; polvo.limpiar(); agua.limpiar(); piedras.limpiar(); marcas.limpiar(); iguala();
  const j = T.jugador; if (!j) { ver('pNombre'); return; } $('mId').textContent = `#${j.id}`; $('mNombre').textContent = j.nombre; $('mMejor').textContent = fmt(j[MAPA.campo]); ver('pMenu');
}
function correr() {
  sonido.iniciar(); copiloto.despertar(); copiloto.preparar(); pantallaCompleta(); ver(null); estado = 'cuenta'; pausa = false; cuenta = 3.6; ultimaCifra = ''; carro.reiniciar(); parciales = []; acum = 0; avisoSalto = false; polvo.limpiar(); agua.limpiar(); piedras.limpiar(); marcas.limpiar(); iguala(); camReset = true;
  ctl.soltar(); ctl.activo = true; cl.add('corriendo'); $('hud').hidden = $('bPausa').hidden = false; $('tactil').hidden = !TACTIL; $('parcial').className = ''; document.activeElement?.blur();
}
function ponerPausa(v) { if (estado !== 'carrera' && estado !== 'cuenta') return; pausa = v; ctl.soltar(); ctl.activo = !v; ver(v ? 'pPausa' : null); if (v) { copiloto.callar(); sonido.suspender(); } else { sonido.reanudar(); previo = performance.now(); } }
function volverCheckpoint() { if (estado !== 'carrera' || pausa) return; carro.alCheckpoint(); polvo.limpiar(); agua.limpiar(); piedras.limpiar(); marcas.ult = [null, null]; iguala(); camReset = true; avisoSalto = false; copiloto.reubicar(carro.q.s); $('aviso').classList.remove('v'); }
function aviso(t, s = 1.6) { $('aviso').textContent = t; $('aviso').classList.add('v'); avisoT = s; }
function pantallaCompleta() { if (!TACTIL || document.fullscreenElement) return; const d = document.documentElement; d.requestFullscreen?.({ navigationUI: 'hide' }).then(() => screen.orientation?.lock?.('landscape')).catch(() => {}); }
let finN = 0;
function terminar(ms) {
  estado = 'fin'; espera = 1.5; copiloto.callar(); $('nota').hidden = true; ctl.activo = false; ctl.soltar(); const r = T.anotar(ms), n = ++finN; if (r.record) { mejores = parciales; localStorage.setItem('rally.parciales' + MAPA.sufijo, JSON.stringify(parciales)); }
  $('fTitulo').textContent = r.record ? (r.antes ? '¡Nuevo récord personal!' : '¡Etapa completada!') : 'Meta'; $('fTiempo').textContent = fmt(ms);
  $('fDetalle').textContent = !r.valido ? 'Este tiempo no cuenta para la tabla' : r.record ? (r.antes ? `Mejoraste ${((r.antes - ms) / 1000).toFixed(3)} s` : 'Tu primer tiempo quedó guardado') : `A ${((ms - r.antes) / 1000).toFixed(3)} s de tu mejor tiempo, ${fmt(r.antes)}`;
  $('fPos').textContent = 'Guardando…'; T.tabla().then(t => { if (n !== finN) return; $('fPos').textContent = t.pos ? `Lugar ${t.pos} en la tabla ${t.modo === 'global' ? 'global' : 'de este dispositivo'}` : ''; if (T.jugador) $('mId').textContent = `#${T.jugador.id}`; });
}
let volverA = 'pMenu', tablaN = 0;
async function abrirTabla(desde) {
  volverA = desde; ver('pTabla'); $('tFilas').replaceChildren(); $('tTitulo').textContent = `Tiempos: ${MAPA.nombre}`; $('tModo').textContent = 'Cargando…'; const n = ++tablaN, t = await T.tabla(); if (n !== tablaN) return;
  $('tModo').textContent = { global: 'Global', local: 'Este dispositivo', 'sin conexión': 'Sin conexión, tiempos de este dispositivo' }[t.modo];
  const fila = (p, f) => { const tr = document.createElement('tr'); if (f.id === T.jugador?.id) tr.className = 'yo'; for (const x of [p, `#${f.id}`, f.nombre, fmt(f.mejor)]) { const d = document.createElement('td'); d.textContent = x; tr.append(d); } return tr; };
  const l = t.filas.map((f, i) => fila(i + 1, f));
  if (t.pos > 20) { const s = document.createElement('tr'); s.className = 'sep'; s.innerHTML = '<td colspan="4"></td>'; l.push(s, fila(t.pos, { ...T.jugador, mejor: T.jugador[MAPA.campo] })); }
  if (!l.length) { const tr = document.createElement('tr'), d = document.createElement('td'); d.colSpan = 4; d.textContent = 'Todavía no hay tiempos. ¡Corre y pon el primero!'; tr.append(d); l.push(tr); } $('tFilas').replaceChildren(...l);
}
const clic = (id, f) => $(id).addEventListener('click', f);
clic('bCorrer', correr); clic('bOtra', correr); clic('bOtra2', () => { sonido.reanudar(); correr(); }); clic('bMenu', menu); clic('bMenu2', () => { sonido.reanudar(); menu(); }); clic('bSeguir', () => ponerPausa(false)); clic('bPausa', () => ponerPausa(true));
clic('bTabla', () => abrirTabla('pMenu')); clic('bTabla2', () => abrirTabla('pFin')); clic('bVolver', () => { tablaN++; volverA === 'pMenu' ? menu() : ver(volverA); }); clic('bNombre', () => { $('nombre').value = T.jugador.nombre; ver('pNombre'); $('nombre').focus(); });
const pintarMudo = () => { document.body.classList.toggle('mudo', sonido.mudo); $('bMudo').setAttribute('aria-label', sonido.mudo ? 'Activar sonido' : 'Silenciar'); }; pintarMudo(); function silenciar() { sonido.silenciar(!sonido.mudo); if (sonido.mudo) copiloto.callar(); pintarMudo(); $('bMudo').blur(); if (estado !== 'menu') aviso(sonido.mudo ? 'Sonido apagado' : 'Sonido encendido', 1); } clic('bMudo', silenciar);
$('fNombre').addEventListener('submit', async e => { e.preventDefault(); const b = e.target.querySelector('button'); if (b.disabled) return; $('errNombre').textContent = ''; b.disabled = true; b.textContent = 'Guardando…'; try { await T.registrar($('nombre').value); $('nombre').blur(); menu(); } catch (x) { $('errNombre').textContent = x.message; } b.disabled = false; b.textContent = 'Guardar'; });
document.addEventListener('visibilitychange', () => { if (document.hidden) { ponerPausa(true); sonido.suspender(); } else if (!pausa) sonido.reanudar(); });
const vertical = matchMedia('(orientation: portrait)'); vertical.addEventListener('change', () => { if (vertical.matches && TACTIL) ponerPausa(true); });

// ---------- Carro en pantalla ----------
const A = {}, B = {}; let camReset = true, camH = 0, enAgua = false; const susp = { r: 0, vr: 0, p: 0, vp: 0, y: 0, vy: 0 }, giroR = [0, 0]; let pitch = 0, roll = 0;
function iguala() { for (const k of ['x', 'y', 'z', 'h']) A[k] = B[k] = carro[k]; Object.assign(susp, { r: 0, vr: 0, p: 0, vp: 0, y: 0, vy: 0 }); enAgua = false; }
const mezcla = (a, b, t) => a + (b - a) * t, mirar = new THREE.Vector3(), pos = new THREE.Vector3();
function pasoJuego() {
  const e = estado === 'carrera' ? ctl.leer() : { giro: 0, gas: 0, freno: estado === 'fin' ? 1 : 0, mano: false }; Object.assign(A, B); if (estado === 'fin' && carro.f < .5) e.freno = 0;
  carro.paso(e); for (const k of ['x', 'y', 'z', 'h']) B[k] = carro[k];
  if (carro.golpe > 1.2) { sonido.choque(carro.golpe); sacudida = Math.min(.5, carro.golpe * .03); susp.vr += (Math.random() - .5) * carro.golpe * .3; for (let i = 0; i < 8; i++) polvo.soltar(carro.x, carro.y + .5, carro.z, (Math.random() - .5) * 6, Math.random() * 2, (Math.random() - .5) * 6, 1.2, .5, .7); }
  if (carro.caida > 2) { sonido.choque(carro.caida * .55); susp.vy -= carro.caida * .35; sacudida = Math.max(sacudida, .12); for (let i = 0; i < 14; i++) piedras.soltar(carro.x + (Math.random() - .5) * 2, carro.y + .1, carro.z + (Math.random() - .5) * 3, carro.vx * .5 + (Math.random() - .5) * 6, 1 + Math.random() * 3, carro.vz * .5 + (Math.random() - .5) * 6); for (let i = 0; i < 16; i++) polvo.soltar(carro.x + (Math.random() - .5) * 2, carro.y + .1, carro.z + (Math.random() - .5) * 3, (Math.random() - .5) * 7 + carro.vx * .3, Math.random() * 1.6, (Math.random() - .5) * 7 + carro.vz * .3, 1.8, .55, 1.1); }
  // Suspensión visual (resortes)
  const sp = (n, v, o) => { susp[v] += ((o - susp[n]) * V.rigidez - susp[v] * V.amortiguacion) * PASO; susp[n] += susp[v] * PASO; };
  const pi = carro.piso, vv = Math.min(1, Math.abs(carro.f) / 10), rug = (.75 + .6 * pi.suelta + 1.7 * pi.aspera) * (onda(carro.q.s * .55) * .65 + onda(carro.q.s * 1.7 + 30) * .35) + 1.9 * pi.corruga * onda(carro.q.s * 2.7 + 9); // cada piso se siente distinto
  if (pi.corruga > .2 && !carro.aire) sacudida = Math.max(sacudida, pi.corruga * .03 * vv);
  sp('r', 'vr', Math.max(-.11, Math.min(.11, carro.ay * V.balanceo * .75))); sp('p', 'vp', carro.aire ? .03 : Math.max(-.075, Math.min(.06, -carro.ax * V.cabeceo))); sp('y', 'vy', carro.aire ? .09 : rug * V.vibracion * vv);
  // Polvo, salpicaduras en charcos y marcas en las llantas
  const v = Math.hypot(carro.vx, carro.vz), sn = Math.sin(carro.h), cs = Math.cos(carro.h), arr = e.gas && v < 9 ? .5 : 0, der = Math.max(carro.derrape, e.mano && v > 4 ? .6 : 0, e.freno && v > 6 ? .35 : 0, arr);
  const moj = carro.agua > .05 && !carro.aire;
  if (moj && !enAgua && v > 7) { sonido.splash(v); sacudida = Math.max(sacudida, Math.min(.14, v * .0035)); }
  enAgua = moj;
  for (const l of [0, 1]) {
    const x = carro.x - sn * 1.3 + cs * (l ? -.8 : .8), z = carro.z - cs * 1.3 - sn * (l ? -.8 : .8); if (carro.aire) { marcas.poner(l, 0, 0, 0); continue; }
    marcas.poner(l, x, z, v < .5 ? 0 : Math.min(.75, .13 + der * .7));
    if (moj && v > 2) {
      const lado = l ? -1 : 1, spk = Math.min(1, v / 22);
      for (const zf of [1.25, -1.2]) if (Math.random() < .55 + spk * .4) {
        const sx = carro.x + sn * zf + cs * lado * .85, sz = carro.z + cs * zf - sn * lado * .85;
        const lat = (2.6 + v * .22 + Math.random() * 2.2) * lado;
        agua.soltar(sx, carro.y + .2, sz, carro.vx * .35 + cs * lat, 2.2 + v * .16 + Math.random() * 2.2, carro.vz * .35 - sn * lat, .7 + spk * 1.05, .42 + spk * .38, .55 + Math.random() * .3);
      }
      continue;
    }
    const seco = 1 - .8 * pi.humeda, su = pi.suelta;
    if (v > 2.5 && Math.random() < Math.min(.85, v / 60 + der * .75) * seco * (1 + su * .35)) polvo.soltar(x, carro.y + .16, z, carro.vx * .22 + (Math.random() - .5) * 2, .5 + Math.random() * (.8 + der), carro.vz * .22 + (Math.random() - .5) * 2, .75 + der * 1.1 + v * .012, .2 + der * .42 + v * .004, .75 + der * .6 + Math.random() * .4);
    if (v > 3 && Math.random() < Math.min(.9, v / 110 + der * .8 + su * .3 * Math.min(1, v / 12))) { const f = .25 + Math.random() * .3, l2 = (Math.random() - .5) * (1.5 + der * 4); piedras.soltar(x, carro.y + .08, z, carro.vx * f + cs * l2, 1 + Math.random() * (1.4 + der * 2.4), carro.vz * f - sn * l2); }
  }
  if (estado !== 'carrera') return;
  const E = carro.evento;
  if (E && E.tipo !== 'salto') {
    parciales.push(E.ms); const m = mejores[E.n - 1]; if (m) { const d = (E.ms - m) / 1000; $('parcial').textContent = `${d <= 0 ? '−' : '+'}${Math.abs(d).toFixed(2)}`; $('parcial').className = `v ${d <= 0 ? 'bien' : 'mal'}`; clearTimeout(aviso.p); aviso.p = setTimeout(() => $('parcial').classList.remove('v'), 2200); }
    if (E.tipo === 'meta') { sonido.pitido(1320, .5); terminar(E.ms); } else sonido.pitido(990, .1, .09); avisoSalto = false; $('aviso').classList.remove('v');
  } else if (E && !avisoSalto) { avisoSalto = true; aviso(TACTIL ? 'Te saltaste un checkpoint: toca ↺ para volver' : 'Te saltaste un checkpoint: presiona R para volver', 6); }
  if (carro.perdido) { const b = carro.barranco; volverCheckpoint(); aviso(b ? '¡Al barranco! De vuelta al último checkpoint' : 'De vuelta a la pista'); }
  if (estado === 'carrera') copiloto.actualizar(carro.q.s, carro.f);
}
function dibujar(dt, a) {
  const x = mezcla(A.x, B.x, a), y = mezcla(A.y, B.y, a), z = mezcla(A.z, B.z, a), h = mezcla(A.h, B.h, a), sn = Math.sin(h), cs = Math.cos(h), R = modelo.raiz;
  const hf = alturaSuelo(x + sn * 1.33, z + cs * 1.33), ht = alturaSuelo(x - sn * 1.3, z - cs * 1.3), hi = alturaSuelo(x + cs * .8, z - sn * .8), hd = alturaSuelo(x - cs * .8, z + sn * .8), v = Math.hypot(carro.vx, carro.vz);
  const op = carro.aire ? Math.max(-.22, Math.min(.2, -Math.atan2(carro.vy, Math.max(v, 8)) * .55)) : -Math.atan2(hf - ht, 2.63), or = carro.aire ? roll * .98 : Math.atan2(hi - hd, 1.6), k = 1 - Math.exp(-(carro.aire ? 5 : 22) * dt);
  if (camReset) { pitch = op; roll = or; } pitch += (op - pitch) * k; roll += (or - roll) * k; R.position.set(x, y, z); R.rotation.set(pitch, h, roll);
  modelo.chasis.rotation.set(susp.p, 0, susp.r); modelo.chasis.position.y = Math.max(-.11, susp.y); giroR[0] += carro.f / .335 * dt; const e = ctl.activo ? ctl.leer() : {}; giroR[1] += (e.mano ? 0 : carro.f / .335 + (e.gas && v < 7 ? 14 : 0)) * dt;
  const cd = v > 4 ? Math.atan2(carro.r, Math.abs(carro.f)) : 0; modelo.ruedas.forEach((w, i) => { w.w.rotation.x = giroR[i < 2 ? 0 : 1]; if (i < 2) w.dir.rotation.y = Math.max(-.6, Math.min(.6, carro.volante * .42 * (1 - v / 70) - cd * .8)); const g = carro.aire ? -.1 : Math.max(-.07, Math.min(.1, alturaSuelo(x + cs * w.x + sn * w.z, z - sn * w.x + cs * w.z) - (y - Math.sin(pitch) * w.z + Math.sin(roll) * w.x))); w.dir.position.y += (w.y + g - w.dir.position.y) * Math.min(1, dt * 25); });
  modelo.freno(estado === 'carrera' && (e.freno || e.mano), dt);

  // Cámara en tercera persona
  if (estado === 'menu') { const t = reloj * .12 + 2.4, m = innerWidth > innerHeight; pos.set(x + Math.sin(t) * 6.6, y + 1.7, z + Math.cos(t) * 6.6); cam.position.copy(pos); cam.position.y = Math.max(pos.y, alturaSuelo(pos.x, pos.z) + .7); const lx = Math.cos(t), lz = -Math.sin(t), d = m ? -1.7 : 0; cam.lookAt(x + lx * d, y + (m ? .8 : -.4), z + lz * d); cam.fov = m ? 48 : 66; camReset = true; }
  else {
    let ob = h; if (v > 4 && carro.f > 0) { let d = Math.atan2(carro.vx, carro.vz) - h; d = Math.atan2(Math.sin(d), Math.cos(d)); ob = h + d * .55; } if (camReset) camH = h; let d = ob - camH; d = Math.atan2(Math.sin(d), Math.cos(d)); camH += d * (1 - Math.exp(-K.suavidadGiro * dt));
    const u = Math.min(1, v / 41), D = K.distancia + u * .9; pos.set(x - Math.sin(camH) * D, y + K.altura, z - Math.cos(camH) * D); if (MAPA.lados) { const q = consultar(pos.x, pos.z, carro.q.i); if (Math.abs(q.d) > PIE - .7 && q.dist < 12 && altoLado(q.s, q.d) > 1) { const p = enPista(Math.max(0, q.s), Math.sign(q.d) * (PIE - .7)); pos.x = p.x; pos.z = p.z; } } // la cámara no se mete en la pared
    pos.y = Math.max(pos.y, alturaSuelo(pos.x, pos.z) + 1.2); if (camReset) cam.position.copy(pos); cam.position.x = pos.x; cam.position.z = pos.z; cam.position.y += (pos.y - cam.position.y) * (1 - Math.exp(-9 * dt));
    if (sacudida > .005) { cam.position.x += (Math.random() - .5) * sacudida; cam.position.y += (Math.random() - .5) * sacudida; sacudida *= Math.exp(-7 * dt); }
    mirar.set(x + Math.sin(camH) * K.mirarAdelante, mezcla(cam.position.y - K.altura, y, .5) + K.mirarAltura, z + Math.cos(camH) * K.mirarAdelante); cam.lookAt(mirar); const f = K.fovBase + u ** 1.6 * K.fovExtra; cam.fov = camReset ? f : cam.fov + (f - cam.fov) * Math.min(1, dt * 4); camReset = false;
  }
  cam.updateProjectionMatrix(); mundo.actualizar(cam, x, y, z, reloj); polvo.actualizar(dt); agua.actualizar(dt); piedras.actualizar(dt); render.render(escena, cam);
}
const centrosPublico = () => [...new Set(publico.map(p => p.grupo))].map(g => { const l = publico.filter(p => p.grupo === g); return [l.reduce((s, p) => s + p.x, 0) / l.length, l.reduce((s, p) => s + p.z, 0) / l.length]; }); let centros = centrosPublico();
function hud(dt) {
  $('tiempo').textContent = fmt(estado === 'cuenta' ? 0 : carro.tiempo); $('vel').textContent = Math.round(Math.abs(carro.f) * 3.6); $('marcha').textContent = carro.f < -.5 ? 'R' : sonido.marcha + 1; $('avance').style.transform = `scaleX(${Math.max(0, Math.min(1, (carro.q.s - INICIO) / LARGO))})`;
  if (avisoT > 0 && (avisoT -= dt) <= 0) $('aviso').classList.remove('v');
}

// ---------- Bucle ----------
// Calidad: Alta o Baja. Sin elección del jugador es automática: empieza en Baja en celulares modestos y baja sola si el juego va lento
let previo = performance.now(), muestras = 0, suma = 0, calentar = 40, elegida = localStorage.getItem('rally.calidad'); if (elegida !== 'alta' && elegida !== 'baja') elegida = null;
let baja = elegida ? elegida === 'baja' : TACTIL && ((navigator.deviceMemory ?? 8) <= 4 || (navigator.hardwareConcurrency ?? 8) <= 4);
const prMax = () => Math.min(devicePixelRatio || 1, baja ? 1 : TACTIL ? 1.6 : 2); let pr = prMax();
function aplicarCalidad() {
  modelo.reflejar(mundo.reflejos); mundo.calidad(baja); render.toneMappingExposure = mundo.lugar.expo;
  for (const m of tierras) if (m.defines.DETALLE !== +!baja) { m.defines.DETALLE = +!baja; m.needsUpdate = true; } // sin grano fino ni relieve
  modelo.pintura.clearcoat = baja ? 0 : .6; polvo.max = Math.round(polvo.n * (baja ? .45 : 1)); agua.max = Math.round(agua.n * (baja ? .5 : 1)); piedras.max = baja ? 45 : piedras.n;
  const s = mundo.sol.shadow, t = baja ? 1024 : 2048; s.radius = baja ? 1.6 : 3.2; if (s.mapSize.x !== t) { s.mapSize.set(t, t); s.map?.dispose(); s.map = null; }
  for (const b of document.querySelectorAll('[data-cal]')) b.setAttribute('aria-pressed', (b.dataset.cal === 'baja') === baja);
}
function ponerCalidad(b) { baja = b; pr = prMax(); mundo.sol.castShadow = true; aplicarCalidad(); tamano(); muestras = suma = 0; calentar = 40; }
for (const b of document.querySelectorAll('[data-cal]')) b.addEventListener('click', () => { elegida = b.dataset.cal; localStorage.setItem('rally.calidad', elegida); ponerCalidad(elegida === 'baja'); if (pausa) dibujar(0, 1); });
function tamano() { const w = innerWidth, h = innerHeight; render.setPixelRatio(pr); render.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); polvo.mat.uniforms.alto.value = agua.mat.uniforms.alto.value = h * pr; }
addEventListener('resize', tamano); tamano(); aplicarCalidad();
function calidad(ms) { // si el equipo no da el ancho: Baja (celular), menos resolución y al final sin sombras. Meta: 60 en PC, 30 o más en celular
  if (ms > 120) return; if (calentar > 0) { calentar--; return; } suma += ms; if (++muestras < 80) return; const m = suma / muestras; muestras = suma = 0;
  if (m < (TACTIL ? (baja ? 36 : 23) : 19)) return; const piso = elegida === 'alta' ? 1 : baja ? .75 : 1; calentar = 20;
  if (TACTIL && !baja && !elegida) ponerCalidad(true); else if (pr > piso) { pr = Math.max(piso, pr - .25); tamano(); } else if (!baja && !elegida) ponerCalidad(true); else if (baja && m > (TACTIL ? 36 : 28)) mundo.sol.castShadow = false;
}
function cuadro(dt) {
  reloj += dt;
  if (estado === 'cuenta') {
    cuenta -= dt; const c = cuenta > 3 ? '' : cuenta > 0 ? String(Math.ceil(cuenta)) : '¡YA!'; if (c !== ultimaCifra) { ultimaCifra = c; const q = $('cuenta'); q.textContent = c; q.className = ''; void q.offsetWidth; q.className = c === '¡YA!' ? 'p go' : 'p'; if (c) sonido.pitido(c === '¡YA!' ? 1180 : 590, c === '¡YA!' ? .5 : .16); if (c === '¡YA!') { estado = 'carrera'; acum = 0; setTimeout(() => { if (ultimaCifra === '¡YA!') $('cuenta').textContent = ''; }, 900); } }
  }
  if (estado === 'carrera' || estado === 'fin') { acum = Math.min(acum + dt, .25); while (acum >= PASO) { pasoJuego(); acum -= PASO; } }
  if (estado === 'fin' && espera > 0 && (espera -= dt) <= 0) { $('hud').hidden = $('tactil').hidden = $('bPausa').hidden = true; cl.remove('corriendo'); ver('pFin'); }
  const e = ctl.activo ? ctl.leer() : { gas: 0 }; let gente = 0; for (const [a, b] of centros) gente = Math.max(gente, 1 - Math.hypot(a - carro.x, b - carro.z) / 60);
  sonido.actualizar({ v: carro.f, gas: e.gas || 0, derrape: Math.max(carro.derrape, e.mano && Math.abs(carro.f) > 4 ? .5 : 0), aire: carro.aire, fuera: carro.fuera, agua: carro.agua, piso: carro.piso, publico: Math.max(0, gente), espera: estado === 'cuenta', motor: estado !== 'menu' }, dt);
  dibujar(dt, estado === 'carrera' || estado === 'fin' ? acum / PASO : 1); if (estado !== 'menu') hud(dt);
}
render.setAnimationLoop(() => { const t = performance.now(), ms = t - previo; previo = t; if (pausa || document.hidden || (TACTIL && vertical.matches && estado === 'cuenta')) return; calidad(ms); cuadro(Math.min(ms / 1000, .25)); });

menu(); T.sincronizar().then(ok => { if (ok && estado === 'menu' && !$('pMenu').hidden) menu(); }).catch(e => console.warn('Tabla global no disponible:', e.message));
$('carga').classList.add('fuera');

if (import.meta.env.DEV) { // ayudas para pruebas, no llegan al sitio publicado
  const { pilotar } = await import('../scripts/piloto.js'); let bot = 0; const leer = ctl.leer.bind(ctl); ctl.leer = () => bot ? pilotar(carro, bot) : leer();
  // Capturas repetibles para comparar antes y después: rally.foto('nombre', mapa, distancia, vista)
  const foto = async (nombre, mapa, s, vista = 'juego', nivel = .85) => {
    render.setAnimationLoop(null); if (estado !== 'menu') menu(); cambiarMapa(mapa); correr(); sonido.silenciar(true); bot = nivel; for (let i = 0; i < 250; i++) cuadro(1 / 60); while (carro.q.s < s) cuadro(1 / 60);
    if (vista === 'freno') { bot = 0; ctl.t = { freno: true }; for (let i = 0; i < 14; i++) cuadro(1 / 60); }
    if (vista === 'mano') { bot = 0; ctl.t = { der: true, gas: true, mano: true }; for (let i = 0; i < 26; i++) cuadro(1 / 60); }
    mundo.sol.castShadow = true; render.setPixelRatio(1); render.setSize(1280, 720, false); cam.aspect = 16 / 9; cam.updateProjectionMatrix(); polvo.mat.uniforms.alto.value = 720;
    const c = { frente: [2.1, 1.25, 4.6], atras: [-2.4, 1.5, -4.6], lado: [4.6, 1.3, 1.6] }[vista];
    if (c) { const sn = Math.sin(carro.h), cs = Math.cos(carro.h); cam.position.set(carro.x + c[0] * cs + c[2] * sn, carro.y + c[1], carro.z - c[0] * sn + c[2] * cs); cam.fov = 42; cam.lookAt(carro.x, carro.y + .65, carro.z); cam.updateProjectionMatrix(); }
    render.render(escena, cam); const u = $('lienzo').toDataURL('image/jpeg', .9); ctl.t = {}; await fetch('http://127.0.0.1:5199/' + nombre + '.jpg', { method: 'POST', body: u }); return [nombre, Math.round(carro.q.s), render.info.render.calls, render.info.render.triangles];
  };
  const VISTAS = [['risco', 2, 690, 'juego'], ['canon', 2, 530, 'juego'], ['mano', 2, 372, 'mano'], ['freno', 2, 740, 'freno'], ['eses', 1, 250, 'juego'], ['frente', 1, 110, 'frente'], ['atras', 1, 200, 'atras'], ['lado', 1, 105, 'lado']];
  const serie = async (n, sel) => { const o = []; for (const [k, m, s, v] of VISTAS) if (!sel || sel.includes(k)) o.push(await foto(n + '_' + k, m, s, v)); return o.join(' | '); };
  const hoja = async (nombre, pares, tit = ['ANTES', 'DESPUÉS']) => { // junta pares antes/después en una imagen
    const c = document.createElement('canvas'), W = 800, H = 450, x = c.getContext('2d'); c.width = W * 2; c.height = H * pares.length;
    for (let i = 0; i < pares.length; i++) for (let j = 0; j < 2; j++) { const im = await createImageBitmap(await (await fetch('http://127.0.0.1:5199/' + pares[i][j] + '.jpg')).blob()); x.drawImage(im, j * W, i * H, W, H); x.fillStyle = 'rgba(20,10,14,.8)'; x.fillRect(j * W, i * H, j ? 118 : 92, 38); x.fillStyle = '#ffc20e'; x.font = '800 26px "Barlow Condensed"'; x.fillText(tit[j], j * W + 12, i * H + 28); }
    await fetch('http://127.0.0.1:5199/' + nombre + '.jpg', { method: 'POST', body: c.toDataURL('image/jpeg', .88) });
  };
  window.rally = { get calidad() { return { baja, pr, elegida, sombra: mundo.sol.castShadow, mapa: mundo.sol.shadow.mapSize.x }; }, ponerCalidad, medir: calidad, cuadro, serie, hoja, get carro() { return carro; }, ctl, render, sonido, copiloto, cambiarMapa, get mundo() { return mundo; }, correr, T, get estado() { return estado; }, bot: n => bot = n, avanzar: (n, dt = 1 / 60) => { for (let i = 0; i < n; i++) cuadro(dt); return { estado, s: Math.round(carro.q.s), t: carro.tiempo, info: { ...render.info.render } }; }, ir: s => { carro.colocar(s); iguala(); camReset = true; }, cam, escena, get modelo() { return modelo; }, cambiarCarro, foto };
}
