import assert from 'node:assert/strict';
import test from 'node:test';
import { behindRows } from '../examples/bilkent/odeon/behind.js';
import { odeonBody } from '../examples/bilkent/odeon/body.js';
import { CATS, SWALLOWS } from '../examples/bilkent/odeon/dressing.js';
import { AT, BEHIND, HOUSE, LEVELS, STAIRS } from '../examples/bilkent/odeon/figures.js';
import { ODEON_POSTS, odeonPeople } from '../examples/bilkent/odeon/life.js';
import { birdKind } from '../geometry/animals/bird-breeds.js';
import { mulberry32 } from '../math/numbers/random.js';
import { createBirdFlight } from '../motion/animals/bird-flight.js';
import { createPrismField } from '../motion/solids/prism-field.js';
import { createPlacePeople } from '../motion/towns/place-people.js';
import { spacePosts, spaceStays } from '../motion/towns/standing-room.js';

const SIDES = [1, -1],
  BODY = 0.28, // metres to each side of whoever walks
  STEP = 0.24, // the highest step one takes
  field = createPrismField(odeonBody().solids),
  placeAt = (angle, radius) => [-Math.cos(angle) * radius, Math.sin(angle) * radius];

// Walks a line and tells each fault: where something bars it, where a step is too high or there is no floor.
function walk(line, from) {
  const faults = [];
  let feet = from;
  line.slice(1).forEach(([x1, z1], i) => {
    const [x0, z0] = line[i],
      many = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.06));
    for (let k = 0; k <= many; k++) {
      const [x, z] = [x0 + ((x1 - x0) * k) / many, z0 + ((z1 - z0) * k) / many],
        level = field.ground(x + AT.x, z + AT.z, feet + 0.45 + AT.y) - AT.y,
        at = `${x.toFixed(2)}, ${z.toFixed(2)} at ${feet.toFixed(2)}`;
      if (Math.abs(level - feet) > STEP) faults.push(`a step of ${(level - feet).toFixed(2)} at ${at}`);
      feet = level;
      if (!field.clear(x + AT.x, z + AT.z, feet + AT.y, BODY)) faults.push(`barred at ${at}`);
    }
  });
  return { faults, feet };
}

// from the forecourt up the narrow stair, round behind the rows and in at the gallery's door
const upBehind = side => {
  const { line, door, start } = behindRows(side),
    centre = (door.from + door.to) / 2;
  return [[12, 45.55 * side], [4.9, 45.55 * side], [4.4, 46.9 * side], placeAt(start, BEHIND.radius + BEHIND.wide / 2), ...line(0).map(([x, , z]) => [x, z]).slice(0, -1), placeAt(centre, 46.9), placeAt(centre, 43.8)]; // prettier-ignore
};

for (const side of SIDES)
  test(`one walks from the forecourt up behind the rows, along the gallery and down to the round, and back, ${side > 0 ? 'south' : 'north'}`, () => {
    const up = upBehind(side),
      { door } = behindRows(side),
      centre = (door.from + door.to) / 2,
      stair = STAIRS.find(at => typeof at === 'number' && Math.abs(at - side * 0.93) < 0.01),
      along = Array.from({ length: 12 }, (_, i) => placeAt(centre + ((stair - centre) * i) / 11, 43.8)),
      down = Array.from({ length: 32 }, (_, i) => placeAt(stair, 43.8 - i)),
      whole = [...up, ...along, ...down],
      there = walk(whole, LEVELS.plaza);
    assert.deepEqual(there.faults.slice(0, 5), []);
    assert.ok(Math.abs(there.feet) < 0.5, `down on ${there.feet}`);
    assert.deepEqual(walk(whole.toReversed(), there.feet).faults.slice(0, 5), []);
  });

test('the stairs behind the rows have a rail to each hand and no drop beside them', () => {
  for (const side of SIDES) {
    const { line } = behindRows(side);
    for (const across of [-1.6, 1.6])
      for (const [x, y, z] of line(across))
        assert.ok(field.distance(x + AT.x, y + 0.6 + AT.y, z + AT.z) < 0.5, `nothing beside one at ${x.toFixed(1)}, ${z.toFixed(1)}`);
  }
});

test('nobody about at the Odeon walks through a tower, a rail or the steps', () => {
  for (const seed of [0, 404]) {
    const parts = odeonPeople(() => AT.y - 3.8),
      posts = spacePosts(ODEON_POSTS, parts[1]);
    spaceStays(parts, { reserved: posts.flatMap(({ spots }) => spots.map(([x, z]) => ({ x, z }))) }).forEach((part, i) => {
      const people = createPlacePeople({ ...part, seed: part.seed + seed, hour: 10.5 });
      for (let frame = 0; frame < 2400; frame++) {
        people.update(1 / 30, 10.5 + frame / 108000);
        if (frame % 10) continue;
        for (const { out, role, ax, az, ground } of people.figures)
          if (out && role !== 'sit')
            assert.ok(
              field.clear(ax, az, ground + 0.5, 0.12),
              `part ${i}: somebody is in something at ${(ax - AT.x).toFixed(2)}, ${(az - AT.z).toFixed(2)}`,
            );
      }
    });
  }
});

test('both cats cross level paving and even the outermost swallow clears the towers', () => {
  for (const { places } of CATS) {
    const { faults, feet } = walk(
      places.map(({ x, z }) => [x - AT.x, z - AT.z]),
      LEVELS.plaza,
    );
    assert.deepEqual(faults.slice(0, 3), []);
    assert.ok(Math.abs(feet - LEVELS.plaza) < 0.01);
  }
  const { x1, z0, z1 } = HOUSE.tower,
    kind = birdKind('swallow'),
    random = mulberry32(83);
  for (const { count, x, y, z, wide, deep } of SWALLOWS) {
    const flight = createBirdFlight({ count, kind, size: 1, random }),
      across = Math.abs(z - AT.z),
      toTower = Math.hypot(x - AT.x - x1, Math.max(0, z0 - across, across - z1));
    assert.ok(toTower > flight.wide(wide) + kind.span / 2);
    assert.ok(y - deep - flight.bobOf(deep) > AT.y + LEVELS.plaza + 2);
  }
});
