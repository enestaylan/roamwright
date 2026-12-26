/** Squat towers of rough slabs with openings and fossils in their faces, soot over an opening, and boards that are poles. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { createUnitShapes } from '../geometry/builder/primitives.js';
import { buildHouse } from '../geometry/towns/house-kinds.js';
import { wallSoot } from '../geometry/towns/front-parts.js';
import { KIT_KEYS } from '../geometry/builder/house-kit-palette.js';
import { createHouseKit } from '../geometry/towns/house-kit.js';
import { fossils, rakedShape, rakedWalls } from '../geometry/towns/raked-parts.js';
import { boarding } from '../geometry/towns/woodwork-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
function built(build) {
  const kit = houses.kitNew(),
    joints = build(houses.site(kit, { seed: 3 }));
  return { joints, corners: KIT_KEYS.flatMap(kind => [...kit[kind].p]) };
}
const span = (corners, axis, keeps = () => true) => {
    const along = [];
    for (let i = 0; i < corners.length; i += 3) if (keeps(corners.slice(i, i + 3))) along.push(corners[i + axis]);
    return [Math.min(...along), Math.max(...along)];
  },
  close = (a, b, by, words) => assert.ok(Math.abs(a - b) <= by, `${words}: ${a}, not ${b}`),
  TOWER = { wide: 10, high: 12, head: 0.4, lean: 2, bowed: 0, uneven: 0, corners: 0, proud: 0, sunk: 0 };

test('raked walls draw in to their head and lean over their front, and say where a roof lies', () => {
  const { joints, corners } = built(into => rakedWalls(into, TOWER)),
    [low, high] = span(corners, 1);
  close(low, 0, 0.1, 'its foot');
  close(high, 12, 0.3, 'its head');
  const [back, front] = span(corners, 2, ([, y]) => y > 11.4);
  close((back + front) / 2, 2, 0.3, 'the head is over the front');
  close(front - back, 4, 0.6, 'and four tenths as wide as the foot');
  const top = new Vector3().setFromMatrixPosition(joints.top.at);
  assert.deepEqual([top.x, top.y, top.z], [0, 12, 2]);
  close(joints.top.wide, 4, 1e-6, 'the roof it takes');
  assert.equal(joints.solids.length, 1);
});

test('an opening is left where a spot has a size, a spot without one is only a place, and a wrong face is refused', () => {
  const window = { face: 'front', up: 6, along: 1, wide: 1.6, high: 1.4 },
    before = ([x, y, z]) => z > 0 && y > 6.35 && y < 7 && Math.abs(x - 1) < 0.7,
    many = spots => {
      const { corners } = built(into => rakedWalls(into, { ...TOWER, slab: 0.5, packing: 0x222222, spots }));
      let inside = 0;
      for (let i = 0; i < corners.length; i += 3) if (before(corners.slice(i, i + 3))) inside++;
      return inside;
    };
  assert.ok(many([]) > 0);
  assert.equal(many([window]), 0, 'nothing stands in it');
  assert.equal(many([{ face: 'front', up: 6 }]), many([]));
  const { joints } = built(into => rakedWalls(into, { ...TOWER, spots: [window, { face: 'back' }] })),
    [front, back] = joints.spots.map(({ at }) => at.elements);
  close(front[13], 6, 1e-6, 'as high as told');
  close(front[12], 1, 1e-6, 'and as far along');
  assert.ok(back[14] < -4.9 && back[10] < -0.99, 'the back looks backwards');
  assert.throws(() => built(into => rakedWalls(into, { spots: [{ face: 'side' }] })), /not the "side"/);
});

test('a coat over the lower courses follows the walls it covers, and the two together are the whole', () => {
  const part = more => built(into => rakedWalls(into, { ...TOWER, bowed: 1, ...more })).corners.length;
  assert.equal(part({ to: 0.5 }) + part({ from: 0.5 }), part({}));
  const shape = rakedShape({ ...TOWER, course: 0.7, rake: 0.7, seed: 3 });
  close(shape.half(0, 0), 5, 1e-6, 'its foot');
  assert.deepEqual(
    shape.spot(1, 0, 2, 5).map(value => Math.round(value * 100) / 100),
    [5, -2],
  );
});

test('fossils stand out of the faces of a tower, keep off its openings, and refuse what is no face', () => {
  const recipe = {
      walls: { part: rakedWalls, ...TOWER, spots: [{ face: 'front', up: 4, wide: 3, high: 3 }] },
      shells: { part: fossils, on: 'walls.faces', count: 200, stuff: 'rubble' },
    },
    kit = houses.kitNew();
  buildHouse(houses.site(kit, { seed: 3 }), recipe, {});
  const corners = [...kit.rubble.p],
    shape = rakedShape({ ...TOWER, course: 0.7, rake: 0.7, seed: 1 });
  assert.ok(corners.length > 1000);
  for (let i = 0; i < corners.length; i += 3) {
    const [x, y, z] = corners.slice(i, i + 3),
      [, middle] = shape.middle(y),
      out = Math.max(Math.abs(x), Math.abs(z - middle)) - shape.half(y, 0);
    assert.ok(out > -0.6 && out < 0.7, `on the wall, not ${out} from it`);
    assert.ok(!(z - middle > Math.abs(x) && Math.abs(x) < 1.4 && y > 4.1 && y < 6.9), 'not over the opening');
  }
  assert.throws(() => built(into => fossils(into, {})), /how wide and high/);
});

test('soot climbs from the foot of what it is told, and smudges as much of that as it is told', () => {
  const { corners } = built(into => wallSoot(into, { wide: 2, high: 4, uneven: 0, up: 1 })),
    [low, high] = span(corners, 1);
  close(low, 1, 0.3, 'from the opening up');
  assert.ok(high > 3 && high < 5.5, `up to ${high}`);
  const thick = built(into => wallSoot(into, { wide: 2, high: 4, uneven: 0, up: 1, coats: 4 })).corners;
  assert.equal(thick.length, 4 * corners.length, 'a room that burned out leaves its smoke four times over');
  const clear = built(into => wallSoot(into, { wide: 2, high: 4, uneven: 0, up: 1, smudge: 0 })).corners;
  assert.ok(clear.length < corners.length);
});

test('boards may be poles, lying on what is under them or standing', () => {
  const lying = built(into => boarding(into, { wide: 2, long: 3, count: 10, round: true, seam: 0 })).corners;
  close(span(lying, 1)[0], 0, 0.02, 'on the ground');
  close(span(lying, 1)[1], 0.2, 0.03, 'as thick as they are wide apart');
  close(span(lying, 2)[1] - span(lying, 2)[0], 3, 0.02, 'as long as told');
  const standing = built(into => boarding(into, { wide: 2, long: 3, count: 10, round: true, stands: true })).corners;
  close(span(standing, 1)[1], 3, 0.02, 'as high as told');
});
