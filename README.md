# Rally Outback

Rally arcade 3D en el navegador, contra el reloj, con dos mapas: **Outback** (1.4 km, camino ancho, para practicar) y **Los Barrancos** (1.8 km, angosto, entre paredes y precipicios, con copiloto que canta las curvas del 1, muy cerrada, al 6, casi recta). Hay tres carros, azul, rojo y blanco, que solo cambian de aspecto: se manejan igual. Hecho con Three.js y Vite.

**Jugar:** <https://cr4shmars.github.io/rally-outback/>

| | PC | Celular (horizontal) |
|---|---|---|
| Girar | ← → o A D | Botones izquierda y derecha |
| Acelerar y frenar | ↑ ↓ o W S | Acelerar, Frenar |
| Freno de mano (derrape) | Shift o Espacio | Freno de mano |
| Último checkpoint | R | ↺ |
| Pausa | Esc o P | Botón de pausa |
| Sonido | M | Botón de sonido |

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
- `src/mapas.js`: **trazado de cada mapa**, alturas, paredes, barrancos y tiempo mínimo
- `src/pista.js`: convierte el mapa en camino, terreno y curvas numeradas
- `src/copiloto.js`: avisos de curva en pantalla y con la voz del dispositivo
- `src/escenario.js`, `src/mundo.js`, `src/modelo.js`: dónde va cada objeto y cómo se ve
- `blender/carro.py` (azul), `blender/carro_rojo.py` (rojo) y `blender/carro_blanco.py` (blanco, medido sobre un plano): construyen cada carro en Blender y generan su `.glb` en `src/` y su `.blend`. Se corren con `blender -b --factory-startup -P blender/carro.py`. Comparten las herramientas de `blender/taller.py`
- `src/tierra.js`, `src/efectos.js`: sombreador del terreno (no cambia la forma de la pista), polvo, piedritas y marcas
- Calidad Alta o Baja: `aplicarCalidad` y `calidad` en `src/main.js`
- `src/tabla.js`, `firestore.rules`: jugadores y tabla

Si cambias el manejo o la pista, los tiempos anteriores dejan de ser comparables.

Tabla global: [FIREBASE.md](FIREBASE.md). Sonidos y licencias: [CREDITOS.md](CREDITOS.md).
