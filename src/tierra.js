// Material de tierra: ruido procedural en el sombreador. Cambia color y relieve aparente, nunca la geometría
// (la física y los tiempos no se enteran). Con DETALLE = 1 agrega grano fino y relieve de surcos y piedras.
import * as THREE from 'three';
const RUIDO = `
  varying vec3 vMundo; varying vec2 vVia;
  float azar(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float ruido(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(azar(i), azar(i+vec2(1,0)), f.x), mix(azar(i+vec2(0,1)), azar(i+vec2(1,1)), f.x), f.y); }
  float relieve;`;
export const tierras = [];
export function materialTierra(camino = false) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: camino ? THREE.DoubleSide : THREE.FrontSide }); m.defines = { DETALLE: 1 };
  if (camino) { m.shadowSide = THREE.FrontSide; m.defines.CAMINO = 1; } // solo dan sombra las paredes que tapan el sol
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMundo; varying vec2 vVia;\n#ifdef CAMINO\nattribute vec2 via;\n#endif')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMundo = position;\n#ifdef CAMINO\nvVia = via;\n#else\nvVia = vec2(99., 0.);\n#endif');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>' + RUIDO).replace('#include <color_fragment>', `#include <color_fragment>
      vec2 p = vMundo.xz + vMundo.y * vec2(.83, .61); float lejos = length(vViewPosition), cerca = 1. - smoothstep(12., 60., lejos), a = abs(vVia.x);
      float manchas = ruido(p * .06) * .6 + ruido(p * .21 + 7.) * .4, medio = ruido(p * .9 + 3.);
      float plano = 1. - smoothstep(4.4, 5.2, a) * step(a, 50.); relieve = 0.;
      #ifndef CAMINO
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.56, .2, .075), .3 + .45 * smoothstep(.45, .75, manchas));   // parches ocres
      #else
        diffuseColor.rgb = mix(mix(diffuseColor.rgb, vec3(.5, .17, .07), .28), diffuseColor.rgb, plano);
      #endif
      float capas = ruido(vec2(vMundo.y * 2.6 + medio * .7, (p.x + p.y) * .05));                                  // vetas en las paredes
      diffuseColor.rgb *= mix(.72 + .5 * capas, .84 + .3 * manchas, plano) * (.92 + .16 * medio);
      #ifdef CAMINO
        float s = vVia.y, d = vVia.x + (ruido(vec2(s * .035, 1.)) - .5) * 1.1, pista = 1. - smoothstep(2.6, 3.8, a);
        float r1 = 1. - smoothstep(.12, .34, abs(abs(d) - .8)), r2 = 1. - smoothstep(.08, .3, abs(abs(d + .35) - 1.35 - ruido(vec2(s * .05, 5.)) * .4));
        float surco = max(r1, r2 * .6) * pista * (.55 + .45 * ruido(vec2(s * .22, d * .6)));
        float rayas = ruido(vec2(vVia.x * 7., s * .18)) * pista;                                                    // arrastre a lo largo
        diffuseColor.rgb *= (1. - .3 * surco) * (.93 + .14 * rayas);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62, .3, .13), .3 * plano * smoothstep(.55, .9, 1. - surco) * ruido(p * .4 + 11.)); // polvo suelto claro
        relieve -= surco * .05;
      #endif
      #if DETALLE
        float grano = ruido(p * 7.), piedra = smoothstep(.68, .98, ruido(p * 4.1 + 20.) * .7 + ruido(p * 9.7) * .3) * plano;
        diffuseColor.rgb *= 1. + cerca * ((grano - .5) * .2 + (ruido(p * 21.) - .5) * .14 - piedra * .16);
        relieve += cerca * (grano * .012 + piedra * .022);
      #endif`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      #if DETALLE
        { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), R1 = cross(sy, normal), R2 = cross(normal, sx); float det = dot(sx, R1) * faceDirection;
          normal = normalize(abs(det) * normal - sign(det) * (dFdx(relieve) * R1 + dFdy(relieve) * R2) * cerca); }
      #endif`);
  };
  tierras.push(m); return m;
}
