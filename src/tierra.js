// Material del suelo: texturas fotográficas mezcladas por lugar, distancia al centro del camino e inclinación.
// Cambia color y relieve aparente, nunca la geometría (la física y los tiempos no se enteran). DETALLE = 1 agrega relieve y una segunda capa contra la repetición.
import * as THREE from 'three';
import { TEX } from './texturas.js';
const COMUN = `
  varying vec3 vMundo; varying vec3 vNorm; varying vec3 vVia; varying vec3 vPiso; uniform sampler2D tSuelo, tVia, tRoca; uniform float anchoVia;
  float azar(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float ruido(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(azar(i), azar(i+vec2(1,0)), f.x), mix(azar(i+vec2(0,1)), azar(i+vec2(1,1)), f.x), f.y); }
  vec3 sinRepetir(sampler2D t, vec2 u, float n){ vec3 c = texture2D(t, u).rgb;
    #if DETALLE
      c = mix(c, texture2D(t, mat2(.8,.6,-.6,.8) * u * .43 + .37).rgb, n);
    #endif
    return c; }
  float luma(vec3 c){ return dot(c, vec3(.35, .5, .15)); }
  vec2 cuesta(sampler2D t, vec2 u){ const float e = 1.6 / 1024.; float h = luma(texture2D(t, u).rgb); return vec2(luma(texture2D(t, u + vec2(e, 0.)).rgb) - h, luma(texture2D(t, u + vec2(0., e)).rgb) - h); }
  vec3 empuje;`;
export const tierras = [];
export function materialTierra(lugar, camino, ancho) {
  const m = new THREE.MeshLambertMaterial({ side: camino ? THREE.DoubleSide : THREE.FrontSide }); m.defines = { DETALLE: 1, [lugar.toUpperCase()]: 1 };
  if (camino) { m.shadowSide = THREE.BackSide; m.defines.CAMINO = 1; } // solo dan sombra las paredes que tapan el sol
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { tSuelo: { value: TEX[lugar === 'bosque' ? 'bosque' : 'arena'] }, tVia: { value: TEX[lugar === 'bosque' ? 'grava' : 'pista'] }, tRoca: { value: TEX.roca }, anchoVia: { value: ancho } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMundo; varying vec3 vNorm; varying vec3 vVia; varying vec3 vPiso;\n#ifdef CAMINO\nattribute vec3 via; attribute vec3 piso;\n#endif')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMundo = position; vNorm = normal;\n#ifdef CAMINO\nvVia = via; vPiso = piso;\n#else\nvVia = vec3(99., 0., 0.); vPiso = vec3(0.);\n#endif');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>' + COMUN).replace('#include <color_fragment>', `
      vec2 p = vMundo.xz; float lejos = length(vViewPosition), cerca = 1. - smoothstep(14., 75., lejos), a = abs(vVia.x);
      float manchas = ruido(p * .045) * .6 + ruido(p * .17 + 7.) * .4, medio = ruido(p * .8 + 3.);
      vec3 col = sinRepetir(tSuelo, p * .27, .3 + .4 * smoothstep(20., 90., lejos)); empuje = vec3(0.);
      #if DETALLE
        vec2 cu = cerca > 0. ? cuesta(tSuelo, p * .27) : vec2(0.);
      #endif
      #ifdef BOSQUE
        col = mix(col, vec3(dot(col, vec3(.35))) * vec3(1., .92, .5), .5 * smoothstep(.42, .72, manchas));           // claros con pasto
        col *= vec3(1.25, 1.22, 1.02) * (.72 + .55 * medio * manchas + .2 * manchas);
      #else
        col *= .78 + .5 * manchas; col = mix(col, col * vec3(.86, .74, .7), smoothstep(.5, .8, medio) * .5);           // costra más oscura
        float seco = smoothstep(.5, .72, ruido(p * .09 + 31.)) * smoothstep(25., 120., lejos); col = mix(col, vec3(.36, .25, .105), seco * .5); // spinifex a lo lejos
      #endif
      #ifdef CAMINO
        float s = vVia.y, d = vVia.x + (ruido(vec2(s * .035, 1.)) - .5) * 1.1, orilla = (ruido(vec2(s * .55, vVia.x * .8)) - .5) * 1.5 + (medio - .5) * .7;
        float pista = 1. - smoothstep(anchoVia - .3, anchoVia + 1.1, a + orilla);
        vec3 v = sinRepetir(tVia, p * .36, .38);
        #if DETALLE
          if (cerca > 0.) cu = mix(cu, cuesta(tVia, p * .36), pista) * (1. - vVia.z * .7);
        #endif
        #ifdef BOSQUE
          vec3 base = vec3(.46, .25, .115); float lu = dot(v, vec3(.9)), suelto = max(vPiso.x, .5 * smoothstep(1.2, 2.5, a + orilla * .5));
          vec3 firme = mix(base * (.86 + .28 * lu), base * (.75 + .5 * lu), smoothstep(.35, .65, medio)), piedrita = v * vec3(1.18, 1.1, 1.);                       // tierra dura y lisa, o laterita suelta
          v = mix(mix(firme, v, .3), piedrita, suelto) * 1.32;
          float roto = vPiso.y * smoothstep(.38, .66, ruido(p * .55 + 5.) * .65 + ruido(p * 1.7) * .35); v = mix(v, v * vec3(.62, .58, .56) + .02, roto * .75);                      // áspero: parches gastados
          float cresta = sin(s * 8.4 + (ruido(vec2(s * .4, d * 1.3)) - .5) * 3.4); v *= 1. + vPiso.z * cresta * .2 * (.55 + .45 * ruido(vec2(d * 1.1, s * .3)));                      // corrugado: crestas cada 75 cm
          float ancho1 = .74, ancho2 = 1.25;
        #else
          v *= vec3(1.2, 1.17, 1.12); float ancho1 = .8, ancho2 = 1.5 + ruido(vec2(s * .05, 5.)) * .4;
        #endif
        float r1 = 1. - smoothstep(.1, .36, abs(abs(d) - ancho1)), r2 = 1. - smoothstep(.08, .32, abs(abs(d + .3) - ancho2));
        float surco = max(r1, r2 * .65) * pista * (.5 + .5 * ruido(vec2(s * .2, d * .6))), rayas = ruido(vec2(vVia.x * 8., s * .16));
        vec3 liso = vec3(dot(v, vec3(.33))); v = mix(v, mix(v, v * .8 + liso * .06, .8), surco);
        #ifdef BOSQUE
          v = mix(v, vec3(.46, .25, .115) * (.8 + .3 * liso), surco * vPiso.x * .7);                                                     // rodadas barridas entre la piedrita
        #endif
        v *= (1. - .2 * surco) * (.9 + .2 * rayas);     // huella compactada
        v = mix(v, v * 1.2 + .015, (1. - surco) * smoothstep(.45, .85, ruido(p * .4 + 11.)));                                              // tierra suelta clara
        col = mix(col, v, pista); col *= 1. - .16 * smoothstep(.0, .5, pista) * (1. - smoothstep(.5, 1., pista));
        col = mix(col, col * vec3(.42, .38, .36), vVia.z);
      #endif
      #if DETALLE
        empuje = vec3(-cu.x, 0., -cu.y) * 2.6;
      #endif
      #ifdef CANON
        { vec3 N = normalize(vNorm); float pared = smoothstep(.86, .62, N.y + (medio - .5) * .22);
          if (pared > .001) { vec2 w = abs(N.xz) + .001; w = w * w * w; w /= w.x + w.y; float y = vMundo.y * .075 + (ruido(p * .05) - .5) * .22;
            vec3 r = texture2D(tRoca, vec2(p.y * .075, y)).rgb * w.x + texture2D(tRoca, vec2(p.x * .075, y)).rgb * w.y;
            #if DETALLE
              vec3 r2 = texture2D(tRoca, vec2(p.y * .24 + .3, y * 3.1)).rgb * w.x + texture2D(tRoca, vec2(p.x * .24 + .3, y * 3.1)).rgb * w.y; r = mix(r, r * (.45 + r2 * 2.), .6 * cerca);
              if (cerca > 0.) { vec2 q = w.x > .5 ? vec2(p.y * .075, y) : vec2(p.x * .075, y), g = cuesta(tRoca, q) + cuesta(tRoca, vec2(q.x * 3.2 + .3, y * 3.1)) * .7; vec3 e = -(w.x > .5 ? vec3(0., 0., 1.) : vec3(1., 0., 0.)) * g.x - vec3(0., 1., 0.) * g.y; empuje = mix(empuje, e * 3.2, pared); }
            #endif
            r = mix(r, col * 1.05, .26) * vec3(1.55, 1.3, 1.18) * (.75 + .5 * manchas); r *= .8 + .2 * smoothstep(.0, .5, ruido(vec2((p.x + p.y) * .7, vMundo.y * .12)));   // chorreras oscuras
            col = mix(col, r, pared); } }
      #endif
      diffuseColor.rgb = col;`)
      .replace('#include <normal_fragment_maps>', `
      #if DETALLE
        { vec3 nn = normalize((viewMatrix * vec4(normalize(vNorm) + empuje * cerca, 0.)).xyz); normal = dot(nn, normal) < -.2 ? -nn : nn; }
      #endif`);
  };
  tierras.push(m); return m;
}
