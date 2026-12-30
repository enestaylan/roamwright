// Balconies of a town of today: where a front has them, and each make of them with what stands on it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { BALCONY_KINDS, buildAirUnit, buildBalcony, placeBalconies } from '../geometry/towns/city-balconies.js';
import { CITY_STYLES, dressHouse } from '../geometry/towns/city-styles.js';
import { createHash, mulberry32 } from '../math/numbers/random.js';

const workOf = (balconies, { level = 0, seed = 3 } = {}) => {
  const style = { ...CITY_STYLES.apartment, balconies },
    hash = createHash(seed);
  return {
    ...{ walls: new CityFaces(), glass: new CityFaces({ panes: true }), style, level },
    dress: dressHouse(style, 110, mulberry32(seed)),
    chance: (storey, bay, salt) => hash(storey * 31 + salt, bay),
  };
};
const front = { count: 7, storeys: 5, isFree: () => true };

test('balconies stand in columns, along whole storeys, in the middle or here and there, and never where they may not', () => {
  const columns = placeBalconies(workOf({ at: 'columns', kinds: 'stone' }), front);
  assert.ok(columns.length >= 5 && columns.every(({ windows, kind }) => windows === 1 && kind === 'stone'));
  const floors = placeBalconies(workOf({ at: 'floors' }), front);
  assert.ok(floors.some(({ storey, first, windows }) => storey === 0 && first === 0 && windows === 7));
  const middle = placeBalconies(workOf({ at: 'middle' }), { ...front, count: 6 });
  assert.deepEqual(
    middle.map(({ first, windows }) => [first, windows]),
    Array(5).fill([2, 2]),
  );
  const kept = placeBalconies(workOf({ at: 'floors' }), { ...front, isFree: (k, bay) => bay !== 3 });
  assert.ok(kept.every(({ first, windows }) => first > 3 || first + windows <= 3));
  assert.throws(() => placeBalconies(workOf({ at: 'nowhere' }), front), /Unknown way/);
});

test('a house may leave some out and have some of another make, the same at every level of detail', () => {
  const plan = { at: 'scattered', kinds: [['iron', 1], ['stone', 1], ['closed', 1]], other: 1, gaps: 0.3 }, // prettier-ignore
    near = placeBalconies(workOf(plan), { ...front, count: 12, storeys: 8 });
  assert.ok(new Set(near.map(({ kind }) => kind)).size > 1);
  assert.deepEqual(placeBalconies(workOf(plan, { level: 2 }), { ...front, count: 12, storeys: 8 }), near);
});

test('every make is built near to, plainer farther off, and carries what is kept on it', () => {
  for (const kind of BALCONY_KINDS) {
    const faces = [0, 1, 2].map(level => {
      const work = workOf(undefined, { level });
      buildBalcony(work, [0, 2.4], 5, { kind });
      assert.ok(work.walls.position.every(Number.isFinite));
      return work.walls.faces + work.glass.faces;
    });
    assert.ok(faces[0] >= faces[1] && faces[1] >= faces[2], `${kind}: ${faces}`);
    const laden = workOf();
    buildBalcony(laden, [0, 2.4], 5, { kind, things: { plants: 1, washing: 1, cooler: 1 } });
    if (kind !== 'glass') assert.ok(laden.walls.faces + laden.glass.faces > faces[0], kind);
  }
  const unit = workOf();
  buildAirUnit(unit, [1, 4]);
  assert.ok(unit.walls.faces > 20);
});
