// Jugador y tabla de tiempos. Local siempre; global con Firebase cuando hay configuración.
import { firebaseConfig } from './firebase-config.js';
import { TIEMPO_MAX } from './config.js'; import { MAPA } from './pista.js'; import { MAPAS } from './mapas.js';
const K = 'rally.jugador', KN = 'rally.ultimoId';
const leer = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const poner = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const conLimite = (p, ms = 9000) => Promise.race([p, new Promise((_, r) => setTimeout(() => r(new Error('tiempo agotado')), ms))]);

export const limpiarNombre = n => [...String(n).normalize('NFC').replace(/[\p{C}<>]/gu, '').replace(/\s+/g, ' ').trim()].slice(0, 12).join('').slice(0, 12).trim();
// En desarrollo no se toca la tabla real, salvo con ?nube en la dirección
export const hayNube = !!(firebaseConfig.apiKey && firebaseConfig.projectId) && (!import.meta.env.DEV || new URLSearchParams(location.search).has('nube'));
export let jugador = leer(K, null); // {id, nombre, nube, mejor (mapa 1), mejor2 (mapa 2)}
const TODOS = Object.values(MAPAS), KL = m => 'rally.tablaLocal' + m.sufijo;
let fb = null, conectando = null;

const guardarJ = () => poner(K, jugador);
function guardarLocal() { for (const m of TODOS) { const l = leer(KL(m), []).filter(f => f.id !== jugador.id), t = jugador[m.campo]; if (t) l.push({ id: jugador.id, nombre: jugador.nombre, mejor: t }); poner(KL(m), l.sort((a, b) => a.mejor - b.mejor).slice(0, 100)); } }

async function conectar() {
  if (fb) return fb; if (!hayNube) return null;
  return conectando ??= (async () => {
    const [{ initializeApp }, A, F] = await Promise.all([import('firebase/app'), import('firebase/auth'), import('firebase/firestore/lite')]);
    const app = initializeApp(firebaseConfig), auth = A.initializeAuth(app, { persistence: [A.indexedDBLocalPersistence, A.browserLocalPersistence] }), db = F.getFirestore(app);
    await auth.authStateReady(); const u = auth.currentUser ?? (await A.signInAnonymously(auth)).user;
    return fb = { F, db, uid: u.uid, yo: F.doc(db, 'jugadores', u.uid) };
  })().catch(e => { conectando = null; throw e; });
}

// Deja en la nube lo que haya en el dispositivo (alta, nombre y mejor tiempo).
let cola = Promise.resolve();
export function sincronizar() { const p = cola.then(subir); cola = p.catch(() => {}); return p; }
async function subir() {
  if (!hayNube || !jugador) return false;
  const { F, db, yo } = await conectar(); let d = (await F.getDoc(yo)).data();
  if (!d) {
    const cont = F.doc(db, 'meta', 'contador'), nombre = jugador.nombre;
    const id = await F.runTransaction(db, async t => { const c = await t.get(cont), n = (c.exists() ? c.data().ultimo : 0) + 1; c.exists() ? t.update(cont, { ultimo: n }) : t.set(cont, { ultimo: n }); t.set(yo, { id: n, nombre, creado: F.serverTimestamp() }); return n; });
    d = { id, nombre };
  }
  const cambio = {}; if (d.nombre !== jugador.nombre) cambio.nombre = jugador.nombre;
  for (const m of TODOS) { const t = jugador[m.campo], n = d[m.campo]; if (t && t >= m.tiempoMin && (!n || t < n)) { cambio[m.campo] = t; cambio[m.fecha] = F.serverTimestamp(); } }
  if (Object.keys(cambio).length) await F.updateDoc(yo, cambio);
  if (jugador.id !== d.id) for (const m of TODOS) poner(KL(m), leer(KL(m), []).filter(f => f.id !== jugador.id));
  jugador.id = d.id; jugador.nube = true; for (const { campo: c } of TODOS) if (d[c] && (!jugador[c] || d[c] < jugador[c])) jugador[c] = d[c]; guardarJ(); guardarLocal(); return true;
}

export async function registrar(nombre) {
  nombre = limpiarNombre(nombre); if (!nombre) throw new Error('Escribe un nombre');
  if (jugador) jugador.nombre = nombre; else { const id = leer(KN, 0) + 1; poner(KN, id); jugador = { id, nombre, mejor: null, nube: false }; }
  guardarJ(); guardarLocal(); try { await conLimite(sincronizar()); } catch (e) { console.warn('Tabla global no disponible:', e.message); } return jugador;
}
// Guarda en el dispositivo al instante; la nube va aparte para no hacer esperar.
export function anotar(ms) {
  const c = MAPA.campo, antes = jugador[c]; if (ms < MAPA.tiempoMin || ms > TIEMPO_MAX) return { antes, record: false, valido: false };
  const record = !antes || ms < antes; if (record) { jugador[c] = ms; guardarJ(); guardarLocal(); } return { antes, record, valido: true };
}
export async function tabla(m = MAPA) {
  const c = m.campo, mio = jugador?.[c];
  if (hayNube) try {
    return await conLimite((async () => {
      await sincronizar().catch(e => console.warn('Sin sincronizar:', e.message)); const { F, db } = await conectar(), col = F.collection(db, 'jugadores');
      const filas = (await F.getDocs(F.query(col, F.orderBy(c), F.limit(20)))).docs.map(x => ({ ...x.data(), mejor: x.data()[c] })); let pos = null;
      if (mio) { const i = filas.findIndex(f => f.id === jugador.id); pos = i >= 0 ? i + 1 : (await F.getCount(F.query(col, F.where(c, '<', mio)))).data().count + 1; }
      return { modo: 'global', filas, pos };
    })());
  } catch (e) { console.warn('Tabla global no disponible:', e.message); }
  const l = leer(KL(m), []), i = l.findIndex(f => f.id === jugador?.id); return { modo: hayNube ? 'sin conexión' : 'local', filas: l.slice(0, 20), pos: i >= 0 ? i + 1 : null };
}
