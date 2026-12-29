// People in lanes and squares without cars: they keep to the ways, go round what stands there, climb as the ground does and stop for a sight.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mulberry32 } from '../math/numbers/random.js';
import { createFootLayer } from '../motion/towns/foot-net.js';
import { OPEN_WALKING, createOpenWalkers } from '../motion/towns/open-walkers.js';
import { footWay } from '../motion/towns/pavement-ways.js';

const ways = [
    { line: [[-40, 0], [0, 0], [40, 0]], width: 5 }, // prettier-ignore
    { line: [[0, 0], [0, 40], [20, 60]], width: 3 }, // prettier-ignore
  ],
  tower = { x: -15, z: 1, r: 3 };

const offWays = ({ ax, az }) =>
  Math.min(
    ...ways.flatMap(({ line, width }) =>
      line.slice(1).map(([x1, z1], i) => {
        const [x0, z0] = line[i],
          share = Math.max(0, Math.min(1, ((ax - x0) * (x1 - x0) + (az - z0) * (z1 - z0)) / ((x1 - x0) ** 2 + (z1 - z0) ** 2)));
        return Math.hypot(x0 + (x1 - x0) * share - ax, z0 + (z1 - z0) * share - az) - width / 2;
      }),
    ),
  );

function walked(seed, seconds = 90) {
  const heightAt = (x, z) => z * 0.1,
    seen = { phone: 0, moved: 0 },
    walkers = createOpenWalkers({
      ...{ ways, heightAt, count: 40, seed, blocks: [tower] },
      sights: [{ x: tower.x, z: tower.z, up: 40, from: [4, 22], crowd: 12 }],
      seats: [{ x: 3, z: 20, yaw: 1 }],
    }),
    began = walkers.figures.map(({ ax, az }) => [ax, az]);
  for (let i = 0; i < seconds * 10; i++) {
    walkers.update(0.1, i * 0.1);
    for (const { n } of walkers.walkers) {
      const figure = walkers.figures[n];
      assert.ok(Math.hypot(figure.ax - tower.x, figure.az - tower.z) > tower.r - 0.7, 'one walks through the tower');
      if (Math.hypot(figure.ax - tower.x, figure.az - tower.z) > tower.r + 3)
        assert.ok(offWays(figure) < 0.6, `one is ${offWays(figure)} m off the street`);
      assert.ok(Math.abs(figure.ground - heightAt(figure.ax, figure.az)) < 1e-6);
      if (figure.gaze.pitch < -0.2) seen.phone++;
    }
  }
  walkers.walkers.forEach(({ n }) => {
    const { ax, az } = walkers.figures[n];
    if (Math.hypot(ax - began[n][0], az - began[n][1]) > 5) seen.moved++;
  });
  return { walkers, seen };
}

test('people keep to their lanes, go round a tower and look up at it', () => {
  const { walkers, seen } = walked(3);
  assert.ok(seen.moved > 15, 'they stand about');
  assert.ok(seen.phone > 0, 'nobody looks up');
  assert.ok(walkers.figures.some(({ role }) => role === 'sit'));
  assert.ok(walkers.figures.every(({ ax, az, yaw }) => Number.isFinite(ax + az + yaw)));
});

test('the same seed sets the same people on their ways', () => {
  assert.deepEqual(
    walked(5, 20).walkers.figures.map(({ ax, az }) => [ax, az]),
    walked(5, 20).walkers.figures.map(({ ax, az }) => [ax, az]),
  );
  assert.throws(() => createOpenWalkers({ ways: [], heightAt: () => 0, count: 1 }), /two points/);
});

const before = {
  ways: [{ line: [[-60, 0], [60, 0]], width: 70 }], // prettier-ignore
  sights: [{ x: 0, z: 0, up: 40, from: [8, 30], crowd: 160 }],
  ...{ count: 0, talking: 0, seed: 4, heightAt: () => 0 },
};

test('who stays before a sight stands in parties of many kinds, not in rows that all face it', () => {
  const { figures } = createOpenWalkers(before),
    towards = figures.map(({ ax, az, yaw }) => (Math.sin(yaw) * -ax + Math.cos(yaw) * -az) / Math.hypot(ax, az)),
    share = test => towards.filter(test).length / figures.length,
    doing = role => figures.filter(one => one.role === role).length;
  assert.ok(figures.length >= 160, `${figures.length}`);
  assert.ok(share(cos => cos > 0.8) > 0.2 && share(cos => cos > 0.8) < 0.6, `${share(cos => cos > 0.8)} look at it`);
  assert.ok(share(cos => cos < 0) > 0.25, `${share(cos => cos < 0)} have their backs to it`);
  for (const role of ['snap', 'talk', 'wait', 'phone']) assert.ok(doing(role) > 5, `${doing(role)} ${role}`);
  for (const [i, one] of figures.entries())
    for (const other of figures.slice(i + 1)) assert.ok(Math.hypot(one.ax - other.ax, one.az - other.az) > 0.3, 'nobody stands in another');
});

test('those who stand look about, from the sight to a friend and down the street', () => {
  const walkers = createOpenWalkers(before),
    seen = walkers.figures.map(() => new Set());
  for (let t = 0; t < 60; t += 0.5) {
    walkers.update(0.5, t);
    walkers.figures.forEach(({ gaze }, i) => seen[i].add(Math.round(gaze.yaw * 5)));
  }
  assert.ok(seen.filter(looks => looks.size > 2).length > walkers.figures.length * 0.5);
});

test("how they stand is a world's own to say", () => {
  const parties = [{ share: 1, many: [2, 3], stand: 'huddle', roles: { wait: 1 }, first: 'snap', manner: 'high' }],
    { figures } = createOpenWalkers({ ...before, walking: { ...OPEN_WALKING, parties } });
  assert.ok(figures.every(({ role, manner }) => (role === 'snap' ? manner === 'high' : role === 'wait')));
  assert.throws(
    () => createOpenWalkers({ ...before, walking: { ...OPEN_WALKING, parties: [{ ...parties[0], stand: 'heap' }] } }),
    /abreast/,
  );
});

test('a town full of things is walked round as few are, and set down in no time', () => {
  const random = mulberry32(3),
    crowd = Array.from({ length: 6000 }, () => ({ x: random() * 900 + 100, z: random() * 900 + 100, r: 0.6 })),
    layer = createFootLayer({ heightAt: () => 0, blocks: [...crowd, { x: 0, z: 0, r: 1 }, { x: 1.2, z: 0, r: 0.5 }] }),
    way = footWay();
  layer.lay(way, { points: [[-10, 0], [10, 0]], length: 20, width: 5 }, 0, 1, 0); // prettier-ignore
  assert.ok(way.x.every((x, i) => Math.hypot(x, way.z[i]) > 0.999 && Math.hypot(x - 1.2, way.z[i]) > 0.499));
  assert.equal(way.x.at(-1), 10);
});
