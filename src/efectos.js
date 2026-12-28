// Polvo de las llantas y marcas en la tierra.
import * as THREE from 'three';
import { alturaSuelo } from './pista.js';

export class Polvo {
  constructor(escena, n = 260) {
    this.n = n; this.i = 0; this.p = Array.from({ length: n }, () => ({ v: 0, d: 1 }));
    const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3).fill(-999), 3)); g.setAttribute('dato', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { alto: { value: 600 } },
      vertexShader: 'attribute vec2 dato; varying float a; varying float dist; uniform float alto; void main(){ vec4 p = modelViewMatrix*vec4(position,1.); a = dato.y; dist = -p.z; gl_Position = projectionMatrix*p; gl_PointSize = min(dato.x*alto*projectionMatrix[1][1]*.5/max(.5,-p.z), alto*.42); }',
      fragmentShader: `varying float a; varying float dist; void main(){ vec2 q = gl_PointCoord-.5; float r = length(q); if(r>.5) discard; float s = smoothstep(.5,.2,r); vec3 c = mix(vec3(.62,.2,.075), vec3(.9,.46,.22), clamp(.5-q.y*1.1,0.,1.)); gl_FragColor = vec4(c, a*s*smoothstep(1.,4.,dist)); 
        #include <colorspace_fragment>
      }` });
    this.m = new THREE.Points(g, this.mat); this.m.frustumCulled = false; this.m.renderOrder = 5; escena.add(this.m);
  }
  soltar(x, y, z, vx, vy, vz, tam, alfa, dura) { const p = this.p[this.i = (this.i + 1) % this.n]; Object.assign(p, { x, y, z, vx, vy, vz, tam, alfa, v: dura, d: dura }); }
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
