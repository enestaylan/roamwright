import assert from 'node:assert/strict';
import test from 'node:test';
import { ARM_L, ARM_R, FORE_L, FORE_R, HAND_L, HAND_R, LEG_L, LEG_R, SHIN_L, SHIN_R } from '../geometry/bodies/figure-bones.js';
import { todaysBodies } from '../geometry/people/crowd-today.js';
import { personToday } from './posed-people.js';

const PIXEL = 0.005, // metres
  [ACROSS, UP] = [260, 210],
  SHOE = 0.15,
  HEM = 0.2, // metres: under it is only the shoe of a lifted foot
  [SKIN, CLOTH, FOOT] = [1, 2, 3],
  LEGS = new Set([LEG_L, LEG_R, SHIN_L, SHIN_R]),
  ARMS = new Set([ARM_L, ARM_R, FORE_L, FORE_R, HAND_L, HAND_R]),
  buildBody = todaysBodies();

// The square centimetres of leg that are seen from `turn` round the figure with cloth under them: there the leg comes through.
function legThrough({ aTag, index, position, aJoints }, at, turn) {
  const [c, s] = [Math.cos(turn), Math.sin(turn)],
    depth = new Float32Array(ACROSS * UP).fill(-9),
    shows = new Uint8Array(ACROSS * UP);
  for (let t = 0; t < index.length; t += 3) {
    const [i, j, k] = index.subarray(t, t + 3),
      high = Math.max(position[i * 3 + 1], position[j * 3 + 1], position[k * 3 + 1]);
    if (high > 1.1 || ARMS.has(aJoints[i * 2]) || ARMS.has(aJoints[j * 2]) || ARMS.has(aJoints[k * 2])) continue;
    const [[ax, ay, az], [bx, by, bz], [dx, dy, dz]] = [i, j, k].map(p => [
        (at[p * 3] * c - at[p * 3 + 2] * s) / PIXEL + ACROSS / 2,
        at[p * 3 + 1] / PIXEL,
        at[p * 3] * s + at[p * 3 + 2] * c,
      ]),
      area = (bx - ax) * (dy - ay) - (dx - ax) * (by - ay),
      what = high < SHOE ? FOOT : aTag[i] > 0 && LEGS.has(aJoints[i * 2]) ? SKIN : CLOTH;
    if (Math.abs(area) < 1e-6) continue;
    for (let y = Math.max(0, Math.ceil(Math.min(ay, by, dy))); y <= Math.min(UP - 1, Math.max(ay, by, dy)); y++)
      for (let x = Math.max(0, Math.ceil(Math.min(ax, bx, dx))); x <= Math.min(ACROSS - 1, Math.max(ax, bx, dx)); x++) {
        const v = ((x - ax) * (dy - ay) - (dx - ax) * (y - ay)) / area,
          w = ((bx - ax) * (y - ay) - (x - ax) * (by - ay)) / area,
          deep = az + v * (bz - az) + w * (dz - az);
        if (v < 0 || w < 0 || v + w > 1 || deep <= depth[y * ACROSS + x]) continue;
        depth[y * ACROSS + x] = deep;
        shows[y * ACROSS + x] = what;
      }
  }
  let seen = 0;
  for (let x = 0; x < ACROSS; x++)
    for (let y = HEM / PIXEL, under = false; y < UP; y++) {
      if (shows[y * ACROSS + x] === CLOTH) under = true;
      else if (under && shows[y * ACROSS + x] === SKIN) seen++;
    }
  return seen * (PIXEL * 100) ** 2;
}

test('no leg steps through the skirt of who walks', () => {
  for (const name of ['summer dress', 'tee and skirt', 'blouse and skirt', 'plain dress', 'headscarf']) {
    const { near, pose } = personToday(buildBody, name);
    for (let phase = 0; phase < 1; phase += 0.1) {
      const at = pose({ phase, speed: 1.3 });
      for (const turn of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
        const seen = legThrough(near, at, turn);
        assert.ok(seen < 20, `${name}, ${phase.toFixed(1)} of a step, from ${turn.toFixed(2)}: ${seen.toFixed(0)} cm2 of a leg`);
      }
    }
  }
});
