import assert from 'node:assert/strict';
import test from 'node:test';
import { buildOutside } from '../geometry/premises/building-outside.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { balconyBays, balconyPlaces } from '../geometry/premises/front-balconies.js';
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
