import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { buildHouse, houseLook } from '../geometry/towns/city-building.js';
import { buildQuarterPiece, planQuarter } from '../geometry/towns/city-quarter.js';
import { CITY_STYLES } from '../geometry/towns/city-styles.js';
import { LEVEL } from '../geometry/towns/city-window.js';
import { mappedRoom } from '../rendering/materials/interior-mapping.js';

const PLOT = [
  [0, 0],
  [14, 0],
  [14, -15],
  [0, -15],
];
const SIDES = ['street', 'party', 'court', 'party'];
const specOf = (style, seed = 5) => {
  const { heights, ages, uses } = CITY_STYLES[style];
  return { footprint: PLOT, sides: SIDES, style, use: uses[0], age: ages[0] + 5, height: (heights[0] * 2 + heights[1]) / 3, seed };
};
const digest = ({ walls, glass }) => {
  const hash = createHash('sha256');
  for (const parts of [walls, glass]) for (const name of ['position', 'normal', 'paint', 'along', 'kind']) hash.update(parts[name]);
  return hash.digest('hex');
};

test('every way of building gives a sound house at every level, with fewer faces the farther it is meant for', () => {
  for (const style of Object.keys(CITY_STYLES)) {
    const spec = specOf(style),
      levels = [LEVEL.near, LEVEL.middle, LEVEL.far].map(level => buildHouse(spec, { level })),
      counts = levels.map(({ walls, glass }) => walls.faces + glass.faces);
    assert.ok(counts[0] > counts[1] && counts[1] > counts[2] * 1.5, `${style}: ${counts}`);
    assert.ok(counts[2] < 700, `${style}: ${counts[2]} faces far off`);
    for (const { walls, glass } of levels) {
      assert.ok(glass.faces > 0, `${style} has no windows`);
      for (const parts of [walls, glass]) assert.ok(parts.position.every(Number.isFinite), `${style} has a corner nowhere`);
      let top = 0;
      for (let i = 1; i < walls.position.length; i += 3) top = Math.max(top, walls.position[i]);
      assert.ok(top >= spec.height - 0.01 && top < spec.height + 16, `${style} ends at ${top} m of ${spec.height}`);
    }
  }
});

test('the same description gives the same house, another seed another one', () => {
  const spec = specOf('walkup');
  assert.equal(digest(buildHouse(spec)), digest(buildHouse(structuredClone(spec))));
  assert.notEqual(digest(buildHouse(spec)), digest(buildHouse({ ...spec, seed: 6 })));
});

test('an unknown way of building is refused by name', () => {
  assert.throws(() => buildHouse({ footprint: PLOT, height: 20, style: 'igloo' }), /igloo.*terrace/);
});

test('a quarter comes the same from its seed, and no two houses in a row are alike', () => {
  const quarter = planQuarter({ seed: 11 }),
    again = planQuarter({ seed: 11 }),
    plain = ({ houses, fittings }) => JSON.stringify([houses.map(({ look, ...house }) => [house, look.name]), fittings]);
  assert.equal(plain(quarter), plain(again));
  assert.ok(quarter.houses.length > 100);
  let twins = 0;
  quarter.houses.forEach((house, i) => {
    const before = quarter.houses[i - 1];
    if (before?.block === house.block && before.style === house.style && Math.abs(before.height - house.height) < 0.7) twins++;
  });
  assert.equal(twins, 0, `${twins} pairs of twins`);
  for (const piece of quarter.pieces) assert.ok(buildQuarterPiece(quarter, piece).position.every(Number.isFinite), piece.kind);
});

test('mapped rooms without a place of their own keep the shader text they had', () => {
  const text = mappedRoom({ dimensions: '4.0, 3.0, 5.0', shade: '  return h;' });
  assert.match(text, /const vec3 ROOM = vec3\(4\.0, 3\.0, 5\.0\);/);
  assert.match(text, /vec2 p = vec2\(dot\(wp, t\), wp\.y\) \/ ROOM\.xy;/);
  assert.match(
    mappedRoom({ dimensions: 'w, h, 5.0', place: 'vAt', shade: '' }),
    /#define ROOM vec3\(w, h, 5\.0\)[^]*vec2 p = vAt \/ ROOM\.xy;/,
  );
});

test('a way of building with `washing: false` hangs none out, whatever the one it is like does', () => {
  const spec = { age: 26, seed: 3, height: 24 },
    hangs = ({ style }) => [
      style.balconies?.things?.washing,
      style.marks?.washing,
      ...(style.onRoof ?? []).filter(([name]) => name === 'washing'),
    ];
  let some = 0;
  for (const like of Object.keys(CITY_STYLES)) {
    some += hangs(houseLook({ ...spec, style: { like } })).filter(Boolean).length;
    assert.deepEqual(hangs(houseLook({ ...spec, style: { like, washing: false } })).filter(Boolean), [], like);
  }
  assert.ok(some > 0);
});
