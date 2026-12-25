import assert from 'node:assert/strict';
import test from 'node:test';
import { createDryBasin } from '../geometry/land/land-dry-basin.js';
import { createDuneField, createSandRidges, DUNE_FIELD_SHAPE } from '../geometry/land/land-dunes.js';
import { createNoise } from '../math/numbers/noise.js';
import { createHash } from '../math/numbers/random.js';

const { fbm, vnoise } = createNoise(11);
const hash2 = createHash(11);

// A basin 2 km across at the origin, its bed 10 m up, with one wadi from the plain to the bed and one mesa on the bed.
const plan = {
  x: 0,
  z: 0,
  radius: 1000,
  wallWidth: 100,
  wind: [3, 4],
  west: -1500,
  beyond: 800,
  rim: 150,
  bed: 400,
  floor: 10,
  shores: [12, 8, 4],
  wadis: [
    [
      [0, 1100],
      [40, 900],
      [0, 700],
      [30, 450],
    ],
  ],
  mesas: [{ x: 250, z: -150, r: 70, h: 30, stretch: 1.4, bearing: 0.4 }],
};
function basin() {
  const dunes = createDuneField({ vnoise, hash2 }),
    made = createDryBasin({ fbm, vnoise, dunes });
  made.layOut(plan);
  return { made, dunes };
}

test('a sand sea has dunes at its heart and only streaks of sand at its edge', () => {
  const dunes = createDuneField({ vnoise, hash2 });
  dunes.layOut({ wind: [3, 4], x: 0, z: 0 });
  let highest = 0,
    atEdge = 0,
    slips = 0;
  for (let i = 0; i < 4000; i++) {
    const x = (hash2(i, 0, 1) - 0.5) * 3000,
      z = (hash2(i, 1, 1) - 0.5) * 3000;
    dunes.at(x, z, 1);
    assert.ok(dunes.dune.rise >= 0 && dunes.dune.sand >= 0.6 && dunes.dune.sand <= 1);
    highest = Math.max(highest, dunes.dune.rise);
    slips += dunes.dune.slip > 0.5 ? 1 : 0;
    dunes.at(x, z, 0);
    atEdge = Math.max(atEdge, dunes.dune.rise);
    assert.equal(dunes.dune.slip, 0);
  }
  assert.ok(highest > 15 && highest < 60, `dunes stand some tens of metres high (${highest})`);
  assert.ok(atEdge < 3, `at the edge only streaks and ripples of sand lie on the floor (${atEdge})`);
  assert.ok(slips > 100 && slips < 2000, `a share of the heart is slip face (${slips} of 4000)`);
});

test("a dune's slip face is no steeper than loose sand lies", () => {
  const dunes = createDuneField({ vnoise, hash2 });
  dunes.layOut({ wind: [1, 0], x: 0, z: 0 });
  // down the wind across rows of crescents, well to the crescents' side of the sand sea
  // (the small dunes that ride a dune's back end at its crest, so the first step onto a face is left out)
  let steepest = 0,
    before = null,
    wasFace = false;
  for (let x = 0; x < 2000; x += 0.5) {
    dunes.at(x, -2000, 1);
    const onFace = dunes.dune.slip > 0.99;
    if (onFace && wasFace) steepest = Math.max(steepest, (before - dunes.dune.rise) / 0.5);
    before = dunes.dune.rise;
    wasFace = onFace;
  }
  assert.ok(steepest > 0.3, 'the slip faces are found');
  assert.ok(steepest < DUNE_FIELD_SHAPE.repose + 0.25, `the face falls at about the angle of repose (${steepest})`);
});

test('the dunes turn with the wind', () => {
  const east = createDuneField({ vnoise, hash2 }),
    north = createDuneField({ vnoise, hash2 });
  east.layOut({ wind: [9, 0], x: 100, z: 50 });
  north.layOut({ wind: [0, -2], x: 100, z: 50 });
  east.at(400, 300, 1);
  north.at(400, 300, 1);
  assert.notEqual(east.dune.rise, north.dune.rise);
  // the wind's length does not matter
  const again = createDuneField({ vnoise, hash2 });
  again.layOut({ wind: [1, 0], x: 100, z: 50 });
  again.at(400, 300, 1);
  assert.equal(again.dune.rise, east.dune.rise);
});

test('a sand sheet has low ridges, as high as the sand lies thick', () => {
  const ridges = createSandRidges({ fbm });
  let highest = 0;
  for (let x = 0; x < 1500; x += 3) {
    const h = ridges(x, 0.4 * x, 1);
    assert.ok(h >= 0);
    highest = Math.max(highest, h);
    assert.equal(ridges(x, 0.4 * x, 0.25), 0.25 * h);
    assert.equal(ridges(x, 0.4 * x, 0), 0);
  }
  assert.ok(highest > 8 && highest < 22, `${highest}`);
});

test('a dried basin steps down over its old shorelines to a level bed', () => {
  const { made } = basin();
  assert.equal(made.within(0, 0), 1);
  assert.equal(made.within(0, -1200), 0);
  assert.equal(made.insideWall(0, -960), 0, 'under the wall the ground is left as the land made it');
  assert.equal(made.insideWall(0, -800), 1);
  assert.equal(made.pastEdge(-3000, 0), 1, 'it runs on to the west as a valley');
  assert.equal(made.pastEdge(-3000, 990), 0);
  // down the old shore along a line clear of the wadi: never above the plain, and lower terrace by terrace
  const PLAIN = 40;
  let last = PLAIN;
  const levels = [];
  for (let z = -850; z < -600; z += 2) {
    const t = made.shoreAt(0, z);
    if (t <= 0 || t >= 1) continue;
    const h = made.groundAt(0, z, t, PLAIN, 0);
    assert.ok(h <= PLAIN && h >= plan.floor - 2);
    levels.push(h);
    last = h;
  }
  assert.ok(levels.length > 20);
  assert.ok(levels[0] > levels.at(-1) + 5, 'the terraces fall towards the bed');
  assert.ok(last < plan.floor + plan.shores[0] + 1);
  // outside the highest shoreline the plain is left with its own dunes, which die out as the shoreline is neared
  assert.equal(made.groundAt(0, -990, -1, PLAIN, 3), PLAIN + 3);
  assert.equal(made.groundAt(0, -990, 0, PLAIN, 3), PLAIN);
  assert.equal(made.ground.sand, 1);
});

test('on the bed lie sand, gravel and salt, and a mesa stands out of it', () => {
  const { made } = basin(),
    [mesa] = made.mapMesas,
    top = made.groundAt(mesa.x, mesa.z, made.shoreAt(mesa.x, mesa.z), 40, 0);
  assert.equal(made.mapMesas.length, 1);
  assert.ok(made.shoreAt(mesa.x, mesa.z) > 1, 'the mesa stands on the bed');
  assert.ok(top > plan.floor + 15, `the mesa's cap stands over the bed (${top})`);
  assert.ok(made.ground.rock > 0.9 && made.ground.sand < 0.1);
  for (const [x, z] of [
    [-100, 60],
    [300, 300],
    [-350, -200],
    [120, -420],
  ]) {
    made.groundAt(x, z, made.shoreAt(x, z), 40, 0);
    const { sand, gravel, salt, rock } = made.ground;
    for (const share of [sand, gravel, salt, rock]) assert.ok(share >= 0 && share <= 1);
    assert.ok(sand + gravel + salt + rock > 0.5, 'something lies on every part of the bed');
  }
  // its ragged outline: the cliff's foot lies outside its brow, on every bearing
  for (let a = 0; a < 6.28; a += 0.4) {
    const foot = made.mesaEdge(mesa, a, made.cliffFoot),
      brow = made.mesaEdge(mesa, a, made.cliffBrow);
    assert.ok(foot > brow && brow > 10 && foot < mesa.r * 2.6);
  }
});

test('a wadi cuts the terraces and never climbs on its way down', () => {
  const { made } = basin();
  // along the wadi's line the ground lies under the terrace beside it
  let cut = 0;
  for (const [x, z] of [
    [40, 900],
    [15, 800],
    [0, 700],
  ]) {
    const t = made.shoreAt(x, z);
    if (t <= 0 || t >= 1) continue;
    const inWadi = made.groundAt(x, z, t, 40, 0),
      beside = made.groundAt(x + 120, z, made.shoreAt(x + 120, z), 40, 0);
    if (inWadi < beside - 1) cut++;
  }
  assert.ok(cut >= 1, 'the wadi lies under the terrace it crosses');
});

test('a basin laid out again starts afresh', () => {
  const { made } = basin();
  made.layOut({ ...plan, mesas: [], wadis: plan.wadis });
  assert.equal(made.mapMesas.length, 0);
  made.layOut({ ...plan, mesas: [{ ...plan.mesas[0], x: -1490 }] });
  assert.equal(made.mapMesas.length, 0, 'a mesa past the western edge is not on the land');
});

test('the western far edge flattens dunes into sand without spawning a salt-pan band', () => {
  const { made } = basin();
  const westEdge = plan.west - plan.beyond + 10;
  for (const z of [-150, 0, 150]) {
    const t = made.shoreAt(westEdge, z);
    assert.ok(t > 2, 'deep inside the basin Z-band');
    made.groundAt(westEdge, z, t, 40, 0);
    assert.ok(made.ground.sand > 0.9, 'the far western edge remains sandy rather than bare gravel');
    assert.equal(made.ground.salt, 0, 'no artificial salt pan forms along the western border');
  }
});
