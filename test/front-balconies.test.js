import assert from 'node:assert/strict';
import test from 'node:test';
import { buildOutside } from '../geometry/premises/building-outside.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { CityFaces, wallFrame } from '../geometry/builder/city-surface.js';
import { balconyBays, balconyDoors, balconyPlaces, buildFrontBalconies } from '../geometry/premises/front-balconies.js';
import { houseBody } from '../geometry/premises/house-body.js';

const flats = balconies =>
  readBuilding(
    houseBody(
      { points: [[0, 0], [0, 12], [30, 12], [30, 0]], storeys: [3, 3, 3], colour: 0xe8e2d2, look: 'flats', y: 0, roof: { kind: 'pitched', slope: 0.5, eave: 0.6 } }, // prettier-ignore
      { looks: { flats: { windows: { every: 3, width: 1.2, sill: 0.9, head: 2.3 }, balconies } }, groundAt: () => 0 },
    ),
  );

test('a house of flats has its balconies one over another, a glass door onto each and no window in their way', () => {
  const plain = buildOutside(flats()),
    building = flats({ every: 9, wide: 5, least: 15, depth: 1.3, things: { plants: 0.6, washing: 0.5 } }),
    { faces, panes, painted } = buildOutside(building),
    long = building.fronts.filter(({ holes }) => holes.some(({ isOnto }) => isOnto));
  assert.equal(long.length, 2, 'the short sides have none');
  for (const front of long) {
    const onto = front.holes.filter(({ isOnto }) => isOnto);
    assert.equal(new Set(onto.map(({ storey }) => storey)).size, 2); // over the ground floor
    for (const door of onto)
      for (const hole of front.holes)
        assert.ok(hole === door || hole.storey !== door.storey || hole.u1 < door.u0 - 0.5 || hole.u0 > door.u1 + 0.5);
  }
  assert.ok(faces.faces > plain.faces.faces + 200);
  assert.equal(painted.faces, panes.length);
  // they stand out of the wall
  const { position } = faces.parts();
  let out = 0;
  for (let i = 0; i < position.length; i += 3) out = Math.max(out, position[i + 2] - 12);
  assert.ok(out > 1.25, `${out} m`);
});

test('one that is glazed in has a pane that is always painted, in the order of the panes', () => {
  const { panes, painted } = buildOutside(flats({ every: 9, wide: 5, least: 15, kinds: 'closed' }));
  assert.equal(painted.faces, panes.length);
  panes.forEach(({ first }, i) => assert.equal(first, i));
  assert.ok(panes.some(({ cells, isDoor }) => !cells.length && !isDoor));
});

test('those side by side and over one another are one bay, with one frame round it', () => {
  const told = { at: [3, 6, 9, 18, 21], wide: 3, from: 1 },
    bays = balconyBays(balconyPlaces(told, { length: 30, levels: [0, 3, 6, 9] }));
  assert.deepEqual(bays, [
    { u0: 1.5, u1: 10.5, first: 1, last: 2 },
    { u0: 16.5, u1: 22.5, first: 1, last: 2 },
  ]);
  const cheeks = { thick: 0.08, surface: 'metal', colour: 0x55585a },
    count = more => buildOutside(flats({ ...told, least: 15, kinds: 'tubes', cheeks, ...more })).faces.faces;
  // on both long walls two bays, each of two sides, a head and a foot
  const more = count({ surround: { thick: 0.25 } }) - count();
  assert.ok(more >= 2 * 2 * (2 * 5 + 2 * 3) && more < 120, `${more}`);
  assert.throws(() => count({ kinds: 'rail' }), /of the kind "rail"/);
});

test('one open screen per shared side, supported from the slab to the next slab or frame', () => {
  const balconies = {
      at: [9, 3, 6, 12.1],
      wide: 3,
      kinds: 'tubes',
      dividers: { every: 0.2 },
      surround: { thick: 0.25 },
      downlight: { colour: 0xcecece },
    },
    wall = { length: 16, levels: [0, 3, 6.16, 8.91] },
    holes = balconyDoors(balconies, balconyPlaces(balconies, wall), wall.levels, {}),
    front = { from: [0, 0], to: [16, 0], ...wall, words: { balconies }, holes },
    blocks = [],
    faces = new CityFaces().place(wallFrame(front.from, front.to, 0).frame),
    slab = faces.slab.bind(faces);
  faces.slab = (width, up, out, sides) => {
    const span = width[1] - width[0];
    blocks.push({ at: (width[0] + width[1]) / 2, span, up, out });
    slab(width, up, out, sides);
  };
  const count = () => {
    blocks.length = 0;
    buildFrontBalconies(faces, null, front, { colour: 0xededed });
    return blocks.filter(b => Math.abs(b.span - 0.05) < 1e-6);
  };
  const posts = count();
  assert.equal(posts.length, 8);
  for (const at of [4.5, 7.5])
    for (const [floor, top] of [
      [3, 6],
      [6.16, 8.66],
    ]) {
      const pair = posts.filter(p => p.at === at && p.up[0] === floor);
      assert.equal(pair.length, 2);
      assert.ok(pair.every(p => p.up[1] === top && p.out[0] >= 0 && p.out[1] < 1.17));
      const blades = blocks.filter(b => b.at === at && b.span < 0.04 && b.up[0] > floor && b.up[1] < top);
      assert.ok(blades.length >= 12);
      blades.forEach((blade, i) => {
        assert.ok(!i || blades[i - 1].up[1] < blade.up[0]);
        assert.deepEqual(blade.out, [pair[0].out[1], pair[1].out[0]]);
      });
    }
  assert.equal(blocks.filter(b => Math.abs(b.span - 0.2) < 1e-6).length, 8);
  front.holes = holes.filter(h => h.storey !== 1 || h.u0 > 6 || h.u1 < 6);
  assert.deepEqual(
    count().map(p => p.up[0]),
    [6.16, 6.16, 6.16, 6.16],
  );
});

test('a solid cheek or round parapet takes precedence over shared screens', () => {
  for (const shape of [{ cheeks: 0.12 }, { round: [0.4, 0.4] }]) {
    const build = dividers => buildOutside(flats({ at: [3, 6], wide: 3, kinds: 'tubes', ...shape, dividers })).faces.parts().position;
    assert.deepEqual(build({}), build());
  }
});

test('a bay tells its balconies side by side, each with its breadth and its door', () => {
  const door = { wide: 2 },
    wall = { length: 12, levels: [0, 3, 6] };
  assert.deepEqual(balconyPlaces({ at: [{ from: 1, wides: [3, 4], doors: [undefined, door] }], from: 0, to: 0 }, wall), [
    { u0: 1, u1: 4, storey: 0 },
    { u0: 4, u1: 8, storey: 0, door },
  ]);
});
