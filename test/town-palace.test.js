import assert from 'node:assert/strict';
import test from 'node:test';
import { createTownPalace } from '../geometry/town-palace.js';
import { mulberry32, pickR } from '../math/random.js';

const keep = { u: 10, v: 40, w: 90, d: 80, col: 0xd8c8a8, dome: 0x6a9ab0 };

function record() {
  const calls = [],
    log =
      name =>
      (...args) =>
        calls.push([name, ...args.filter(a => typeof a !== 'function' && typeof a !== 'object')]),
    houses = [],
    outlines = [];
  const kit = createTownPalace({
    placeHouse: (K, R, u, v, o) => houses.push({ u, v, ...o }),
    courtWall: log('wall'),
    gateway: log('gateway'),
    noteGateway: log('noteGateway'),
    fountain: log('fountain'),
    setDown: (K, R, u, v, rot, build) => {
      calls.push(['setDown', u, v, rot]);
      build({});
    },
    props: { standard: log('standard'), trough: log('trough'), well: log('well') },
    outlinePath: (id, points) => outlines.push([id, points]),
    palette: { fired: [0xb08050, 0xa07048], domes: [0x5080a0], timber: [0x604020] },
    pick: pickR,
    color: (hex, jitter = 0, R) => (R ? hex + Math.round((R() - 0.5) * jitter * 100) : hex),
  });
  return { kit, calls, houses, outlines };
}

function townKit(over = {}) {
  return {
    p: { keep: { ...keep, ...over }, wall: 0xc0a080 },
    f: { yaw: 0.3 },
    Y: () => 2,
    solid() {},
    doors: [],
  };
}

test('a palace builds its hall, gateway, wings, towers, fountain and palms, the same on every build', () => {
  const build = () => {
    const { kit, calls, houses } = record(),
      palms = [];
    kit.townPalace(townKit(), mulberry32(3), palms);
    return { calls, houses, palms };
  };
  const first = build();
  assert.deepEqual(build(), first);
  const hall = first.houses[0];
  assert.equal(hall.w, 40);
  assert.equal(hall.district, 'estates');
  assert.ok(hall.dome, 'the great hall is domed');
  assert.equal(first.houses.length, 8);
  assert.ok(first.calls.some(c => c[0] === 'gateway'));
  assert.ok(first.calls.some(c => c[0] === 'fountain'));
  assert.ok(first.palms.length > 0);
  for (const [u, v] of first.palms) {
    assert.ok(Math.abs(u - keep.u) < keep.w / 2 && Math.abs(v - keep.v) < keep.d / 2, 'palms stay inside the court');
  }
});

test("in a town with a dome look a palace's domes take it without the houses' saucer, its towers' too", () => {
  const { kit, houses } = record(),
    look = { rise: 0.9, lantern: 9, saucer: { under: 4.5, rise: 0.5, drum: 0.8 } };
  kit.townPalace({ ...townKit(), domeLook: look }, mulberry32(3), []);
  const domed = houses.filter(h => h.dome);
  assert.ok(domed.length >= 3, 'the hall and the watch towers are domed');
  for (const h of domed) assert.deepEqual(h.domeLook, { ...look, saucer: null });
  const plain = record();
  plain.kit.townPalace(townKit(), mulberry32(3), []);
  assert.ok(
    plain.houses.every(h => !('domeLook' in h)),
    'a town with no look gives none',
  );
});

test('a keep turns its parts with the town and a fort lights its doors on the tower side', () => {
  const { kit, houses } = record(),
    K = townKit();
  kit.townKeep(K, mulberry32(4));
  assert.ok(houses.every(h => h.rot !== undefined && h.crenel));
  assert.equal(houses[0].rot, 0.3);

  for (const side of [1, -1]) {
    const fort = record(),
      F = townKit({ tower: side });
    fort.kit.townFort(F, mulberry32(5));
    assert.equal(F.doors.length, 1);
    assert.equal(F.doors[0].lamps.length, 4);
    assert.equal(F.doors[0].fires.length, 2);
    assert.equal(Math.sign(fort.houses[0].u - keep.u), side, 'the corner tower stands on the tower side');
    assert.ok(fort.houses.every(h => h.district === 'port'));
    assert.ok(fort.calls.some(c => c[0] === 'well') && fort.calls.some(c => c[0] === 'trough'));
  }
});

test('the hall outline rings the great hall at its foot and its eaves', () => {
  const { kit, outlines } = record(),
    frame = { plan: { keep }, world: (u, v) => [u * 2, v * 2] };
  kit.hallOutline('hall', frame, () => 5);
  assert.equal(outlines.length, 2);
  const [foot, eaves] = outlines.map(([, points]) => points);
  assert.equal(foot.length, 5);
  assert.deepEqual(foot[0], foot[4]);
  assert.ok(eaves[0][1] > foot[0][1]);
  assert.equal(foot[1][0] - foot[0][0], 80);
});
