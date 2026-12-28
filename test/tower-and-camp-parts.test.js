/** What stands in a tower and in a wrecked room, and what lies round a great camp: a winding stair, a floor's bed, a broken wheel, bones and far fires. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4 } from 'three';
import { GB } from '../geometry/builder/builder.js';
import { createUnitShapes } from '../geometry/builder/primitives.js';
import { layLavaFlow } from '../geometry/land/lava-flow.js';
import { asPlaces, roundPlaces } from '../geometry/ground/scattered-places.js';
import { hangDriedBody, layDriedBody } from '../geometry/props/dried-body.js';
import { distantFires } from '../geometry/props/distant-fires.js';
import { boneMound, litterBones } from '../geometry/props/littered-bones.js';
import { spreadMap } from '../geometry/props/map-parts.js';
import { carvedPawn } from '../geometry/props/map-pawns.js';
import { clampedStaff, wingedVane } from '../geometry/props/winged-vane.js';
import { createRemains } from '../geometry/props/remains.js';
import { TRAVOIS, buildTravois, buildTravoisStraps } from '../geometry/props/travois.js';
import { KIT_KEYS } from '../geometry/builder/house-kit-palette.js';
import { createHouseKit } from '../geometry/towns/house-kit.js';
import { windowRows } from '../geometry/towns/front-parts.js';
import { flagFloor } from '../geometry/towns/masonry-parts.js';
import { cartWheel } from '../geometry/towns/rough-parts.js';
import { needle } from '../geometry/towns/needle-parts.js';
import { SLAB_HEADS, standingSlab } from '../geometry/towns/slab-parts.js';
import { GeometryBuilder } from '../index.js';
import { signRows } from '../geometry/towns/wall-marks.js';
import { windingStair } from '../geometry/towns/winding-stair.js';
import { createGhostChains } from '../rendering/effects/ghost-chains.js';
import { createWallSheen } from '../rendering/effects/wall-sheen.js';

const shapes = createUnitShapes(),
  houses = createHouseKit({ shapes });
function corners(build) {
  const kit = houses.kitNew();
  build(houses.site({ ...kit, groundAt: () => 0 }, { seed: 5 }));
  return KIT_KEYS.flatMap(kind => [...kit[kind].p]);
}
// what is built of wood alone
function woodOf(build) {
  const kit = houses.kitNew();
  build(houses.site({ ...kit, groundAt: () => 0 }, { seed: 5 }));
  return [...kit.wood.p];
}
const reach = (points, axis) => {
  let [least, most] = [Infinity, -Infinity];
  for (let i = axis; i < points.length; i += 3) [least, most] = [Math.min(least, points[i]), Math.max(most, points[i])];
  return [least, most];
};

test('a winding stair climbs its whole height within its breadth, and hangs where it is told', () => {
  const told = { up: 2, high: 9, wide: 2.6, turns: 3, rail: 1 };
  let top;
  const made = corners(into => (top = windingStair(into, told).top)),
    [low, high] = reach(made, 1),
    [left, right] = reach(made, 0);
  assert.ok(low >= 1.99 && high > 11 && high < 12.2, `from ${low} to ${high}`);
  assert.ok(left > -1.5 && right < 1.5, `from ${left} to ${right}`);
  assert.ok(top);
  assert.ok(corners(into => windingStair(into, { ...told, rail: 0 })).length < made.length, 'without a rail there is less of it');
  assert.deepEqual(
    corners(into => windingStair(into, told)),
    made,
  );
});

test('a winding stair may have gratings for treads, a newel that stands over its top, and stop a visitor', () => {
  const told = { high: 5.6, wide: 3, turns: 1.7, rail: 0.9 };
  let solids;
  const whole = corners(into => windingStair(into, told)),
    grated = corners(into => (solids = windingStair(into, { ...told, pierced: true, above: 1.5, solid: true }).solids));
  assert.ok(grated.length > whole.length * 1.5);
  assert.ok(Math.abs(reach(grated, 1)[1] - 7.1) < 1e-3 && reach(grated, 0)[1] < 1.75);
  assert.equal(solids.length, 1);
  assert.equal(
    windingStair(
      createHouseKit({ shapes: createUnitShapes() }).site(createHouseKit({ shapes: createUnitShapes() }).kitNew(), { seed: 3 }),
      told,
    ).solids,
    undefined,
  );
});

test('a winding stair goes into a bare table of builders as into a house kit', () => {
  const trim = new GeometryBuilder(),
    told = { high: 5.6, wide: 3, turns: 1.7, pierced: true };
  windingStair({ trim }, told);
  assert.equal(trim.parts(false).position.length, corners(into => windingStair(into, told)).length);
});

test('a floor laid in a bed shows nothing under it in its joints, and keeps its level', () => {
  const told = { wide: 4, deep: 4 },
    bare = corners(into => flagFloor(into, told)),
    bedded = corners(into => flagFloor(into, { ...told, bed: 0x1d1a17 }));
  assert.ok(bedded.length > bare.length);
  assert.equal(reach(bedded, 1)[1], reach(bare, 1)[1]);
});

test('a broken wheel has lost a part of its rim, a whole one none', () => {
  const whole = corners(into => cartWheel(into, { spokes: 10 }));
  assert.deepEqual(
    corners(into => cartWheel(into, { spokes: 10, broken: 0 })),
    whole,
  );
  assert.ok(corners(into => cartWheel(into, { spokes: 10, broken: 0.3 })).length < whole.length);
  const alone = new GeometryBuilder(); // a thing by itself, with no house's shapes
  cartWheel({ wood: alone }, { wood: 0x5a4a3a });
  assert.ok(alone.count > 0);
});

test('places strewn round a middle keep their distance and what is in their way, and serve as a part’s places', () => {
  const places = roundPlaces({ count: 200, inner: 2, outer: 6, x: 10, z: -4, but: x => x > 14, seed: 3 });
  assert.ok(places.length > 100 && places.length < 200);
  for (const { x, z } of places) {
    const far = Math.hypot(x - 10, z + 4);
    assert.ok(far >= 2 && far <= 6 && x <= 14);
  }
  const [first] = asPlaces(places, ({ share }) => ({ up: share }));
  assert.deepEqual(first, { aside: places[0].x, ahead: places[0].z, turn: places[0].turn, up: places[0].share });
});

test('bones and far fires lie on the ground, one at each place', () => {
  const places = roundPlaces({ count: 60, outer: 30, seed: 8 }),
    groundAt = x => 5 + x * 0.1,
    bones = createRemains(),
    flames = new GB();
  litterBones(bones, shapes, places, { colorOf: () => [0.7, 0.66, 0.56], groundAt, skulls: 0.2 });
  assert.equal(bones.count, places.length);
  assert.ok(bones.shapes().length === 2, 'bones and skulls');
  distantFires(flames, shapes, places, { groundAt });
  const ups = reach([...flames.p], 1);
  assert.ok(ups[0] >= 1.9 && ups[1] <= 9, String(ups));
});

test('a mound of bones is highest in its middle and stays within its breadth', () => {
  const told = { x: 5, wide: 8, deep: 6, rise: 1, colorOf: () => [1, 1, 1], seed: 4 },
    bones = createRemains(),
    drawn = [];
  boneMound(bones, shapes, told);
  boneMound({ add: (shape, tone, place) => drawn.push(place.elements.slice(12, 15)) }, shapes, told);
  assert.equal(drawn.length, bones.count);
  const ups = held => drawn.filter(([x, , z]) => held(Math.hypot(x - 5, z))).map(([, y]) => y),
    near = ups(off => off < 0.8),
    far = ups(off => off > 3);
  const mean = values => values.reduce((sum, value) => sum + value, 0) / values.length;
  assert.ok(mean(near) > mean(far) + 0.5, `${mean(near)} in the middle, ${mean(far)} at the edge`);
  assert.ok(drawn.every(([x, , z]) => Math.hypot((x - 5) / 4, z / 3) < 1.6));
});

test('a standing slab has its height and breadth under every head, and refuses one it does not know', () => {
  for (const head of [...SLAB_HEADS, 'square']) {
    const made = corners(into => standingSlab(into, { wide: 1.2, high: 1.7, thick: 0.16, head, sunk: 0 })),
      [low, high] = reach(made, 1),
      [left, right] = reach(made, 0),
      [back, front] = reach(made, 2);
    assert.ok(Math.abs(low) < 0.03 && Math.abs(high - 1.7) < 0.04, `${head}: from ${low} to ${high}`);
    assert.ok(Math.abs(right - left - 1.2) < 0.02 && Math.abs(front - back - 0.16) < 1e-6, `${head}: ${right - left}, ${front - back}`);
  }
  assert.throws(() => corners(into => standingSlab(into, { head: 'onion' })), RangeError);
});

test('a withered needle keeps its front and its measures, and shrinks on its other sides', () => {
  const told = { wide: 2.6, head: 0.5, high: 9.5, sunk: 0.4 },
    whole = corners(into => needle(into, told)),
    withered = corners(into => needle(into, { ...told, withered: 0.6 }));
  for (const made of [whole, withered]) {
    assert.deepEqual(reach(made, 1).map(up => Math.round(up * 100) / 100), [-0.4, 9.5]); // prettier-ignore
    assert.ok(Math.abs(reach(made, 2)[1] - 1.3) < 1e-6);
  }
  const backAt = made => {
    let least = 0;
    for (let i = 0; i < made.length; i += 3) if (made[i + 1] > 3 && made[i + 1] < 6) least = Math.min(least, made[i + 2]);
    return -least;
  };
  assert.ok(backAt(withered) < backAt(whole) * 0.9, `${backAt(withered)} of ${backAt(whole)}`);
  // what is set on its face leans back as that does, and its rows shorten with it
  const signs = woodOf(into => signRows(into, { at: needle(into, told).face.at, columns: 9, rows: 11, line: 0.62, narrows: 0.64, stuff: 'wood' })), // prettier-ignore
    of = up => signs.filter((_, i) => i % 3 === 0 && signs[i + 2] > 0 && Math.abs(signs[i + 1] - up) < 0.2).map(Math.abs);
  assert.ok(Math.max(...of(6)) < Math.max(...of(0.2)) * 0.6);
});

test('ghost chains run from end to end in an arc, all in one draw', () => {
  const mesh = createGhostChains([
      { from: [0, 1, 0], to: [0, 1, 40], arch: 5 },
      { from: [3, 0, 0], to: [30, 0, 0] },
    ]),
    place = new Matrix4(),
    ups = [];
  for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, place);
    ups.push(place.elements[13]);
  }
  assert.ok(mesh.count > 80 && Math.abs(Math.max(...ups) - 6) < 0.1);
  assert.ok(mesh.material.transparent && !mesh.material.defines);
});

test('lava lies on its ground, within its field, the same each time', () => {
  const groundAt = x => x * 0.1,
    lay = more => {
      const flow = new GB();
      layLavaFlow(flow, shapes, { groundAt, wide: 40, deep: 30, out: 20, seed: 7, ...more });
      return [...flow.p];
    },
    made = lay();
  assert.deepEqual(lay(), made);
  for (let i = 0; i < made.length; i += 3) assert.ok(Math.abs(made[i + 1] - made[i] * 0.1) < 0.75, 'on the ground');
  assert.ok(reach(made, 0)[1] < 40 && reach(made, 2)[1] < 35);
  assert.ok(lay({ shape: { plates: 0 } }).length < made.length);
});

const drawnBy = draw => {
  const into = new GB();
  draw(into);
  return [...into.p];
};

test('a dried body hangs under its line, or lies where it fell', () => {
  const hung = reach(
      drawnBy(into => hangDriedBody(into, shapes, { x: 0, y: 6, z: 0, drop: 2 })),
      1,
    ),
    laid = reach(
      drawnBy(into => layDriedBody(into, shapes, { x: 0, y: 1, z: 0 })),
      1,
    );
  assert.ok(hung[1] <= 6.05 && hung[0] > 2 && hung[0] < 3, String(hung));
  assert.ok(laid[0] > 0.5 && laid[1] < 1.6, String(laid));
});

test('a travois reaches from its tail to the slings, and its straps lie over who is on it', () => {
  const frame = drawnBy(buildTravois),
    straps = drawnBy(buildTravoisStraps);
  assert.ok(reach(frame, 1)[0] <= TRAVOIS.tail + 0.05 && reach(frame, 1)[1] >= TRAVOIS.head);
  assert.ok(reach(straps, 2)[1] > 0.1 && reach(frame, 2)[1] < 0.15);
  assert.notDeepEqual(
    drawnBy(into => buildTravois(into, { shaft: 0x202020, spreadHead: 0.7 })),
    frame,
  );
});

test('a map lies flat within its sheet, its stones on its corners', () => {
  const map = drawnBy(into => spreadMap(into, { wide: 1.5, deep: 0.9 })),
    bare = drawnBy(into => spreadMap(into, { wide: 1.5, deep: 0.9, weights: 0, rivers: 0, roads: 0, towns: 0 }));
  assert.ok(map.length > bare.length);
  assert.ok(reach(map, 1)[1] < 0.06 && reach(map, 0)[1] <= 0.76 && reach(map, 2)[1] <= 0.46);
});

test('a sheen follows its line and the ground, bright at its foot and gone at its head', () => {
  const sheen = createWallSheen([[-10, 5], [10, 5], [10, -5], [-10, -5]], { closed: true, rise: 8, groundAt: x => x * 0.1 }), // prettier-ignore
    { position, color } = sheen.geometry.attributes;
  assert.equal(position.count % 2, 0);
  for (let i = 0; i < position.count; i += 2) {
    assert.ok(Math.abs(position.getY(i) - (position.getX(i) * 0.1 - 0.4)) < 1e-5);
    assert.ok(Math.abs(position.getY(i + 1) - position.getY(i) - 8) < 1e-5);
    assert.ok(color.getX(i) > 0 && color.getX(i + 1) === 0);
  }
});

test('a pawn stands on its foot, as high as it is told, whatever it is', () => {
  for (const kind of ['infantry', 'cavalry', 'command']) {
    const [low, high] = reach(
      drawnBy(into => carvedPawn(into, { origin: [2, 0.8, 1], kind, height: 0.16, color: [0.3, 0.1, 0.1] })),
      1,
    );
    assert.ok(Math.abs(low - 0.8) < 0.002 && high > 0.94 && high < 0.98, `${kind}: ${low} to ${high}`);
  }
});

test('a vane spans what it is told, and its staff ends where it turns', () => {
  for (const span of [1.5, 4]) {
    const [left, right] = reach(
      drawnBy(metal => wingedVane({ metal }, { span })),
      0,
    );
    assert.ok(Math.abs(right - left - span) < span * 0.03, `${right - left} for ${span}`);
  }
  drawnBy(metal => assert.equal(clampedStaff({ metal }, { high: 2 }).tip.at.elements[13], 2));
});

test('a pointed window fills the height it is told, as a round and a square one do, and stands under its own head', () => {
  const headOf = arched =>
      corners(into => windowRows(into, { columns: [0], sills: [1], wide: 1, high: 4, arched, coarse: true, empty: true })),
    [square, round, pointed] = [false, true, 'pointed'].map(headOf);
  // each ring stands a frame's breadth round its opening
  for (const made of [square, round, pointed]) assert.ok(Math.abs(reach(made, 1)[1] - 5.1) < 0.12, `${reach(made, 1)[1]}`);
  const widthAt = (points, share) => {
    const [least, most] = [4 + share, 5.3];
    let wide = 0;
    for (let i = 0; i < points.length; i += 3)
      if (points[i + 1] > least && points[i + 1] < most) wide = Math.max(wide, Math.abs(points[i]));
    return wide;
  };
  assert.ok(widthAt(pointed, 0.8) < widthAt(square, 0.8), 'a lancet narrows to its point');
  assert.notDeepEqual(pointed, round);
});
