/** Banners, flags, curtains, lines, nets and bound cloth: how large they are, how they hang, and what they tell the wind. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { CLOTH_BAND, CLOTH_HOLD } from '../geometry/cloth/cloth-tags.js';
import { GB } from '../geometry/builder/builder.js';
import { boundCloth, cover } from '../geometry/props/bound-cloth.js';
import { CLOTH } from '../geometry/props/cloth-kinds.js';
import { clothSheet, sewnOn, threads } from '../geometry/props/cloth-sheet.js';
import { standing } from '../geometry/props/craft.js';
import { flag, hanging, pole, polePair } from '../geometry/props/hanging-parts.js';
import { net, rope } from '../geometry/props/rope-parts.js';
import { buildThing } from '../geometry/props/thing-kinds.js';

function made(write, tagged = true) {
  const into = new GB();
  if (tagged) into.tg = [];
  const joints = write(into),
    { position, aTag, index } = into.parts(false),
    low = [Infinity, Infinity, Infinity],
    high = [-Infinity, -Infinity, -Infinity];
  position.forEach((value, i) => {
    assert.ok(Number.isFinite(value));
    low[i % 3] = Math.min(low[i % 3], value);
    high[i % 3] = Math.max(high[i % 3], value);
  });
  return { joints, position, index, tags: aTag ?? into.tg, low, high, drawn: into.drawn };
}
const near = (value, wanted, off, what) => assert.ok(Math.abs(value - wanted) <= off, `${what}: ${value}, not ${wanted}`),
  placeOf = ({ at }) => new Vector3().setFromMatrixPosition(at);

test('a lune meets at both tips and a star can point along the cloth', () => {
  const [{ outline: moon }, { outline: star }] = sewnOn(
    [
      { shape: 'lune', wide: 1, inner: 0.75, offset: 0.25, at: [0, 0] },
      { shape: 'star', wide: 1, points: 6, first: Math.PI, inner: 0.5, at: [0, 0] },
    ],
    1,
    1,
  );
  const tips = moon.filter(([x, y]) => Math.abs(Math.hypot(x, y) - 0.5) < 1e-9 && Math.abs(Math.hypot(x - 0.25, y) - 0.375) < 1e-9);
  assert.equal(tips.length, 2);
  near(tips[0][1], -tips[1][1], 1e-9, 'tip heights');
  assert.equal(star.length, 12);
  near(star[0][0], -0.5, 1e-9, 'first tip');
  near(Math.hypot(...star[1]), 0.25, 1e-9, 'first valley');
  assert.throws(() => sewnOn([{ shape: 'lune', wide: 1, offset: 1 }], 1, 1), /must cross/);
});

test('a cloth hangs as wide and as long as it is told, from what it hangs on where it is told nothing', () => {
  const { low, high, joints } = made(into => hanging(into, { wide: 2, long: 3 }));
  near(high[0] - low[0], 2, 0.02, 'wide');
  near(low[1], -3, 0.06, 'long');
  near(high[1], 0, 0.01, 'its upper edge');
  near(placeOf(joints.ends[1]).x, 1, 1e-6, 'its end');
  const fitted = made(into => hanging(into, { fits: { wide: 0.7 } }));
  near(fitted.high[0] - fitted.low[0], 0.7, 0.02, 'as wide as its yard');
});

test('the wind is told how far under its line each corner of a cloth hangs, and nothing of its pole', () => {
  const { position, tags } = made(into => buildThing(into, 'banner'));
  let still = 0,
    most = 0;
  for (let i = 0; i < tags.length; i++) {
    if (!tags[i]) still++;
    else {
      assert.equal(Math.floor(tags[i] / CLOTH_BAND), CLOTH_HOLD.hung);
      most = Math.max(most, tags[i] % CLOTH_BAND);
      assert.ok(position[i * 3 + 1] > 1.5 && position[i * 3 + 1] < 4.4);
    }
  }
  assert.ok(still > 50, 'the pole stands');
  near(most, 2.4, 0.2, 'its hem'); // metres
  const sides = new Set(made(into => flag(into, {})).tags.map(tag => Math.floor(tag / CLOTH_BAND)));
  assert.deepEqual([...sides].sort(), [CLOTH_HOLD.flown, CLOTH_HOLD.flownBack]);
});

test('a hem is cut as it is told, and a cut of no such name is refused', () => {
  const lowest = (hem, from, to) => {
    const { position } = made(into => hanging(into, { wide: 1, long: 2, hem, cut: 0.3, folds: 1 }));
    let low = 0;
    for (let i = 0; i < position.length; i += 3) if (position[i] >= from && position[i] <= to) low = Math.min(low, position[i + 1]);
    return low;
  };
  near(lowest('swallow', -0.02, 0.02), -1.4, 0.05, "a swallow's tail is cut in at its middle");
  near(lowest('swallow', 0.45, 0.6), -2, 0.05, 'and whole at its side');
  near(lowest('pointed', -0.02, 0.02), -2, 0.05, 'a point is longest there');
  assert.throws(() => hanging(new GB(), { hem: 'crooked' }), /crooked.*swallow/s);
  assert.throws(() => hanging(new GB(), { figures: [{ shape: 'lion' }] }), /lion.*star.*outline/s);
});

test('threads run evenly, with the edges of what is sewn on among them, each once', () => {
  const run = threads(10, [0.33, 0.9]);
  assert.ok(run.includes(0.33) && run.includes(0.9) && !run.includes(0.3));
  assert.deepEqual([run[0], run.at(-1)], [0, 1]);
  assert.ok(run.every((u, i) => !i || u > run[i - 1]));
});

test('a figure lies on the front of its cloth, or on both sides, and covers what its outline does', () => {
  const sheet = both => {
    const { position, index } = made(into =>
      clothSheet(into, {
        across: threads(7),
        down: threads(5),
        at: (u, v) => [u * 2, -v * 2, 0],
        color: () => [1, 1, 1],
        figures: [{ outline: [[0.25, 0.25], [0.25, 0.75], [0.75, 0.75], [0.75, 0.25]], color: [1, 0, 0], both }], // prettier-ignore
      }),
    );
    let [front, back] = [0, 0];
    for (let i = 0; i < index.length; i += 3) {
      const [[ax, ay, z], [bx, by], [cx, cy]] = [0, 1, 2].map(k => position.slice(index[i + k] * 3, index[i + k] * 3 + 3)),
        area = Math.abs((bx - ax) * (cy - ay) - (by - ay) * (cx - ax)) / 2;
      if (z > 0.001) front += area;
      if (z < -0.001) back += area;
    }
    return [front, back];
  };
  near(sheet(false)[0], 1, 1e-4, 'its front, in square metres');
  assert.equal(sheet(false)[1], 0);
  near(sheet(true)[1], 1, 1e-4, 'its back');
});

test('a rope runs from one joint to another, sags in its middle, and tells where to hang things', () => {
  const { joints, low } = made(into => {
    const from = pole(into, { at: standing(-3, 0, 1), high: 2, sunk: 0 }),
      to = pole(into, { at: standing(3, 0, 1, 2), high: 3, sunk: 0 });
    return { ends: [from.top, to.top], ...rope(into, { at: from.top.at, joins: to.top, sag: 0.5, hangs: 3 }) };
  });
  near(low[1], 0, 0.05, 'the poles stand on the ground');
  const [left, middle, right] = joints.hangs.map(placeOf);
  near(middle.y, 2, 0.03, 'half way, half a metre under the straight line');
  assert.ok(left.x < middle.x && middle.x < right.x);
  assert.ok(joints.hangs[1].slack > joints.hangs[0].slack && joints.hangs[0].slack > 0);
  assert.throws(() => rope(new GB(), {}), /joins.*to:/s);
});

test('a net has holes, and what is bound in cloth lies on the ground', () => {
  const { position, low } = made(into => net(into, { wide: 2, long: 1 }));
  assert.ok(position.length > 3000);
  near(low[1], -1.16, 0.05, 'its foot');
  for (const shape of ['shroud', 'bundle', 'roll']) {
    const lies = made(into => boundCloth(into, { shape }));
    near(lies.low[1], 0, 0.03, shape);
    near(lies.high[0] - lies.low[0], 1.75, 0.05, shape);
  }
  assert.throws(() => boundCloth(new GB(), { shape: 'knot' }), /shroud.*knot/s);
  const roll = made(into => boundCloth(into, { shape: 'roll', long: 0.7, stuffed: 0x9a8a5a }));
  assert.ok(roll.high[0] - roll.low[0] > 0.8, 'its straw sticks out at both ends');
  assert.ok(roll.low[1] > -0.02, 'and lies on the ground');
  const { joints } = made(into => polePair(into, { wide: 1.5, high: 0.7, thick: 0.05, sunk: 0.1, rail: true }));
  assert.ok(placeOf(joints.across).y > placeOf(joints.rail).y, 'what is laid across the rail lies on it');
  const over = made(into => cover(into, { fits: { wide: 2, deep: 1 }, hangs: 0.5 }));
  near(over.low[1], -0.5, 0.06, 'a cover hangs down its sides');
  assert.ok(over.high[0] - over.low[0] > 2);
});

test('every cloth thing is made in each detail, coarser from afar', () => {
  for (const name in CLOTH) {
    const [close, across, far] = [0, 1, 2].map(detail => made(into => buildThing(into, name, { detail })).drawn);
    assert.ok(far < close && across <= close && far <= across, `${name}: ${close}, ${across}, ${far}`);
    assert.ok(close < 11000, `${name}: ${close}`);
  }
});

test('a sewn figure turns about its own centre in metres on a narrow banner', () => {
  const [figure] = sewnOn([{ at: [0.4, 0.6], shape: 'star', wide: 0.6, turn: Math.PI / 2 }], 1, 4);
  assert.equal(figure.outline[0][0], 0.7);
  assert.equal(figure.outline[0][1], 0.6);
});
