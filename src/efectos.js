// Polvo de las llantas y marcas en la tierra.
const POLVO = { base: [[.5, .2, .08], [.95, .56, .29]], bosque: [[.46, .33, .16], [.92, .77, .5]] }; // sombra y luz según el tema del mapa
import * as THREE from 'three';
import { alturaSuelo } from './pista.js';

export class Polvo {
  tema(t) { const [o, c] = POLVO[t] ?? POLVO.base, u = this.mat.uniforms; u.oscuro.value.set(...o); u.claro.value.set(...c); }
  constructor(escena, n = 260) {
    this.n = n; this.i = 0; this.p = Array.from({ length: n }, () => ({ v: 0, d: 1 }));
    const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3).fill(-999), 3)); g.setAttribute('dato', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); this.max = n; const az = new Float32Array(n); for (let i = 0; i < n; i++) az[i] = Math.random(); g.setAttribute('azar', new THREE.BufferAttribute(az, 1));
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { alto: { value: 600 }, oscuro: { value: new THREE.Vector3(...POLVO.base[0]) }, claro: { value: new THREE.Vector3(...POLVO.base[1]) } },
      vertexShader: 'attribute vec2 dato; attribute float azar; varying float z; varying float a; varying float dist; uniform float alto; void main(){ vec4 p = modelViewMatrix*vec4(position,1.); a = dato.y; z = azar; dist = -p.z; gl_Position = projectionMatrix*p; gl_PointSize = min(dato.x*alto*projectionMatrix[1][1]*.5/max(.5,-p.z), alto*.42); }',
      fragmentShader: `uniform vec3 oscuro; uniform vec3 claro; varying float a; varying float dist; varying float z;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.99,78.23)))*43758.5); } float ru(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){ vec2 q = gl_PointCoord-.5; float r = length(q); if(r>.5) discard; float g = z*6.28; vec2 w = mat2(cos(g),-sin(g),sin(g),cos(g))*q; float nu = ru(w*5.+z*40.)*.65+ru(w*11.+z*17.)*.35; float s = smoothstep(.5,.12,r+(nu-.5)*.34); vec3 c = mix(oscuro, claro, clamp(.5-q.y*1.1+(nu-.5)*.7,0.,1.)); gl_FragColor = vec4(c, a*s*smoothstep(1.,4.,dist)); 
        #include <colorspace_fragment>
      }` });
    this.m = new THREE.Points(g, this.mat); this.m.frustumCulled = false; this.m.renderOrder = 5; escena.add(this.m);
  }
  soltar(x, y, z, vx, vy, vz, tam, alfa, dura) { const p = this.p[this.i = (this.i + 1) % this.max]; Object.assign(p, { x, y, z, vx, vy, vz, tam, alfa, v: dura, d: dura }); }
  actualizar(dt) {
    const a = this.g.attributes.position.array, b = this.g.attributes.dato.array;
    for (let i = 0; i < this.n; i++) {
      const p = this.p[i]; if (p.v <= 0) { b[i * 2 + 1] = 0; b[i * 2] = 0; continue; }
      p.v -= dt; const k = Math.exp(-1.8 * dt); p.vx *= k; p.vz *= k; p.vy = p.vy * k + .25 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const u = 1 - Math.max(0, p.v) / p.d;
      a[i * 3] = p.x; a[i * 3 + 1] = p.y; a[i * 3 + 2] = p.z; b[i * 2] = p.tam * (.45 + 1.9 * Math.sqrt(u)); b[i * 2 + 1] = p.alfa * Math.min(1, u * 9) * (1 - u) ** 1.3;
    }
    this.g.attributes.position.needsUpdate = this.g.attributes.dato.needsUpdate = true;
  }
  limpiar() { for (const p of this.p) p.v = 0; }
}

// Piedritas: cubitos con gravedad que rebotan una vez en el suelo
export class Piedras {
  constructor(escena, n = 130) {
    this.n = this.max = n; this.i = 0; this.p = Array.from({ length: n }, () => ({ v: 0 })); this.o = new THREE.Object3D();
    this.m = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.8, 0), new THREE.MeshLambertMaterial({ flatShading: true }), n); this.m.frustumCulled = false; this.o.scale.setScalar(0); this.o.updateMatrix(); const c = new THREE.Color();
    for (let i = 0; i < n; i++) { this.m.setMatrixAt(i, this.o.matrix); this.m.setColorAt(i, c.set(['#8f4a2c', '#b3653a', '#6e3a26', '#c98a58'][i % 4])); } escena.add(this.m);
  }
  soltar(x, y, z, vx, vy, vz) { const p = this.p[this.i = (this.i + 1) % this.max]; Object.assign(p, { x, y, z, vx, vy, vz, v: 1.3, t: .022 + Math.random() ** 2 * .055, g: Math.random() * 6, w: 8 + Math.random() * 14, b: 0 }); }
  actualizar(dt) {
    let vivas = false; const o = this.o;
    for (let i = 0; i < this.n; i++) {
      const p = this.p[i]; if (p.v <= 0) { if (!p.fin) { p.fin = true; o.scale.setScalar(0); o.updateMatrix(); this.m.setMatrixAt(i, o.matrix); vivas = true; } continue; }
      p.fin = false; vivas = true; p.v -= dt; p.vy -= 11 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.g += p.w * dt;
      if (p.vy < 0) { const y = alturaSuelo(p.x, p.z) + p.t; if (p.y < y) { p.y = y; if (p.b++) p.vx = p.vy = p.vz = p.w = 0; else { p.vy *= -.35; p.vx *= .55; p.vz *= .55; } } }
      o.position.set(p.x, p.y, p.z); o.rotation.set(p.g, p.g * .7, 0); o.scale.setScalar(p.t * Math.min(1, p.v * 4)); o.updateMatrix(); this.m.setMatrixAt(i, o.matrix);
    }
    if (vivas) this.m.instanceMatrix.needsUpdate = true; this.m.visible = vivas;
  }
  limpiar() { for (const p of this.p) p.v = 0; }
}

// Salpicaduras de agua lodosa al cruzar charcos
export class Agua {
  constructor(escena, n = 180) {
    this.n = this.max = n; this.i = 0; this.p = Array.from({ length: n }, () => ({ v: 0, d: 1 }));
    const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3).fill(-999), 3)); g.setAttribute('dato', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); const az = new Float32Array(n); for (let i = 0; i < n; i++) az[i] = Math.random(); g.setAttribute('azar', new THREE.BufferAttribute(az, 1));
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { alto: { value: 600 } },
      vertexShader: 'attribute vec2 dato; attribute float azar; varying float z; varying float a; varying float dist; uniform float alto; void main(){ vec4 p = modelViewMatrix*vec4(position,1.); a = dato.y; z = azar; dist = -p.z; gl_Position = projectionMatrix*p; gl_PointSize = min(dato.x*alto*projectionMatrix[1][1]*.5/max(.5,-p.z), alto*.36); }',
      fragmentShader: `varying float a; varying float dist; varying float z;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.99,78.23)))*43758.5); } float ru(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){ vec2 q = gl_PointCoord-.5; float r = length(q); if(r>.5) discard; float nu = ru(q*7.+z*31.)*.65+ru(q*15.+z*13.)*.35; float s = smoothstep(.5,.08,r+(nu-.5)*.38); vec3 c = mix(vec3(.52,.38,.20), vec3(.93,.90,.82), clamp(.55-q.y*1.2+(nu-.4)*.6,0.,1.)); gl_FragColor = vec4(c, a*s*smoothstep(.8,3.2,dist));
        #include <colorspace_fragment>
      }` });
    this.m = new THREE.Points(g, this.mat); this.m.frustumCulled = false; this.m.renderOrder = 6; escena.add(this.m);
  }
  soltar(x, y, z, vx, vy, vz, tam, alfa, dura) { const p = this.p[this.i = (this.i + 1) % this.max]; Object.assign(p, { x, y, z, vx, vy, vz, tam, alfa, v: dura, d: dura }); }
  actualizar(dt) {
    const a = this.g.attributes.position.array, b = this.g.attributes.dato.array;
    for (let i = 0; i < this.n; i++) {
      const p = this.p[i]; if (p.v <= 0) { b[i * 2 + 1] = 0; b[i * 2] = 0; continue; }
      p.v -= dt; const k = Math.exp(-2.2 * dt); p.vx *= k; p.vz *= k; p.vy -= 8.5 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const u = 1 - Math.max(0, p.v) / p.d;
      a[i * 3] = p.x; a[i * 3 + 1] = p.y; a[i * 3 + 2] = p.z; b[i * 2] = p.tam * (.55 + 1.45 * Math.sqrt(u)); b[i * 2 + 1] = p.alfa * Math.min(1, u * 12) * (1 - u) ** 1.25;
    }
    this.g.attributes.position.needsUpdate = this.g.attributes.dato.needsUpdate = true;
  }
  limpiar() { for (const p of this.p) p.v = 0; }
}

export class Marcas { // tiras en anillo, una por llanta trasera
  constructor(escena, n = 900) {
    this.n = n; this.i = 0; this.ult = [null, null];
    const g = this.g = new THREE.BufferGeometry(); this.pos = new THREE.BufferAttribute(new Float32Array(n * 12), 3); this.col = new THREE.BufferAttribute(new Float32Array(n * 16), 4); this.pos.setUsage(THREE.DynamicDrawUsage); this.col.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.pos); g.setAttribute('color', this.col); const ix = []; for (let i = 0; i < n; i++) { const k = i * 4; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } g.setIndex(ix);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); m.frustumCulled = false; m.renderOrder = 1; escena.add(m);
  }
  poner(l, x, z, alfa) { // l = 0/1 llanta; alfa 0 corta la marca
    const u = this.ult[l]; if (alfa <= 0) { this.ult[l] = null; return; }
    if (!u) { this.ult[l] = { x, z, a: 0 }; return; }
    const dx = x - u.x, dz = z - u.z, d = Math.hypot(dx, dz); if (d < .45) return; if (d > 5) { this.ult[l] = null; return; }
    const nx = -dz / d * .12, nz = dx / d * .12, ax = u.nx ?? nx, az = u.nz ?? nz, k = this.i = (this.i + 1) % this.n, P = this.pos.array, C = this.col.array;
    [[u.x + ax, u.z + az, u.a], [u.x - ax, u.z - az, u.a], [x + nx, z + nz, alfa], [x - nx, z - nz, alfa]].forEach(([a, b, c], j) => { const o = k * 12 + j * 3, q = k * 16 + j * 4; P[o] = a; P[o + 1] = alturaSuelo(a, b) + .03; P[o + 2] = b; C[q] = .13; C[q + 1] = .025; C[q + 2] = .012; C[q + 3] = c; });
    this.pos.clearUpdateRanges(); this.col.clearUpdateRanges(); this.pos.needsUpdate = this.col.needsUpdate = true; this.ult[l] = { x, z, a: alfa, nx, nz };
  }
  limpiar() { this.col.array.fill(0); this.col.needsUpdate = true; this.ult = [null, null]; }
}
