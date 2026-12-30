import * as THREE from 'three';
import type { Taker } from '../lib/insights';
import { numberShape } from './glyphs';
import { FRAGMENT, PROJECT, ROTATE, random, rgb } from './shading';
import { buildWorker, outfitFor } from './voxels';

export interface Subject {
  id: string;
  value: number;
  taker: Taker;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

const INK: Record<Taker, number> = { ai: 0x11243b, robot: 0xd2402a, none: 0x0b7353 };
/** Cubes for a zero, which cannot be made out of the worker because nothing is missing. */
const SPARE = 1500;
const TILT = 0.24;
const TURN = -0.5;
const FACING = 0.5;

const VERTEX = /* glsl */ `
attribute vec3 aFrom;attribute vec3 aTo;attribute vec3 aColor;attribute vec4 aMove;attribute vec2 aSize;
uniform float uT,uYaw,uNumYaw,uLift,uShadow,uFloor;uniform vec3 uInk;
varying vec3 vColor;varying vec3 vNormal;varying vec2 vUv2;
${ROTATE}${PROJECT}
void main(){
  float t=aMove.x<0.?0.:clamp((uT*1.6-aMove.x*.9)/.7,0.,1.);
  float e=t*t*(3.-2.*t),hop=sin(e*3.14159);
  vec3 center=mix(rotY(uYaw)*aFrom+vec3(0.,uLift,0.),aTo,e);
  center+=hop*vec3((aMove.y-.5)*26.,10.+aMove.z*34.,(aMove.w-.3)*44.);
  mat3 spin=rotY(mix(uYaw,uNumYaw,e)+hop*(aMove.y-.5)*8.)*rotX(hop*(aMove.z-.5)*8.);
  vec3 world=center+spin*(position*mix(aSize.x,aSize.y,e));
  if(uShadow>.5){world.y-=uFloor;world=onFloor(world);world.y+=uFloor;}
  vColor=mix(aColor,uInk,smoothstep(.1,.75,e));vNormal=spin*normal;vUv2=uv;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(world,1.);
}`;

/** The worker whose missing share stands next to them as a number. */
export class FigureScene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera();
  private uniforms = {
    uT: { value: 0 },
    uYaw: { value: FACING },
    uNumYaw: { value: 0 },
    uLift: { value: 0 },
    uFloor: { value: 0 },
    uInk: { value: new THREE.Color() },
    uShade: { value: new THREE.Color(0xbfd0dc) },
  };
  private mesh: THREE.Mesh | null = null;
  private shadow: THREE.Mesh | null = null;
  private materials: THREE.ShaderMaterial[];
  private subject: Subject | null = null;
  private frame = 0;
  private size = { width: 1, height: 1 };
  private rect: Rect = { x: 0, y: 0, width: 1, height: 1 };
  private stacked = false;
  private number = { width: 0, height: 0 };

  constructor(private canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    const make = (shadow: number) =>
      new THREE.ShaderMaterial({
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        uniforms: { ...this.uniforms, uShadow: { value: shadow } },
      });
    this.materials = [make(1), make(0)];
  }

  /** Lays the scene out for a canvas of this size, fitting everything inside the free rectangle. */
  resize(width: number, height: number, rect: Rect) {
    this.size = { width, height };
    this.rect = rect;
    const stacked = rect.width < rect.height * 1.15;
    const changed = stacked !== this.stacked;
    this.stacked = stacked;
    if (changed && this.subject) this.build(this.subject);
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.setSize(width, height, false);
    this.fit(width, height, rect);
    this.draw();
  }

  /** Swaps the worker. If one is already standing, their cubes come home first. */
  async show(subject: Subject, animate: boolean) {
    if (this.subject && animate && this.uniforms.uT.value > 0) {
      if (!(await this.play(0, 650))) return;
    }
    this.subject = subject;
    this.build(subject);
    this.fit(this.size.width, this.size.height, this.rect);
    this.uniforms.uT.value = 0;
    this.draw();
    await this.play(1, animate ? 2600 : 0);
  }

  turn(delta: number) {
    this.uniforms.uYaw.value += delta;
    this.draw();
  }

  /** Renders the finished scene at another size and hands the pixels to the callback. */
  snapshot(width: number, height: number, rect: Rect, use: (canvas: HTMLCanvasElement) => void) {
    if (!this.subject) return;
    const before = { t: this.uniforms.uT.value, yaw: this.uniforms.uYaw.value, stacked: this.stacked };
    this.stacked = false;
    this.build(this.subject);
    this.uniforms.uT.value = 1;
    this.uniforms.uYaw.value = FACING;
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(width, height, false);
    this.fit(width, height, rect);
    this.draw();
    use(this.canvas);
    this.stacked = before.stacked;
    this.build(this.subject);
    this.uniforms.uT.value = before.t;
    this.uniforms.uYaw.value = before.yaw;
    this.resize(this.size.width, this.size.height, this.rect);
  }

  dispose() {
    cancelAnimationFrame(this.frame);
    this.mesh?.geometry.dispose();
    this.materials.forEach((m) => m.dispose());
    this.renderer.dispose();
  }

  private build({ id, value, taker }: Subject) {
    const seed = [...id].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) >>> 0;
    const rnd = random(seed);
    const body = buildWorker(outfitFor(id), seed);
    const total = body.count + SPARE;
    const from = new Float32Array(total * 3);
    const to = new Float32Array(total * 3);
    const color = new Float32Array(total * 3);
    const move = new Float32Array(total * 4).fill(-1);
    const size = new Float32Array(total * 2);

    from.set(body.pos);
    for (let i = 0; i < body.count; i++) {
      color.set(rgb(body.color[i]), i * 3);
      size[i * 2] = 0.96;
    }

    // Exactly this share of the worker leaves, starting at the side the number stands on.
    const rounded = Math.round(value);
    const gone = taker === 'none' ? SPARE : Math.max(60, Math.round((body.count * rounded) / 100));
    const ids =
      taker === 'none'
        ? Array.from({ length: SPARE }, (_, i) => body.count + i)
        : erosion(body.pos, body.count, rnd).slice(0, gone);

    const shape = numberShape(`${rounded}%`, gone, this.stacked ? 30 : 44);
    this.number = { width: shape.width, height: shape.height };
    const yaw = this.stacked ? 0 : TURN * 0.35;
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    const left = this.stacked ? -shape.width / 2 : 26;
    const depth = this.stacked ? 14 : 4;
    // Fill the number roughly from the worker outwards.
    const spots = shape.points
      .map((p) => ({ p, order: p[0] * 0.5 - p[1] * 0.2 + rnd() * 18 }))
      .sort((a, b) => a.order - b.order);

    ids.forEach((cube, n) => {
      const spot = spots[n]?.p;
      let x: number, y: number, z: number;
      let scale = shape.cell * 0.97;
      if (spot) [x, y, z] = spot;
      else {
        // Leftovers that do not fit the grid lie on the floor in front of the number.
        scale = 0.96;
        x = rnd() * shape.width;
        y = 0.5;
        z = 5 + rnd() ** 2 * 16;
      }
      to.set([left + x * cos + z * sin, y, depth - x * sin + z * cos], cube * 3);
      move.set([n / ids.length, rnd(), rnd(), rnd()], cube * 4);
      size[cube * 2 + 1] = scale;
      if (cube >= body.count) from.set([(rnd() - 0.5) * 20, 1, (rnd() - 0.5) * 12], cube * 3);
    });

    const cube = new THREE.BoxGeometry(1, 1, 1);
    const g = new THREE.InstancedBufferGeometry();
    g.index = cube.index;
    for (const name of ['position', 'normal', 'uv']) g.setAttribute(name, cube.getAttribute(name));
    g.setAttribute('aFrom', new THREE.InstancedBufferAttribute(from, 3));
    g.setAttribute('aTo', new THREE.InstancedBufferAttribute(to, 3));
    g.setAttribute('aColor', new THREE.InstancedBufferAttribute(color, 3));
    g.setAttribute('aMove', new THREE.InstancedBufferAttribute(move, 4));
    g.setAttribute('aSize', new THREE.InstancedBufferAttribute(size, 2));
    g.instanceCount = total;

    if (this.mesh && this.shadow) {
      this.scene.remove(this.mesh, this.shadow);
      this.mesh.geometry.dispose();
    }
    this.shadow = new THREE.Mesh(g, this.materials[0]);
    this.mesh = new THREE.Mesh(g, this.materials[1]);
    for (const m of [this.shadow, this.mesh]) m.frustumCulled = false;
    this.scene.add(this.shadow, this.mesh);

    this.uniforms.uNumYaw.value = yaw;
    this.uniforms.uInk.value.set(INK[taker]);
  }

  /** On narrow screens the worker stands behind and above the number. */
  private lift() {
    return this.stacked ? this.number.height + 6 : 0;
  }

  private fit(width: number, height: number, rect: Rect) {
    const lift = this.lift();
    this.uniforms.uLift.value = lift;
    const n = this.number;
    const box = this.stacked
      ? { left: -Math.max(34, n.width / 2 + 4), right: Math.max(40, n.width / 2 + 8), low: -10, high: lift + 74 }
      : { left: -24, right: 26 + n.width + 26, low: -8, high: 80 };
    const w = box.right - box.left;
    const h = (box.high - box.low) * Math.cos(TILT);
    const scale = Math.min(rect.width / w, rect.height / h);
    const cx = (box.left + box.right) / 2;
    const cy = ((box.low + box.high) / 2) * Math.cos(TILT);
    const px = rect.x + rect.width / 2;
    const py = rect.y + rect.height / 2;
    this.camera.left = cx - px / scale;
    this.camera.right = cx + (width - px) / scale;
    this.camera.top = cy + py / scale;
    this.camera.bottom = cy - (height - py) / scale;
    this.camera.near = 1;
    this.camera.far = 1200;
    this.camera.position.set(0, Math.sin(TILT) * 500, Math.cos(TILT) * 500);
    this.camera.lookAt(0, 0, 0);
    this.camera.updateProjectionMatrix();
  }

  private draw() {
    this.renderer.render(this.scene, this.camera);
  }

  /** Resolves true when it reached the end, false when another animation took over. */
  private play(to: number, ms: number): Promise<boolean> {
    cancelAnimationFrame(this.frame);
    const from = this.uniforms.uT.value;
    if (ms === 0) {
      this.uniforms.uT.value = to;
      this.draw();
      return Promise.resolve(true);
    }
    const run = ++this.runs;
    return new Promise((resolve) => {
      const start = performance.now();
      const step = (now: number) => {
        if (run !== this.runs) return resolve(false);
        const t = Math.min(1, Math.max(0, (now - start) / ms));
        this.uniforms.uT.value = from + (to - from) * t;
        this.draw();
        if (t < 1) this.frame = requestAnimationFrame(step);
        else resolve(true);
      };
      this.frame = requestAnimationFrame(step);
    });
  }
  private runs = 0;
}

/** Order in which cubes leave: from the number's side inwards, with a ragged edge, the face last. */
function erosion(pos: Float32Array, count: number, rnd: () => number): Uint32Array {
  const cost = new Float32Array(count);
  const bumps = Array.from({ length: 14 }, () => [
    (rnd() - 0.5) * 40, rnd() * 70, (rnd() - 0.5) * 24, 5 + rnd() * 8, (rnd() - 0.5) * 26,
  ]);
  for (let i = 0; i < count; i++) {
    const x = pos[i * 3];
    const y = pos[i * 3 + 1];
    const z = pos[i * 3 + 2];
    let c = -x * 1.1 + z * 0.35 + rnd() * 5 + (y > 45 ? 14 : 0) + (y < 5 ? 6 : 0);
    for (const [bx, by, bz, r, power] of bumps) {
      const d = (x - bx) ** 2 + (y - by) ** 2 + (z - bz) ** 2;
      c += power * Math.exp(-d / (r * r * 2));
    }
    cost[i] = c;
  }
  return new Uint32Array(count).map((_, i) => i).sort((a, b) => cost[a] - cost[b]);
}
