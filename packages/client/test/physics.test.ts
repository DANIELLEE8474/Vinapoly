import { describe, expect, it } from 'vitest';
import { Quaternion, Vector3 } from 'three';
import { AXES, FACE_VALUES, hashKey, simulateRoll, type Track } from '../src/game/dice3d/physics';

const UP = new Vector3(0, 1, 0);
const TRAY = { w: 5.2, h: 2.9 };

function finalQuat(track: Track, die: number, frame = track.frames - 1): Quaternion {
  const o = frame * 7;
  const arr = track.poses[die]!;
  return new Quaternion(arr[o + 3], arr[o + 4], arr[o + 5], arr[o + 6]);
}

/** Which face value is physically on top at the end, read from the final orientation. */
function topFace(track: Track, die: number): number {
  const q = finalQuat(track, die);
  let best = -1;
  let bestY = -Infinity;
  AXES.forEach((axis, i) => {
    const y = axis.clone().applyQuaternion(q).y;
    if (y > bestY) {
      bestY = y;
      best = i;
    }
  });
  return FACE_VALUES[best]!;
}

describe('3D dice throw simulation', () => {
  it('is deterministic for a seed', () => {
    const a = simulateRoll({ tray: TRAY, values: [3, 5], seed: 12345 });
    const b = simulateRoll({ tray: TRAY, values: [3, 5], seed: 12345 });
    expect(a.frames).toBe(b.frames);
    expect(a.top).toEqual(b.top);
    expect(a.rest).toEqual(b.rest);
    for (let d = 0; d < 2; d++) expect(Array.from(a.poses[d]!)).toEqual(Array.from(b.poses[d]!));
  });

  it('ends with the rolled face on top, flat on the tray floor', () => {
    const rolls: Array<[number, number]> = [
      [1, 1],
      [6, 6],
      [1, 6],
      [2, 5],
      [3, 4],
      [4, 3],
      [5, 2],
      [6, 1],
      [2, 2],
      [5, 5],
    ];
    rolls.forEach((values, k) => {
      const track = simulateRoll({ tray: TRAY, values, seed: hashKey(`roll-${k}`) });
      expect(track.frames).toBeGreaterThan(20);
      expect(track.top).toEqual(values);
      for (let d = 0; d < 2; d++) {
        // Every pose is finite JSON-friendly number data.
        for (const v of track.poses[d]!) expect(Number.isFinite(v)).toBe(true);
        expect(topFace(track, d)).toBe(values[d]);
        const q = finalQuat(track, d);
        const wanted = AXES[FACE_VALUES.indexOf(values[d] as (typeof FACE_VALUES)[number])]!;
        const dir = wanted.clone().applyQuaternion(q);
        expect(dir.dot(UP)).toBeCloseTo(1, 4);
        // Rests flat: centre at half an edge above the floor, inside the tray.
        const o = (track.frames - 1) * 7;
        const arr = track.poses[d]!;
        expect(arr[o + 1]).toBeCloseTo(0.5, 5);
        expect(Math.abs(arr[o]!)).toBeLessThanOrEqual(TRAY.w / 2);
        expect(Math.abs(arr[o + 2]!)).toBeLessThanOrEqual(TRAY.h / 2);
      }
      // The dice actually move (a throw, not a static pose) and end apart from each other.
      const end = (d: number) => {
        const o = (track.frames - 1) * 7;
        const arr = track.poses[d]!;
        return [arr[o]!, arr[o + 2]!] as const;
      };
      const [x0, z0] = end(0);
      const [x1, z1] = end(1);
      expect(Math.hypot(x1 - x0, z1 - z0)).toBeGreaterThan(1.2);
      const start0 = track.poses[0]!;
      const end0 = track.poses[0]!;
      const lastO = (track.frames - 1) * 7;
      const moved = Math.hypot(end0[lastO]! - start0[0]!, end0[lastO + 1]! - start0[1]!, end0[lastO + 2]! - start0[2]!);
      expect(moved).toBeGreaterThan(0.05);
    });
  });
});
