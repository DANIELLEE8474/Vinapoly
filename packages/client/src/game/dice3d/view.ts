// The 3D dice tray: a small three.js scene (a lacquer tray with a felt floor and two ivory dice) that
// plays back a recorded throw (physics.ts). Loaded lazily by Dice3D.tsx so the rest of the game
// starts without three.js; any failure here falls back to the 2D dice.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { FACE_VALUES, type Track } from './physics';

const PIPS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

function hashKeyHex(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** A die face drawn on a canvas: ivory ground, a thin lacquer/gold frame, red pips. */
function faceTexture(value: number, tint: string, seed: number): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(size * 0.38, size * 0.34, size * 0.08, size * 0.5, size * 0.5, size * 0.75);
  grad.addColorStop(0, '#fffdf6');
  grad.addColorStop(0.55, tint);
  grad.addColorStop(1, shadeHex(tint, -22));
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  // Speckle / ivory grain (deterministic from seed so a face looks the same every throw).
  let s = seed >>> 0;
  const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  g.globalAlpha = 0.05;
  for (let i = 0; i < 90; i++) {
    g.fillStyle = i % 2 ? '#8a5a2b' : '#ffffff';
    const r = 1 + rnd() * 3;
    g.beginPath();
    g.arc(rnd() * size, rnd() * size, r, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
  // Rounded frame.
  const inset = 13;
  g.strokeStyle = 'rgba(160, 112, 40, 0.55)';
  g.lineWidth = 5;
  roundRect(g, inset, inset, size - inset * 2, size - inset * 2, 26);
  g.stroke();
  // Pips.
  const pos = [0.22, 0.5, 0.78];
  for (const idx of PIPS[value] ?? [4]!) {
    const x = pos[idx % 3]! * size;
    const y = pos[Math.floor(idx / 3)]! * size;
    // Soft shadow under the pip.
    g.fillStyle = 'rgba(60, 20, 15, 0.22)';
    g.beginPath();
    g.arc(x + 3, y + 5, 24, 0, Math.PI * 2);
    g.fill();
    const pg = g.createRadialGradient(x - 8, y - 9, 3, x, y, 27);
    pg.addColorStop(0, '#d94a3a');
    pg.addColorStop(0.45, '#a51f1f');
    pg.addColorStop(1, '#6e1010');
    g.fillStyle = pg;
    g.beginPath();
    g.arc(x, y, 25, 0, Math.PI * 2);
    g.fill();
    // Highlight.
    g.fillStyle = 'rgba(255, 220, 200, 0.4)';
    g.beginPath();
    g.arc(x - 9, y - 10, 5, 0, Math.PI * 2);
    g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function shadeHex(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16);
  const clamp = (v: number) => Math.max(0, Math.min(255, v));
  const r = clamp((n >> 16) + amt);
  const g = clamp(((n >> 8) & 0xff) + amt);
  const b = clamp((n & 0xff) + amt);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

/** Deep red felt with a subtle weave and vignette, for the tray floor. */
function feltTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 288;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(w / 2, h / 2, 20, w / 2, h / 2, w * 0.62);
  grad.addColorStop(0, '#7e1d1d');
  grad.addColorStop(0.7, '#661414');
  grad.addColorStop(1, '#430c0c');
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
  let s = 12345;
  const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = i % 2 ? 'rgba(255, 210, 180, 0.05)' : 'rgba(0, 0, 0, 0.12)';
    g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd());
  }
  // Gold corner ornaments.
  g.strokeStyle = 'rgba(224, 174, 62, 0.35)';
  g.lineWidth = 3;
  for (const [cx, cy] of [
    [20, 20],
    [w - 20, 20],
    [20, h - 20],
    [w - 20, h - 20],
  ] as const) {
    g.beginPath();
    g.arc(cx, cy, 26, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.arc(cx, cy, 16, 0, Math.PI * 2);
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface PlayOpts {
  animate: boolean;
  onDone?: () => void;
}

/**
 * Owns one WebGL canvas. Create once and keep it for every roll (no shader recompiles between
 * throws); call play() with each throw's track.
 */
export class DiceStage {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(30, 16 / 7.6, 0.1, 60);
  private readonly meshes: THREE.Mesh[] = [];
  private readonly disposables: Array<{ dispose(): void }> = [];
  private track: Track | null = null;
  private raf = 0;
  private t0 = 0;
  private done: (() => void) | null = null;
  private readonly q0 = new THREE.Quaternion();
  private readonly q1 = new THREE.Quaternion();
  private disposed = false;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;

    const trayW = 5.2;
    const trayH = 2.9;

    // Lights: warm key light from the upper left (casts shadows), sky fill and a little rim.
    const hemi = new THREE.HemisphereLight(0xfff3df, 0x4a1c14, 1.15);
    const key = new THREE.DirectionalLight(0xfff1d8, 2.5);
    key.position.set(-2.6, 7.2, 4.2);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -4;
    key.shadow.camera.right = 4;
    key.shadow.camera.top = 3.2;
    key.shadow.camera.bottom = -3.2;
    key.shadow.camera.near = 0.5;
    key.shadow.camera.far = 20;
    key.shadow.bias = -0.0006;
    key.shadow.normalBias = 0.02;
    key.shadow.radius = 4;
    const fill = new THREE.DirectionalLight(0xffe7c8, 0.55);
    fill.position.set(3.2, 4, 2.5);
    this.scene.add(hemi, key, fill, key.target);
    key.target.position.set(0, 0, 0);

    // Tray: felt floor + lacquer walls with a gold cap.
    const felt = new THREE.MeshStandardMaterial({ map: feltTexture(), roughness: 0.96, metalness: 0 });
    const lacquer = new THREE.MeshStandardMaterial({ color: 0x7c1a1a, roughness: 0.5, metalness: 0.12 });
    const gold = new THREE.MeshStandardMaterial({ color: 0xdfa93a, roughness: 0.34, metalness: 0.72 });
    this.disposables.push(felt, lacquer, gold, felt.map!);

    const floorGeo = new THREE.BoxGeometry(trayW + 0.5, 0.24, trayH + 0.5);
    const floor = new THREE.Mesh(floorGeo, felt);
    floor.position.y = -0.125;
    floor.receiveShadow = true;
    this.scene.add(floor);
    this.disposables.push(floorGeo);

    const wallT = 0.24;
    const wallH = 0.46;
    const walls: Array<[number, number, number, number, number]> = [
      [trayW + 0.5 + wallT * 2, wallH, wallT, 0, -(trayH / 2 + 0.25 + wallT / 2)],
      [trayW + 0.5 + wallT * 2, wallH, wallT, 0, trayH / 2 + 0.25 + wallT / 2],
      [wallT, wallH, trayH + 0.5, -(trayW / 2 + 0.25 + wallT / 2), 0],
      [wallT, wallH, trayH + 0.5, trayW / 2 + 0.25 + wallT / 2, 0],
    ];
    for (const [w, h, d, x, z] of walls) {
      const geo = new THREE.BoxGeometry(w, h, d);
      const m = new THREE.Mesh(geo, lacquer);
      m.position.set(x, h / 2 - 0.02, z);
      m.castShadow = true;
      m.receiveShadow = true;
      this.scene.add(m);
      this.disposables.push(geo);
      // Gold cap along the top of the wall.
      const capGeo = new THREE.BoxGeometry(w + 0.03, 0.055, d + 0.03);
      const cap = new THREE.Mesh(capGeo, gold);
      cap.position.set(x, h - 0.02 + 0.02, z);
      cap.castShadow = true;
      this.scene.add(cap);
      this.disposables.push(capGeo);
    }
    // Two little gold corner studs at the near side, framing the tray.
    const studGeo = new THREE.SphereGeometry(0.075, 16, 12);
    for (const x of [-(trayW / 2 + 0.37), trayW / 2 + 0.37]) {
      const stud = new THREE.Mesh(studGeo, gold);
      stud.position.set(x, wallH + 0.05, trayH / 2 + 0.37);
      this.scene.add(stud);
    }
    this.disposables.push(studGeo);

    // Dice: rounded cubes with per-face pip textures.
    const dieGeo = new RoundedBoxGeometry(1, 1, 1, 4, 0.13);
    this.disposables.push(dieGeo);
    const tints = ['#fbf0d8', '#f3e0b8'];
    const faceMaterials: THREE.MeshStandardMaterial[][] = [];
    for (let d = 0; d < 2; d++) {
      const mats: THREE.MeshStandardMaterial[] = [];
      for (let f = 0; f < 6; f++) {
        const tex = faceTexture(FACE_VALUES[f]!, tints[d]!, hashKeyHex(`${d}:${FACE_VALUES[f]}`));
        const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.34, metalness: 0.02 });
        mats.push(mat);
        this.disposables.push(tex, mat);
      }
      faceMaterials.push(mats);
      const mesh = new THREE.Mesh(dieGeo, mats);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.visible = false;
      this.meshes.push(mesh);
      this.scene.add(mesh);
    }

    this.camera.position.set(0, 6.4, 5.6);
    this.camera.lookAt(0, 0.15, 0.12);
  }

  /** Nothing rolled yet: just the empty tray. */
  showEmpty(): void {
    this.cancel();
    this.track = null;
    for (const m of this.meshes) m.visible = false;
    this.render();
  }

  /** Play (or simply show) a recorded throw. */
  play(track: Track, opts: PlayOpts): void {
    if (this.disposed) return;
    this.cancel();
    this.track = track;
    for (const m of this.meshes) m.visible = true;
    if (!opts.animate) {
      this.poseAt(track.frames - 1);
      this.render();
      opts.onDone?.();
      return;
    }
    this.done = opts.onDone ?? null;
    this.t0 = performance.now();
    const tick = () => {
      if (this.disposed) return;
      const elapsed = (performance.now() - this.t0) / 1000;
      const f = elapsed * track.fps;
      const last = track.frames - 1;
      if (f >= last) {
        this.poseAt(last);
        this.render();
        const cb = this.done;
        this.done = null;
        this.raf = 0;
        cb?.();
        return;
      }
      this.poseAt(f);
      this.render();
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  resize(width: number, height: number): void {
    if (this.disposed || width <= 0 || height <= 0) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.render();
  }

  private cancel(): void {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.done = null;
  }

  private poseAt(frame: number): void {
    const track = this.track;
    if (!track) return;
    const last = track.frames - 1;
    const f = Math.max(0, Math.min(last, frame));
    const i0 = Math.floor(f);
    const i1 = Math.min(last, i0 + 1);
    const a = f - i0;
    for (let d = 0; d < 2; d++) {
      const mesh = this.meshes[d]!;
      const arr = track.poses[d]!;
      const o0 = i0 * 7;
      const o1 = i1 * 7;
      mesh.position.set(
        arr[o0]! + (arr[o1]! - arr[o0]!) * a,
        arr[o0 + 1]! + (arr[o1 + 1]! - arr[o0 + 1]!) * a,
        arr[o0 + 2]! + (arr[o1 + 2]! - arr[o0 + 2]!) * a,
      );
      this.q0.set(arr[o0 + 3]!, arr[o0 + 4]!, arr[o0 + 5]!, arr[o0 + 6]!);
      this.q1.set(arr[o1 + 3]!, arr[o1 + 4]!, arr[o1 + 5]!, arr[o1 + 6]!);
      this.q0.slerp(this.q1, a);
      mesh.quaternion.copy(this.q0);
    }
  }

  private render(): void {
    if (this.disposed) return;
    this.renderer.render(this.scene, this.camera);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.cancel();
    for (const d of this.disposables) {
      try {
        d.dispose();
      } catch {
        /* already gone */
      }
    }
    this.renderer.dispose();
    try {
      this.renderer.forceContextLoss();
    } catch {
      /* ignore */
    }
  }
}
