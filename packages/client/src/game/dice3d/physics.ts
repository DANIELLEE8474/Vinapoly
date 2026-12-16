// A small rigid-body throw of two dice onto a tray (our own simulation, no physics library).
// A die is a rounded cube (edge 1 = the unit here) resting on the x-z plane, y up. The throw is
// simulated ahead and recorded as poses; afterwards each die is turned (during the last moments of
// the throw) so the face the server rolled ends on top. The animation never decides a roll.
//
// Collision model: the rounded cube is a core box (half extent CORE) swept by a sphere of radius R,
// so it touches floor/walls with its 8 corner spheres. Dice collide with each other as spheres of
// radius DIE_COLLIDE (a little more than half an edge). Sequential impulses with friction and
// restitution; a resting die sleeps. Everything is deterministic for a seed (mulberry32).
import { Quaternion, Vector3 } from 'three';

/** Half the edge of a die, and the radius of its rounded edges. */
export const HALF = 0.5;
export const ROUND = 0.13;
const CORE = HALF - ROUND;
/** Die-vs-die bounding sphere radius (edge = 1). */
const DIE_COLLIDE = 0.66;

/** Face values on the six body axes in BoxGeometry material order: +x, -x, +y, -y, +z, -z.
 *  Opposite faces sum to 7, like a real die. */
export const FACE_VALUES = [1, 6, 2, 5, 3, 4] as const;
export const AXES: readonly Vector3[] = [
  new Vector3(1, 0, 0),
  new Vector3(-1, 0, 0),
  new Vector3(0, 1, 0),
  new Vector3(0, -1, 0),
  new Vector3(0, 0, 1),
  new Vector3(0, 0, -1),
];

export interface Tray {
  /** Floor size in die edges (x and z), centred on the origin. */
  w: number;
  h: number;
}

export interface Track {
  fps: number;
  frames: number;
  /** Per die: x, y, z, qx, qy, qz, qw for every frame. */
  poses: Float32Array[];
  /** Per die: the face value that ends on top. */
  top: number[];
  /** Per die: where it rests (x, z on the floor). */
  rest: Array<[number, number]>;
}

export interface ThrowOpts {
  tray: Tray;
  /** The two rolled values, in the order the dice are drawn. */
  values: [number, number];
  seed: number;
}

const FPS = 60;
const SUB = 4;
const DT = 1 / (FPS * SUB);
const MAX_SECONDS = 2.1;
const GRAVITY = 42;
const INV_MASS = 1;
/** Uniform cube, edge 1: I = m s^2 / 6, so inverse inertia is 6. */
const INV_INERTIA = 6;

/** Deterministic pseudo-random numbers (mulberry32). */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** FNV-1a string hash, for seeding a throw from a roll key. */
export function hashKey(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

interface Body {
  p: Vector3;
  v: Vector3;
  q: Quaternion;
  w: Vector3;
  still: number;
  asleep: boolean;
}

interface Contact {
  body: Body;
  /** Contact point relative to the die centre. */
  r: Vector3;
  n: Vector3;
  pen: number;
  restitution: number;
  friction: number;
  /** For die-vs-die: the other die and its contact offset (null for walls). */
  other: Body | null;
  rOther: Vector3;
}

const CORNERS: Vector3[] = [];
for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) CORNERS.push(new Vector3(x * CORE, y * CORE, z * CORE));

const _v = new Vector3();
const _v2 = new Vector3();
const _v3 = new Vector3();
const _corner = new Vector3();
const _dq = new Quaternion();

function velocityAt(b: Body, r: Vector3, out: Vector3): Vector3 {
  return out.copy(b.w).cross(r).add(b.v);
}

function applyImpulse(b: Body, r: Vector3, j: Vector3): void {
  b.v.addScaledVector(j, INV_MASS);
  b.w.addScaledVector(_v.copy(r).cross(j), INV_INERTIA);
}

function effMass(a: Body, ra: Vector3, b: Body | null, rb: Vector3, dir: Vector3): number {
  let k = INV_MASS + INV_INERTIA * _v.copy(ra).cross(dir).lengthSq();
  if (b) k += INV_MASS + INV_INERTIA * _v.copy(rb).cross(dir).lengthSq();
  return k;
}

function collectContacts(bodies: Body[], hw: number, hd: number): Contact[] {
  const out: Contact[] = [];
  const floorY = ROUND;
  for (const b of bodies) {
    if (b.asleep) continue;
    for (const corner of CORNERS) {
      _corner.copy(corner).applyQuaternion(b.q).add(b.p);
      // Floor.
      const penY = floorY - _corner.y;
      if (penY > 0) {
        out.push({
          body: b,
          r: _v.copy(_corner).sub(b.p).clone(),
          n: new Vector3(0, 1, 0),
          pen: penY,
          restitution: 0.42,
          friction: 0.42,
          other: null,
          rOther: new Vector3(),
        });
      }
      // Side walls (x) and end walls (z).
      const walls: Array<[number, number, number]> = [
        [hw - _corner.x, -1, 0],
        [hw + _corner.x, 1, 0],
        [hd - _corner.z, 0, -1],
        [hd + _corner.z, 0, 1],
      ];
      for (const [pen, nx, nz] of walls) {
        if (pen <= 0) continue;
        out.push({
          body: b,
          r: _v.copy(_corner).sub(b.p).clone(),
          n: new Vector3(nx, 0, nz),
          pen,
          restitution: 0.44,
          friction: 0.22,
          other: null,
          rOther: new Vector3(),
        });
      }
    }
  }
  // Die against die, as two spheres.
  if (bodies.length === 2) {
    const [a, b] = bodies as [Body, Body];
    if (!a.asleep || !b.asleep) {
      _v.copy(a.p).sub(b.p);
      const dist = _v.length();
      const minDist = 2 * DIE_COLLIDE;
      if (dist > 1e-6 && dist < minDist) {
        const n = _v.multiplyScalar(1 / dist).clone();
        const mid = new Vector3().copy(a.p).add(b.p).multiplyScalar(0.5);
        if (!a.asleep)
          out.push({
            body: a,
            r: mid.clone().sub(a.p),
            n: n.clone(),
            pen: minDist - dist,
            restitution: 0.36,
            friction: 0.2,
            other: b.asleep ? null : b,
            rOther: mid.clone().sub(b.p),
          });
        else
          out.push({
            body: b,
            r: mid.clone().sub(b.p),
            n: n.clone().negate(),
            pen: minDist - dist,
            restitution: 0.36,
            friction: 0.2,
            other: null,
            rOther: new Vector3(),
          });
      }
    }
  }
  return out;
}

function solveContacts(contacts: Contact[]): void {
  const ITER = 6;
  for (let it = 0; it < ITER; it++) {
    for (const c of contacts) {
      const a = c.body;
      if (a.asleep) continue;
      const b = c.other;
      velocityAt(a, c.r, _v);
      if (b && !b.asleep) velocityAt(b, c.rOther, _v2), _v.sub(_v2);
      const vn = _v.dot(c.n);
      if (vn >= 0) continue;
      const e = vn < -1.4 ? c.restitution : 0;
      const kn = effMass(a, c.r, b && !b.asleep ? b : null, c.rOther, c.n);
      const jn = (-(1 + e) * vn) / kn;
      applyImpulse(a, c.r, _v3.copy(c.n).multiplyScalar(jn));
      if (b && !b.asleep) applyImpulse(b, c.rOther, _v3.copy(c.n).multiplyScalar(-jn));

      // Friction.
      velocityAt(a, c.r, _v);
      if (b && !b.asleep) velocityAt(b, c.rOther, _v2), _v.sub(_v2);
      const vn2 = _v.dot(c.n);
      _v.addScaledVector(c.n, -vn2); // tangential velocity
      const vt = _v.length();
      if (vt > 1e-4) {
        const t = _v.multiplyScalar(1 / vt);
        const kt = effMass(a, c.r, b && !b.asleep ? b : null, c.rOther, t);
        const jt = Math.min((vt * (1 / kt)) * 0.9, c.friction * jn);
        applyImpulse(a, c.r, _v3.copy(t).multiplyScalar(-jt));
        if (b && !b.asleep) applyImpulse(b, c.rOther, _v3.copy(t).multiplyScalar(jt));
      }
    }
  }
}

function pushApart(bodies: Body[], contacts: Contact[], hw: number, hd: number): void {
  for (const c of contacts) {
    const a = c.body;
    if (a.asleep) continue;
    // Positional correction: mostly along the normal, damped so corners don't pop.
    const push = Math.min(c.pen, 0.12) * 0.6;
    a.p.addScaledVector(c.n, push);
    const b = c.other;
    if (b && !b.asleep) b.p.addScaledVector(c.n, -push);
  }
  for (const b of bodies) {
    if (b.asleep) continue;
    const minY = HALF;
    if (b.p.y < minY) b.p.y = minY;
    b.p.x = Math.max(-hw + HALF, Math.min(hw - HALF, b.p.x));
    b.p.z = Math.max(-hd + HALF, Math.min(hd - HALF, b.p.z));
  }
}

/** Build the throw for a pair of rolled values on a tray of the given size. */
export function simulateRoll({ tray, values, seed }: ThrowOpts): Track {
  const rand = rng(seed || 1);
  const hw = tray.w / 2;
  const hd = tray.h / 2;
  const bodies: Body[] = [];
  for (let i = 0; i < 2; i++) {
    const side = i === 0 ? -1 : 1;
    // Start in the air above the tray, the two dice from opposite sides, thrown inwards.
    const p = new Vector3(
      side * (hw * 0.3 + rand() * hw * 0.16),
      2.9 + i * 0.4 + rand() * 0.35,
      (rand() - 0.5) * hd * 0.55 - 0.1,
    );
    const v = new Vector3(-side * (3.4 + rand() * 2.2), -0.2 - rand() * 0.5, (rand() - 0.5) * 2.2);
    // A random starting orientation, spun fast.
    const axis = new Vector3(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1).normalize();
    const q = new Quaternion().setFromAxisAngle(axis, rand() * Math.PI * 2);
    const w = new Vector3((rand() * 2 - 1) * 22, side * (10 + rand() * 12), (rand() * 2 - 1) * 22);
    bodies.push({ p, v, q, w, still: 0, asleep: false });
  }

  const maxFrames = Math.ceil(MAX_SECONDS * FPS);
  const raw: number[][][] = [[], []]; // per die: frames of [x,y,z,qx,qy,qz,qw]
  let time = 0;
  let frame = 0;
  const record = () => {
    for (let i = 0; i < 2; i++) {
      const b = bodies[i]!;
      raw[i]!.push([b.p.x, b.p.y, b.p.z, b.q.x, b.q.y, b.q.z, b.q.w]);
    }
    frame++;
  };
  record();

  while (frame <= maxFrames) {
    // Sub-step integration.
    for (let s = 0; s < SUB; s++) {
      for (const b of bodies) {
        if (b.asleep) continue;
        b.v.y -= GRAVITY * DT;
        // Air drag and rolling damping.
        b.v.multiplyScalar(Math.max(0, 1 - 0.1 * DT));
        b.w.multiplyScalar(Math.max(0, 1 - 0.3 * DT));
        // Clamp for stability.
        if (b.v.lengthSq() > 144) b.v.setLength(12);
        if (b.w.lengthSq() > 2025) b.w.setLength(45);
        b.p.addScaledVector(b.v, DT);
        _dq.set(b.w.x * DT * 0.5, b.w.y * DT * 0.5, b.w.z * DT * 0.5, 1);
        b.q.premultiply(_dq).normalize();
      }
      const contacts = collectContacts(bodies, hw, hd);
      solveContacts(contacts);
      pushApart(bodies, contacts, hw, hd);
      // Sleep bodies that have settled on the floor.
      for (const b of bodies) {
        if (b.asleep) continue;
        const slow = b.v.lengthSq() < 0.02 && b.w.lengthSq() < 0.08 && b.p.y < 1.1;
        b.still = slow ? b.still + DT : 0;
        if (b.still > 0.24) {
          b.asleep = true;
          b.v.set(0, 0, 0);
          b.w.set(0, 0, 0);
        }
      }
      time += DT;
      if (bodies[0]!.asleep && bodies[1]!.asleep) break;
    }
    record();
    if (bodies[0]!.asleep && bodies[1]!.asleep) break;
    if (time > MAX_SECONDS) break;
  }
  // A couple of still frames at the end so rest is visible.
  for (let k = 0; k < 4; k++) record();

  const frames = raw[0]!.length;
  const poses: Float32Array[] = [];
  const top: number[] = [];
  const rest: Array<[number, number]> = [];
  const up = new Vector3(0, 1, 0);

  for (let i = 0; i < 2; i++) {
    const arr = raw[i]!;
    const poses_i = new Float32Array(frames * 7);
    for (let f = 0; f < frames; f++) {
      const v = arr[f]!;
      poses_i.set(v, f * 7);
    }
    // Read the resting pose from the last frame (or the last frame the die was awake on).
    const last = frames - 1;
    const qRest = new Quaternion(poses_i[last * 7 + 3], poses_i[last * 7 + 4], poses_i[last * 7 + 5], poses_i[last * 7 + 6]);
    const wanted = values[i] ?? 1;
    const faceIndex = Math.max(0, FACE_VALUES.indexOf(wanted as (typeof FACE_VALUES)[number]));
    // Turn the die so the wanted body axis points straight up.
    const axisWorld = _v.copy(AXES[faceIndex]!).applyQuaternion(qRest).clone();
    const qAlign = new Quaternion().setFromUnitVectors(axisWorld, up);
    const qFinal = qAlign.multiply(qRest).normalize();

    // Final resting position: flat on the floor, inside the tray, and apart from the other die.
    const fx = Math.max(-hw + HALF, Math.min(hw - HALF, poses_i[last * 7]!));
    const fz = Math.max(-hd + HALF, Math.min(hd - HALF, poses_i[last * 7 + 2]!));
    rest.push([fx, fz]);

    // Blend into the final orientation during the last ~0.34 s so the turn looks like settling.
    const blendFrames = Math.min(Math.round(0.34 * FPS), frames - 1);
    const start = frames - 1 - blendFrames;
    for (let f = start; f < frames; f++) {
      const t = (f - start) / Math.max(1, blendFrames);
      const ease = t * t * (3 - 2 * t);
      const o = f * 7;
      const px = poses_i[o]!;
      const py = poses_i[o + 1]!;
      const pz = poses_i[o + 2]!;
      poses_i[o] = px + (fx - px) * ease;
      poses_i[o + 1] = py + (HALF - py) * ease;
      poses_i[o + 2] = pz + (fz - pz) * ease;
      const q = new Quaternion(poses_i[o + 3], poses_i[o + 4], poses_i[o + 5], poses_i[o + 6]);
      q.slerp(qFinal, ease);
      poses_i[o + 3] = q.x;
      poses_i[o + 4] = q.y;
      poses_i[o + 5] = q.z;
      poses_i[o + 6] = q.w;
    }
    poses.push(poses_i);
    top.push(wanted);
  }

  // Keep the two resting dice from overlapping: if they do, nudge them apart and apply to the blend.
  const [a, b] = rest as [[number, number], [number, number]];
  let dx = b[0] - a[0];
  let dz = b[1] - a[1];
  const dist = Math.hypot(dx, dz);
  const minGap = 1.28;
  if (dist < minGap) {
    if (dist < 1e-4) {
      dx = -1;
      dz = 0;
    } else {
      dx /= dist;
      dz /= dist;
    }
    const push = (minGap - dist) / 2 + 0.02;
    const move = (idx: number, sx: number, sz: number) => {
      const fx = Math.max(-hw + HALF, Math.min(hw - HALF, rest[idx]![0] + sx));
      const fz = Math.max(-hd + HALF, Math.min(hd - HALF, rest[idx]![1] + sz));
      rest[idx] = [fx, fz];
      const arr = poses[idx]!;
      // Shift the positional blend target in the final frames (keeps final pose exact).
      const start = frames - 1 - Math.min(Math.round(0.34 * FPS), frames - 1);
      const lastV = arr.slice((frames - 1) * 7, frames * 7);
      const shiftX = fx - lastV[0]!;
      const shiftZ = fz - lastV[2]!;
      for (let f = start; f < frames; f++) {
        const t = (f - start) / Math.max(1, frames - 1 - start);
        const ease = t * t * (3 - 2 * t);
        arr[f * 7] += shiftX * ease;
        arr[f * 7 + 2] += shiftZ * ease;
      }
    };
    move(0, -dx * push, -dz * push);
    move(1, dx * push, dz * push);
  }

  return { fps: FPS, frames, poses, top, rest };
}
