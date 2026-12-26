// A planted foot stays on its spot of the ground, whatever moves the body over it: a walk, a turn, a step back, a blow, a push.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createFigureLocomotion } from '../motion/walking/figure-locomotion.js';

const DT = 1 / 30,
  SIZE = 0.93, // a man's height against the figure's
  ON_GROUND = 0.004; // figure units a foot is over the ground while it stands

const person = () => ({ id: 'a', kind: 'human', active: true, x: 0, z: 0, px: 0, pz: 0, y: 0, yaw: 0, turn: NaN, spin: 0, speed: 0, fwd: 0, side: 0, slope: 0, fixY: null, seed: 0.3, phase: 0, hip: NaN, feet: null, footGround: null, lx: 0.1, pose: 'idle', move: null, striding: false, space: 's' }); // prettier-ignore

/** Plays somebody for some seconds while `move(actor, t, locomotion)` moves them, and gives the most a standing foot slid, in metres. */
function slid(move, seconds = 3) {
  const locomotion = createFigureLocomotion(),
    a = person(),
    last = [null, null],
    far = [0, 0];
  let worst = 0;
  for (let n = 0; n < seconds / DT; n++) {
    move(a, n * DT, locomotion);
    locomotion.travel(a, DT);
    locomotion.stride(a, DT, SIZE, 0, 0, 0, 0, 0, true, 0);
    const c = Math.cos(a.yaw),
      s = Math.sin(a.yaw);
    for (const i of [0, 1]) {
      const across = (i ? a.lx + a.feet[19] : a.feet[18] - a.lx) * SIZE,
        along = a.feet[i] * SIZE,
        at = { x: a.x + c * across + s * along, z: a.z - s * across + c * along, high: a.feet[4 + i] };
      const stands = last[i] && at.high < ON_GROUND && last[i].high < ON_GROUND;
      far[i] = stands ? far[i] + Math.hypot(at.x - last[i].x, at.z - last[i].z) : 0;
      worst = Math.max(worst, far[i]);
      last[i] = at;
    }
  }
  return worst;
}
const once = act => (a, t, locomotion) => t === 0 && act(a, locomotion);
const pushed = (across, along, from, to) => (a, t) => {
  if (t < from || t >= to) return;
  a.x += across * DT;
  a.z += along * DT;
};

for (const [name, move, most] of [
  ['a walk and its halt', once((a, l) => (a.move = l.newMove(a, 0, 3, 2.4))), 0.06],
  ['a walk that begins with a turn', once((a, l) => (a.move = l.newMove(a, 3, 0.5, 2.6))), 0.06],
  ['a short shift', once((a, l) => (a.move = l.newMove(a, 0, 0.5, 0.4))), 0.02],
  ['a step back', once((a, l) => (a.move = l.newMove(a, 0, -1, 0.7, undefined, { back: true }))), 0.02],
  ['a turn on the spot', once((a, l) => l.faceTo(a, 3.1)), 0.02],
  ['a blow that drives the body back', pushed(0, -3, 0.3, 0.6), 0.02],
  ['a shove to the side', pushed(2, 0, 0.3, 0.5), 0.02],
])
  test(`${name} leaves the standing foot where it stands`, () => {
    const worst = slid(move);
    assert.ok(worst <= most, `a standing foot slid ${worst.toFixed(3)} m`);
  });

test('a walker comes to a halt with a shorter step, and no foot is drawn back over the ground', () => {
  const locomotion = createFigureLocomotion(),
    a = person();
  a.move = locomotion.newMove(a, 0, 3, 2.4);
  let last = [-1, -1];
  while (a.move) {
    locomotion.travel(a, DT);
    locomotion.stride(a, DT, SIZE, 0, 0, 0, 0, 0, true, 0);
    const now = [0, 1].map(i => a.z + a.feet[i] * SIZE);
    if (a.striding) now.forEach((z, i) => assert.ok(z > last[i] - 0.02, `a foot goes back from ${last[i]} to ${z}`));
    last = now;
  }
  assert.ok(Math.max(...last) < 3.2, `the last step comes down ${Math.max(...last)} m on`);
});

test('a person standing on a heaving and rolling deck tracks the deck every frame without lagging behind', () => {
  let t = 0;
  const deck = (x, z) => 2.5 + 0.45 * Math.sin(t * 1.4) + x * Math.sin(0.09 * Math.sin(t * 1.1)) - z * Math.sin(0.04 * Math.cos(t * 1.3));
  const locomotion = createFigureLocomotion({ ground: deck }),
    a = person();
  a.x = 1.6;
  a.z = -4.2;
  a.px = a.x;
  a.pz = a.z;
  a.y = deck(a.x, a.z);
  let maxErr = 0;
  for (let n = 0; n < 180; n++) {
    t = n * DT;
    locomotion.travel(a, DT);
    locomotion.stride(a, DT, SIZE, 0, 0, 0, 0, 0, true, 0);
    maxErr = Math.max(maxErr, Math.abs(a.y - deck(a.x, a.z)));
  }
  assert.ok(maxErr < 0.03, `standing actor lagged behind heaving deck by ${maxErr.toFixed(3)} m`);
});
