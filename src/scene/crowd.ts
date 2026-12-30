import * as THREE from 'three';
import { FRAGMENT, PROJECT, ROTATE, random, rgb } from './shading';
import { OUTFITS, buildWorker, shrink } from './voxels';

const COLS = 14;
const ROWS = 13;
const GAP_X = 21;
const GAP_Z = 25;
const WIDE = COLS * GAP_X;
const DEEP = ROWS * GAP_Z;
const TILT = 0.62;
const WORKERS = COLS * ROWS;
const REACH = 22;
const DRIFT = 1.6;

const VERTEX = /* glsl */ `
attribute vec3 aLocal;attribute vec3 aColor;attribute vec4 aRandom;attribute vec3 aHome;
uniform float uTime,uShadow,uAll;uniform vec4 uGone[${Math.ceil(WORKERS / 4)}];
varying vec3 vColor;varying vec3 vNormal;varying vec2 vUv2;
${ROTATE}${PROJECT}
void main(){
  int id=int(aHome.z+.5);
  float gone=max(uGone[id/4][id%4],uAll);
  float t=clamp(gone*1.5-aRandom.w*.5,0.,1.);
  float e=t*t*(3.-2.*t);
  vec3 home=vec3(mod(aHome.x+uTime*${DRIFT.toFixed(2)},${WIDE.toFixed(1)})-${(WIDE / 2).toFixed(1)},0.,aHome.y);
  vec3 p=rotY(.62)*aLocal;
  vec3 away=vec3((aRandom.x-.5)*20.,0.,(aRandom.y-.5)*20.);
  p=mix(p,vec3(p.x+away.x,.35,p.z+away.z),e);
  p.y+=sin(e*3.14159)*(5.+aRandom.z*9.);
  mat3 spin=rotY(.62+e*aRandom.x*7.)*rotX(e*aRandom.y*6.*(1.-e));
  vec3 world=home+p+spin*(position*mix(.98,.62,e));
  if(uShadow>.5)world=onFloor(world);
  vColor=aColor;vNormal=spin*normal;vUv2=uv;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(world,1.);
}`;

/** Rows of workers behind the search box. They fall apart near the pointer and come back later. */
export class CrowdScene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera();
  private gone = new Float32Array(Math.ceil(WORKERS / 4) * 4);
  private uniforms = {
    uTime: { value: 0 },
    uAll: { value: 0 },
    uGone: { value: Array.from({ length: Math.ceil(WORKERS / 4) }, () => new THREE.Vector4(0, 0, 0, 0)) },
    uShade: { value: new THREE.Color(0xc6d6e1) },
  };
  private homes: [number, number][] = [];
  private pointer: [number, number] | null = null;
  private scale = 6;
  private size = { width: 1, height: 1 };
  private frame = 0;
  private last = 0;
  private picked = -1;
  private pickedUntil = 0;
  private rnd = random(29);

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.build();
  }

  resize(width: number, height: number) {
    this.size = { width, height };
    // Never zoom out so far that the edge of the crowd shows.
    this.scale = Math.max(width < 700 ? 4.6 : 5.6, width / (WIDE - GAP_X * 2), (height / (DEEP - GAP_Z * 2)) / Math.sin(TILT));
    const c = this.camera;
    c.left = -width / 2 / this.scale;
    c.right = width / 2 / this.scale;
    c.top = height / 2 / this.scale;
    c.bottom = -height / 2 / this.scale;
    c.near = 1;
    c.far = 1600;
    c.position.set(0, Math.sin(TILT) * 700, Math.cos(TILT) * 700);
    c.lookAt(0, 0, 0);
    c.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.setSize(width, height, false);
    this.draw();
  }

  /** Pointer in canvas pixels, or null when it leaves. */
  point(at: [number, number] | null) {
    this.pointer = at;
  }

  start() {
    if (this.frame) return;
    this.last = performance.now();
    const step = (now: number) => {
      this.frame = requestAnimationFrame(step);
      this.advance(Math.min(0.05, (now - this.last) / 1000), now);
      this.last = now;
      this.draw();
    };
    this.frame = requestAnimationFrame(step);
  }

  stop() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  /** Everyone falls apart at once: the way out to a result. */
  collapse(ms = 620): Promise<void> {
    this.stop();
    return new Promise((resolve) => {
      const start = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, Math.max(0, (now - start) / ms));
        this.uniforms.uAll.value = t;
        this.draw();
        if (t < 1) this.frame = requestAnimationFrame(step);
        else resolve();
      };
      this.frame = requestAnimationFrame(step);
    });
  }

  dispose() {
    this.stop();
    this.scene.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        (o.material as THREE.Material).dispose();
      }
    });
    this.renderer.dispose();
  }

  private advance(dt: number, now: number) {
    this.uniforms.uTime.value += dt;
    // With nobody pointing, someone is picked off now and then, so phones see the idea too.
    if (now > this.pickedUntil) {
      this.picked = this.picked < 0 ? Math.floor(this.rnd() * WORKERS) : -1;
      this.pickedUntil = now + (this.picked < 0 ? 500 : 1100);
    }
    const ground = this.pointer && this.toGround(this.pointer);
    for (let i = 0; i < WORKERS; i++) {
      let want = i === this.picked ? 1 : 0;
      if (ground) {
        const x = ((this.homes[i][0] + this.uniforms.uTime.value * DRIFT) % WIDE) - WIDE / 2;
        const d = Math.hypot(x - ground[0], (this.homes[i][1] - ground[1]) * 0.8);
        want = Math.max(want, Math.min(1, Math.max(0, (REACH - d) / (REACH * 0.45))));
      }
      const have = this.gone[i];
      this.gone[i] = want > have ? Math.min(want, have + dt * 3.4) : Math.max(want, have - dt * 0.75);
      this.uniforms.uGone.value[i >> 2].setComponent(i & 3, this.gone[i]);
    }
  }

  /** Where the pointer lands on the plane at chest height. */
  private toGround([px, py]: [number, number]): [number, number] {
    const x = (px - this.size.width / 2) / this.scale;
    const y = (this.size.height / 2 - py) / this.scale;
    return [x, (7 * Math.cos(TILT) - y) / Math.sin(TILT)];
  }

  private draw() {
    this.renderer.render(this.scene, this.camera);
  }

  private build() {
    const variants = OUTFITS.flatMap((o, i) => [buildWorker(o, i * 7 + 3), buildWorker(o, i * 11 + 8)]).map((v) => shrink(v, 4));
    const local: number[] = [];
    const color: number[] = [];
    const home: number[] = [];
    const rand: number[] = [];
    let last = -1;
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++) {
        const id = r * COLS + c;
        const x = c * GAP_X + (r % 2) * (GAP_X / 2);
        const z = (r - (ROWS - 1) / 2) * GAP_Z;
        this.homes.push([x, z]);
        let pick = Math.floor(this.rnd() * variants.length);
        if (pick === last) pick = (pick + 5) % variants.length;
        last = pick;
        const v = variants[pick];
        for (let i = 0; i < v.count; i++) {
          local.push(v.pos[i * 3], v.pos[i * 3 + 1], v.pos[i * 3 + 2]);
          color.push(...rgb(v.color[i]));
          home.push(x, z, id);
          rand.push(this.rnd(), this.rnd(), this.rnd(), this.rnd());
        }
      }
    const cube = new THREE.BoxGeometry(1, 1, 1);
    const g = new THREE.InstancedBufferGeometry();
    g.index = cube.index;
    for (const name of ['position', 'normal', 'uv']) g.setAttribute(name, cube.getAttribute(name));
    const add = (name: string, data: number[], n: number) =>
      g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(data), n));
    add('aLocal', local, 3);
    add('aColor', color, 3);
    add('aHome', home, 3);
    add('aRandom', rand, 4);
    g.instanceCount = local.length / 3;
    for (const shadow of [1, 0]) {
      const m = new THREE.Mesh(
        g,
        new THREE.ShaderMaterial({
          vertexShader: VERTEX,
          fragmentShader: FRAGMENT,
          uniforms: { ...this.uniforms, uShadow: { value: shadow } },
        }),
      );
      m.frustumCulled = false;
      this.scene.add(m);
    }
  }
}
