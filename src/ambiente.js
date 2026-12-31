// Luz, cielo y aire de cada lugar. El cielo se calcula una sola vez y se guarda en una textura: nubes detalladas sin costo por cuadro.
import * as THREE from 'three';

const dir = (x, y, z) => new THREE.Vector3(x, y, z).normalize();
// Colores del cielo en pantalla (0-1). nubes: cuánto cielo cubren; aire: distancia a la que todo se pierde en la bruma
export const LUGARES = {
  outback: { // Centro Rojo, última hora de la tarde
    sol: dir(-.62, .4, .7), luz: '#ffd3a0', fuerza: 4.3, cielo: '#a9c4ea', suelo: '#a4552f', ambiente: 1.5,
    horizonte: [.86, .74, .64], medio: [.47, .65, .84], cenit: [.13, .33, .63], nubes: .5, aire: 620, piso: '#a5502c', expo: 1,
  },
  canon: { // Gargantas del Pilbara, sol más bajo
    sol: dir(-.62, .36, .7), luz: '#ffc68a', fuerza: 4.5, cielo: '#b2c2e2', suelo: '#a8502c', ambiente: 1.6,
    horizonte: [.88, .72, .59], medio: [.5, .64, .81], cenit: [.15, .32, .6], nubes: .44, aire: 560, piso: '#9c4727', expo: 1.04,
  },
  bosque: { // Bosque de jarrah en las colinas de Perth, media mañana
    sol: dir(-.46, .66, .61), luz: '#ffedcf', fuerza: 4.1, cielo: '#b9d2ee', suelo: '#6a5a38', ambiente: 1.55,
    horizonte: [.8, .83, .82], medio: [.5, .69, .86], cenit: [.16, .39, .69], nubes: .56, aire: 420, piso: '#59552f', expo: 1.04,
  },
};
export const lugarDe = mapa => mapa.tema ?? (mapa.lados ? 'canon' : 'outback');

// Resplandor del sol en la bruma: lo usan igual el cielo y la niebla, así el horizonte no tiene costura
const S = dir(-.6, .2, .68), RESPLANDOR = `vec3 resplandor(vec3 n){ float a = max(dot(n, vec3(${[S.x, S.y, S.z].map(v => v.toFixed(4))})), 0.); a *= a; float b = a * a; return vec3(.16,.11,.04) * a + vec3(.14,.1,.05) * b * b; }`;
THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vAire;\n#endif';
THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\nvAire = transpose(mat3(viewMatrix)) * mvPosition.xyz;\n#endif';
THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG\nuniform vec3 fogColor; uniform float fogNear; uniform float fogFar; varying vec3 vAire;\n${RESPLANDOR}\n#endif`;
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
  { float ld = length(vAire), t = max(0., ld - fogNear) / fogFar, fa = 1. - exp(-t * t * 3.2 - t * .35); fa = max(fa, smoothstep(.86, 1., t));
    gl_FragColor.rgb = mix(gl_FragColor.rgb, min(vec3(1.), fogColor + resplandor(vAire / ld)), fa); }
#endif`;

const BAJO = -.12, ALTO = Math.PI / 2; // elevaciones que cubre la textura
export function crearCielo(render, l, ancho = 4096) {
  const rt = new THREE.WebGLRenderTarget(ancho, ancho / 4, { depthBuffer: false, wrapS: THREE.RepeatWrapping }), v = a => new THREE.Vector3(...a);
  const pinta = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, uniforms: { sol: { value: l.sol }, hor: { value: v(l.horizonte) }, med: { value: v(l.medio) }, cen: { value: v(l.cenit) }, cubre: { value: l.nubes } },
    vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `varying vec2 u; uniform vec3 sol, hor, med, cen; uniform float cubre; ${RESPLANDOR}
      float h(vec3 p){ p = fract(p * .3183 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float r(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
      float fbm(vec3 p){ float s = 0., a = .5; for (int i = 0; i < 7; i++) { s += a * r(p); p = p * 2.03 + 11.7; a *= .5; } return s; }
      float cumulo(vec2 q){ vec3 p = vec3(q, 3.1); return fbm(p + .55 * fbm(p * 1.7 + 4.)); }
      void main(){
        float e = mix(${BAJO.toFixed(4)}, ${ALTO.toFixed(4)}, u.y), az = (u.x - .5) * 6.2831853; vec3 n = vec3(sin(az) * cos(e), sin(e), cos(az) * cos(e)); float y = max(n.y, 0.);
        vec3 c = mix(hor, med, 1. - exp(-y * 6.5)); c = mix(c, cen, smoothstep(.08, .85, y)); float a = max(dot(n, sol), 0.);
        c += resplandor(n) * (1. - .5 * smoothstep(0., .5, y)) + vec3(.35,.28,.17) * pow(a, 40.) + vec3(.5,.45,.35) * pow(a, 420.);
        // Cirros altos, estirados por el viento
        vec2 q = n.xz / (y + .16); float ci = fbm(vec3(q.x * .55 + q.y * .3, q.y * 2.6 - q.x * .8, 8.)); ci = smoothstep(.46, .8, ci) * smoothstep(.05, .3, y); c = mix(c, vec3(.97,.95,.93), ci * .42);
        // Cúmulos: sombra por abajo y borde encendido hacia el sol
        vec2 k = n.xz / (y + .1) * .8; float lim = 1. - cubre, d = cumulo(k), m = smoothstep(lim, lim + .13, d) * smoothstep(.015, .11, y);
        float luz = clamp(.5 + (d - cumulo(k + sol.xz * .13)) * 4.2, 0., 1.); vec3 nu = mix(mix(hor, med, .55) * .8, vec3(1.,.965,.92), luz) + vec3(.2,.14,.06) * pow(a, 6.) * (1. - m * .6);
        c = mix(c, mix(nu, hor + resplandor(n), .75 * (1. - smoothstep(.02, .28, y))), m * .94);
        c = mix(c, vec3(1.,.985,.93), smoothstep(.99955, .99975, a) * (1. - m));
        gl_FragColor = vec4(min(c, vec3(1.)), 1.);
      }` });
  const e = new THREE.Scene(), t = render.getRenderTarget(); e.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), pinta)); e.children[0].frustumCulled = false;
  render.setRenderTarget(rt); render.render(e, new THREE.Camera()); render.setRenderTarget(t); pinta.dispose();
  const domo = lineal => new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false, uniforms: { t: { value: rt.texture } },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 d; uniform sampler2D t; void main(){ vec3 n = normalize(d); vec4 c = texture2D(t, vec2(atan(n.x, n.z) / 6.2831853 + .5, (asin(clamp(n.y, -1., 1.)) - (${BAJO.toFixed(4)})) / ${(ALTO - BAJO).toFixed(4)}));
      ${lineal ? 'c.rgb = pow(c.rgb, vec3(2.2)) * 1.25;' : 'c.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.99, 78.23))) * 43758.5) - .5) / 255.;'} gl_FragColor = vec4(c.rgb, 1.); }` }));
  return { domo: domo(false), lineal: domo(true) };
}
// Mapa de reflejos (carro y agua): el mismo cielo, un sol fuerte y el suelo del lugar
export function crearReflejos(render, l, cielo) {
  const e = new THREE.Scene(), g = new THREE.PMREMGenerator(render), tono = render.toneMapping; render.toneMapping = THREE.NoToneMapping;
  const suelo = new THREE.Mesh(new THREE.CircleGeometry(850, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: l.piso, fog: false })); suelo.position.y = -14;
  const sol = new THREE.Mesh(new THREE.SphereGeometry(48, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 6, 4.4), fog: false })); sol.position.copy(l.sol).multiplyScalar(700);
  e.add(cielo.lineal, suelo, sol); const t = g.fromScene(e, .008, 1, 1000).texture; g.dispose(); render.toneMapping = tono; return t;
}
