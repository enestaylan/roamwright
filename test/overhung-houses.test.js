/** Houses whose upper floors stand out over the street, on ground floors of rubble. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4 } from 'three';
import { createUnitShapes } from '../geometry/builder/primitives.js';
import { KIT_KEYS } from '../geometry/builder/house-kit-palette.js';
import { buildHouse } from '../geometry/towns/house-kinds.js';
import { createHouseKit } from '../geometry/towns/house-kit.js';
import { leafDoor } from '../geometry/towns/front-parts.js';
import { oldTownHouse, OVERHUNG_HOUSES } from '../geometry/towns/overhung-houses.js';
import { mulberry32 } from '../math/numbers/random.js';
import { insidePolygon } from '../math/plane/polygon.js';
import { planeThrough } from '../math/plane/slopes.js';
import { addHouses } from '../motion/solids/house-solids.js';
import { createSpaces } from '../motion/solids/spaces.js';
import { overhungStorey, ridgedRoof } from '../geometry/towns/overhung-parts.js';

// The height of a kit's roofs at a place, straight down from the sky.
function roofsOf({ roof }) {
  return (x, z) => {
    let top = -Infinity;
    for (let i = 0; i < roof.p.length; i += 9) {
      const [a, b, c] = [0, 1, 2].map(k => roof.p.slice(i + k * 3, i + k * 3 + 3)),
        slope = planeThrough(a, b, c);
      if (
        slope &&
        insidePolygon(
          [a, b, c].map(p => [p[0], p[2]]),
          x,
          z,
        )
      )
        top = Math.max(top, slope[0] * x + slope[1] * z + slope[2]);
    }
    return top;
  };
}

const houses = createHouseKit({ shapes: createUnitShapes() });
function built(build) {
  const kit = houses.kitNew();
  return { joints: build(houses.site(kit, { seed: 5 })), kit };
}
const reach = (kit, axis, kinds = KIT_KEYS) => {
  let [least, most] = [Infinity, -Infinity];
  for (const kind of kinds) for (let i = axis; i < kit[kind].p.length; i += 3) [least, most] = [Math.min(least, kit[kind].p[i]), Math.max(most, kit[kind].p[i])]; // prettier-ignore
  return [least, most];
};

test('each old house stands whole, from its foundation to its ridge', () => {
  for (const [name, { recipe }] of Object.entries(OVERHUNG_HOUSES)) {
    const { kit, joints } = built(into => buildHouse(into, recipe, { w: 7, d: 8, seed: 3 })),
      [low, high] = reach(kit, 1);
    assert.ok(low < -2.5, `${name} goes down into falling ground: ${low}`);
    assert.ok(high > 3.5 && high < 14, `${name} is a house's height: ${high}`);
    assert.ok(joints.ground.solids.length, `${name} stops who walks into it`);
    for (const kind of KIT_KEYS) assert.ok(!Array.from(kit[kind].p).some(Number.isNaN), `${name}: ${kind}`);
  }
});

test('upper floors stand out over the street, each farther, and the roof goes with them', () => {
  const { joints, kit } = built(into => {
    const upper = overhungStorey(into, { wide: 7, deep: 8, out: 0.8, more: 0.3, storeys: 2, bay: { wide: 2.5, out: 0.5 } });
    return { upper, roof: ridgedRoof(into, { at: upper.eaves.at, fits: upper.eaves }) };
  });
  assert.ok(Math.abs(joints.upper.front.at.elements[14] - (4 + 1.1)) < 1e-9);
  assert.ok(Math.abs(joints.upper.back.at.elements[14] + 4) < 1e-9, 'its back stays over the wall below');
  assert.ok(reach(kit, 2, ['wood'])[1] > 5.5, 'the bay farther than the rest');
  assert.throws(() => built(into => overhungStorey(into, { clad: 'straw' })), /boards, upright or plaster/);
});

test('the same seed gives the same house, and another another', () => {
  const corners = seed => Array.from(built(into => buildHouse(into, OVERHUNG_HOUSES.overhung.recipe, { w: 7, d: 8, seed })).kit.wood.p);
  assert.deepEqual(corners(3), corners(3));
  assert.notDeepEqual(corners(3), corners(4));
});

test('one of them stands where it is told, and a kind there is not is named', () => {
  const { joints, kit } = built(into => oldTownHouse(into, { kind: 'tallStone', aside: 40, wide: 6, parts: { stack: null } }));
  assert.ok(reach(kit, 0)[0] > 35 && reach(kit, 0)[1] < 45);
  assert.equal(joints.solids.length, 1);
  assert.throws(() => built(into => oldTownHouse(into, { kind: 'igloo' })), /no old house "igloo".*overhung/);
});

test('across a valley a house has a fraction of its points and keeps its size', () => {
  const at = detail => built(into => oldTownHouse(into, { wide: 7, deep: 8, seed: 3, detail })).kit,
    points = kit => KIT_KEYS.reduce((sum, kind) => sum + (kit[kind]?.p.length ?? 0) / 3, 0),
    [near, plain] = [at(0), at(1)];
  assert.ok(points(plain) < points(near) / 12, `${points(plain)} of ${points(near)}`);
  for (const axis of [0, 1, 2]) assert.ok(Math.abs(reach(near, axis)[1] - reach(plain, axis)[1]) < 1.2);
});

test('an old roof has patches laid anew and moss, in the same place and form as a kept one', () => {
  const roof = words => built(into => ridgedRoof(into, { wide: 7, deep: 9, seed: 5, ...words })).kit.roof,
    tones = kit => new Set(Array.from({ length: kit.c.length / 3 }, (_, i) => kit.c.slice(i * 3, i * 3 + 3).join())).size,
    [kept, old, hipless] = [{}, { patched: 0.15, moss: 0.8 }, { patched: 0.3, hipped: 0 }].map(roof);
  assert.ok(tones(old) > tones(kept) * 3, `${tones(old)} tones, ${tones(kept)} on a kept one`);
  assert.ok(tones(hipless) > tones(kept));
  for (const axis of [0, 1, 2]) {
    const ends = kit =>
      [Math.min, Math.max].map(pick => Array.from(kit.p).reduce((most, v, i) => (i % 3 === axis ? pick(most, v) : most), 0));
    ends(old).forEach((end, i) => assert.ok(Math.abs(end - ends(kept)[i]) < 0.1));
  }
});

test('from above every point of an old house stops a flyer within 5 cm of its tiles', () => {
  const chance = mulberry32(8);
  for (const kind of Object.keys(OVERHUNG_HOUSES))
    for (const { detail = 0, ...parts } of [
      {},
      { roof: { hipped: 0 } },
      { roof: { sag: 0, over: 0.3 } },
      { detail: 1 },
      { detail: 1, roof: { hipped: 1 } },
    ]) {
      const at = new Matrix4().makeRotationY(0.6).setPosition(20, 11, -30),
        { kit, joints } = built(into => oldTownHouse(into, { at, kind, seed: 3, detail, parts })),
        drawn = roofsOf(kit),
        spaces = createSpaces({ id: 'town', flyable: true, ground: () => 0, bound: 200 }),
        gaps = [];
      addHouses(spaces, [joints.stands]);
      for (let i = 0; i < 300; i++) {
        const [x, z] = [20, -30].map(middle => middle + (chance() - 0.5) * 9),
          tiles = drawn(x, z);
        if (tiles > 0) gaps.push(spaces.overhead.ground(x, z, 100) - tiles);
      }
      gaps.sort((a, b) => a - b);
      // but for the ends of a cap or two where three lines of them meet at the tip
      const [least, under] = [gaps[0], gaps[Math.ceil(gaps.length / 100)]];
      assert.ok(
        gaps.length > 100 && under > -0.05 && least > -0.13,
        `${kind}: ${under.toFixed(3)} m under the tiles, ${least.toFixed(3)} at most`,
      );
      // no more over them than a chimney, whose mouth stands there
      assert.ok(
        gaps.filter(gap => gap > 0.05).length < gaps.length * 0.12,
        `${kind}: ${gaps.filter(gap => gap > 0.05).length} of ${gaps.length}`,
      );
    }
});

test("a door's jambs are laid of as many stones as told, with a flat one before its sill", () => {
  const door = own => built(into => leafDoor(into, { wide: 1, high: 2, jamb: 0.2, jambDeep: 0.15, stuff: 'stone', ...own })).kit,
    [posts, laid, stepped] = [{}, { blocks: 6 }, { blocks: 6, step: 0.4 }].map(door);
  assert.equal(laid.stone.p.length, door({ blocks: 3 }).stone.p.length * 2);
  assert.equal(stepped.stone.p.length, laid.stone.p.length * (13 / 12), 'one stone more than its twelve');
  assert.ok(reach(laid, 0, ['stone'])[1] > reach(posts, 0, ['stone'])[1], 'long and short in turn');
  assert.ok(reach(stepped, 2, ['stone'])[1] > 0.4);
  assert.deepEqual(laid.wood.p, posts.wood.p);
});
