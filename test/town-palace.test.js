import assert from 'node:assert/strict';
import test from 'node:test';
import { createTownPalace } from '../geometry/towns/town-palace.js';
import { mulberry32, pickR } from '../math/numbers/random.js';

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

test("a fort given to townFort stands where it says, in its curtain's colour, and leaves the town's keep alone", () => {
  const outpost = { u: -300, v: 520, w: 44, d: 40, col: 0xd0c8b0, dome: 0x8a8070, tower: -1, wall: 0xe0d8c8 };
  const own = record(),
    K = townKit();
  own.kit.townFort(K, mulberry32(6));
  const out = record(),
    O = townKit();
  out.kit.townFort(O, mulberry32(6), outpost);
  assert.equal(O.doors.length, 1);
  // every part stands inside the fort, the tower on the fort's own side, its watch fires before its gate (toward −v)
  assert.equal(out.houses.length, 4);
  assert.equal(Math.sign(out.houses[0].u - outpost.u), -1);
  assert.ok(out.houses.every(h => Math.abs(h.u - outpost.u) < outpost.w / 2 && Math.abs(h.v - outpost.v) < outpost.d / 2));
  assert.deepEqual(
    out.calls.find(c => c[0] === 'wall'),
    ['wall', outpost.u, outpost.v, outpost.w, outpost.d, 7.5, outpost.wall],
  );
  assert.deepEqual(
    own.calls.find(c => c[0] === 'wall'),
    ['wall', keep.u, keep.v, keep.w, keep.d, 7.5, 0xc0a080],
    'without a fort the keep is the fort, in the town wall',
  );
  assert.ok(O.doors[0].fires.every(([u, v]) => Math.abs(u - outpost.u) < outpost.w / 2 && v < outpost.v));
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

test("a plan names its keep's form, a world adds its own by name, and an unknown name is refused", () => {
  const built = (form, forms) => {
    const { kit, houses, calls } = record();
    kit.raiseKeep(townKit(form && { form }), mulberry32(8), [], forms);
    return { houses: houses.length, wall: calls.find(c => c[0] === 'wall')?.[5] };
  };
  assert.deepEqual(built(), built('palace'));
  assert.deepEqual([built('palace').wall, built('keep').wall, built('fort').wall], [12, 10, 7.5]);
  let own = 0;
  assert.equal(built('ziggurat', { ziggurat: () => own++ }).houses, 0);
  assert.equal(built('fort', { fort: () => own++ }).houses, 0, "a world's form takes the place of the engine's");
  assert.equal(own, 2);
  assert.throws(() => built('zigurat', { ziggurat: () => own++ }), /zigurat/);
});
