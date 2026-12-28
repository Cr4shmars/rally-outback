# Rally Outback

Rally arcade 3D en el navegador: 1.4 km de tierra roja australiana contra el reloj. Hecho con Three.js y Vite.

**Jugar:** <https://cr4shmars.github.io/rally-outback/>

| | PC | Celular (horizontal) |
|---|---|---|
| Girar | ← → o A D | Botones izquierda y derecha |
| Acelerar y frenar | ↑ ↓ o W S | Acelerar, Frenar |
| Freno de mano | Espacio | Freno de mano |
| Último checkpoint | R | ↺ |
| Pausa | Esc o P | Botón de pausa |

## Desarrollo
```
npm install
npm run dev     # servidor local
npm test        # simula la etapa con un piloto automático y revisa tiempos, salto y choques
npm run build   # genera dist/
```
Cada cambio en `main` se publica solo con GitHub Actions.

- `src/config.js`: **todos los valores de manejo**
- `src/fisica.js`: controlador del carro, paso fijo de 60 Hz
- `src/pista.js`: trazado, alturas y checkpoints
- `src/escenario.js`, `src/mundo.js`, `src/modelo.js`: dónde va cada objeto y cómo se ve
- `src/tabla.js`, `firestore.rules`: jugadores y tabla

Si cambias el manejo o la pista, los tiempos anteriores dejan de ser comparables.

Tabla global: [FIREBASE.md](FIREBASE.md). Sonidos y licencias: [CREDITOS.md](CREDITOS.md).
