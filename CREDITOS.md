# Créditos

## Sonidos
Todas las grabaciones vienen de Freesound con licencia **CC0 1.0** (dominio público), comprobada en la página de cada archivo el 27 de diciembre de 2026. CC0 no obliga a dar crédito; lo damos igual. Se usó la versión MP3 de alta calidad de Freesound, y `scripts/preparar-audio.mjs` la recortó y convirtió en loops.

| Archivo del juego | Grabación original | Autor |
|---|---|---|
| `motor-ralenti.wav`, `motor-limitador.wav` | [subaru impreza start up-idle-launch limiter](https://freesound.org/s/369797/) (bóxer de 4 cilindros, 2003) | t33kno |
| `motor-medio.wav`, `motor-alto.wav` | [WRX - Exhaust sounds](https://freesound.org/s/273334/) (bóxer turbo, 2003) | ulose2piranha |
| `grava.wav` | [Tires on Gravel Road 2](https://freesound.org/s/251662/) | OBXJohn |
| `golpe.wav` | [Collision](https://freesound.org/s/332058/) | qubodup |
| `metal.wav` | [Impact on metal](https://freesound.org/s/726486/) | JoMungus |
| `blowoff.wav` | [Air release](https://freesound.org/s/416080/) (válvula de aire, usada como blow-off) | davidlay1 |
| `publico.wav` | [small crowd cheering](https://freesound.org/s/264377/) | HowardV |

El silbido del turbo y los pitidos de la cuenta regresiva son sintetizados con Web Audio.

Los nombres de modelos aparecen solo como título de las grabaciones. Los carros del juego se modelaron desde cero en Blender, inspirados en sedanes de rally, sin marcas ni logos, y no están asociados a ningún fabricante. El rojo se modeló con ayuda de Antigravity a partir de una imagen generada con IA.

## Programas y tipografía
- [Three.js](https://threejs.org) (MIT), [Vite](https://vite.dev) (MIT), [Firebase JS SDK](https://github.com/firebase/firebase-js-sdk) (Apache 2.0)
- Tipografía [Barlow Condensed](https://github.com/jpt/barlow) de Jeremy Tribby (SIL OFL 1.1)

Carros: hechos en Blender para este juego. Demás modelos, pista, cielo y letreros: hechos por código para este juego.

## Texturas
Las de `src/texturas/` (tierra, grava, roca, cortezas, plantas, canguro y público) son imágenes generadas con IA en Antigravity el 31 de diciembre de 2026 y preparadas con `scripts/texturas.py`. Las personas del público son ficticias. El pasto se dibuja por código.
