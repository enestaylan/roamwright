import assert from 'node:assert/strict';
import test from 'node:test';
import { CLIFF_FACE_SHAPE, createCliffFaces } from '../geometry/land/cliff-faces.js';
import { createCliffRock } from '../geometry/land/cliff-rock.js';
import { gridTriangleHeight } from '../geometry/land/grid-sample.js';
import { createNoise } from '../math/numbers/noise.js';
import { createHash } from '../math/numbers/random.js';

// A round mesa 90 m across its top and 120 m high, its wall 14 m wide, on a sheet with a point every 6 m.
const HIGH = 120,
  RADIUS = 90,
  seeded = seed => ({ vnoise: createNoise(seed).vnoise, hash2: createHash(seed) }),
  { vnoise, hash2 } = seeded(5),
  spacing = 6,
  stride = 81,
  edge = -240,
  distance = (x, z) => RADIUS - Math.hypot(x, z),
  sheet = { x0: edge, z0: edge, spacing, stride, rows: stride, heights: new Float32Array(stride * stride) },
  outline = Array.from({ length: 40 }, (_, i) => [RADIUS * Math.cos((i / 40) * 2 * Math.PI), RADIUS * Math.sin((i / 40) * 2 * Math.PI)]);
for (let k = 0; k < sheet.heights.length; k++) {
  const within = distance(edge + (k % stride) * spacing, edge + Math.floor(k / stride) * spacing);
  sheet.heights[k] = 10 + HIGH * Math.min(1, Math.max(0, within / 14 + 0.5));
}
const make = (options = {}, line = {}) => {
    const cliffs = createCliffFaces({ vnoise, hash2, ...options });
    return { cliffs, faces: cliffs.layFaces([{ outline, distance, ...line }], sheet) };
  },
  radiusOf = (position, v) => Math.hypot(position[v * 3], position[v * 3 + 2]);

test('beds are of uneven thickness, and the same wherever a land is read from', () => {
  const rock = createCliffRock({ vnoise, hash2 }),
    other = createCliffRock({ vnoise, hash2 });
  rock.layBeds(-20, 300);
  other.layBeds(-10, 200);
  const levels = rock.partings(20, 180, 2),
    seams = levels.filter((level, i) => i && levels[i - 1] - level < 0.45), // close over and close under each parting
    gaps = seams.slice(1).map((level, i) => seams[i] - level);
  assert.ok(gaps.length > 8);
  assert.ok(Math.max(...gaps) > 3 * Math.min(...gaps));
  assert.deepEqual(rock.partings(20, 180, 6), other.partings(20, 180, 6));
});

test('a face goes all the way round its cliff and hides the wall it stands for', () => {
  const { cliffs, faces } = make();
  assert.ok(faces.length >= 1);
  const [first] = faces,
    last = faces.at(-1);
  // it closes: the last column is the first
  assert.deepEqual([...last.columns.at(-1).out], [...first.columns[0].out]);
  assert.deepEqual([...last.columns.at(-1).height], [...first.columns[0].height]);
  // its triangles look out of the rock
  for (const { arrays } of faces) {
    const { position, normal, index } = arrays;
    let outward = 0,
      walls = 0;
    for (const v of index) {
      if (Math.abs(normal[v * 3 + 1]) > 0.5) continue;
      walls++;
      if (position[v * 3] * normal[v * 3] + position[v * 3 + 2] * normal[v * 3 + 2] > 0) outward++;
    }
    assert.ok(outward > 0.9 * walls);
    assert.ok(position.every(Number.isFinite));
  }
  cliffs.adopt(faces, sheet);
  // the land drawn under it, with its points lowered, is under it, but for the odd place on the round of the brow
  const lowered = sheet.heights.map((height, k) => height - cliffs.sunkAt(k));
  let over = 0,
    asked = 0;
  for (let i = 0; i < 400; i++) {
    const turn = i * 0.137,
      radius = RADIUS - 24 + (i % 40) * 1.1,
      x = radius * Math.cos(turn),
      z = radius * Math.sin(turn),
      face = cliffs.heightAt(x, z);
    if (face === -Infinity) continue;
    asked++;
    const stands = gridTriangleHeight(sheet, lowered, x, z) - face;
    assert.ok(stands < 1.5, `the old wall stands ${stands} m through the rock at ${x}, ${z}`);
    if (stands > 0.3) over++;
  }
  assert.ok(asked > 300);
  assert.ok(over < 0.02 * asked);
});

test('what walks there stands on the rock that is drawn', () => {
  const { cliffs, faces } = make();
  cliffs.adopt(faces, sheet);
  for (const { arrays } of faces)
    for (let t = 0; t < arrays.index.length; t += 3 * 97) {
      const corners = [0, 1, 2].map(i => arrays.index[t + i] * 3),
        [x, y, z] = [0, 1, 2].map(axis => corners.reduce((sum, corner) => sum + arrays.position[corner + axis] / 3, 0));
      assert.ok(cliffs.heightAt(x, z) >= y - 0.75);
    }
  assert.equal(cliffs.heightAt(0, 0), -Infinity);
  cliffs.forget();
  assert.equal(cliffs.heightAt(RADIUS, 0), -Infinity);
});

test('its rim is worn by its own amount from place to place, and far off it has the same outline on fewer triangles', () => {
  const { faces } = make(),
    rimOf = arrays => {
      const reach = new Array(24).fill(0),
        { position } = arrays;
      for (let v = 0; v < position.length / 3; v++) {
        if (position[v * 3 + 1] < 60) continue;
        const cell = Math.floor(((Math.atan2(position[v * 3 + 2], position[v * 3]) + Math.PI) / (2 * Math.PI)) * 23.999);
        reach[cell] = Math.max(reach[cell], radiusOf(position, v));
      }
      return reach;
    },
    whole = pick => faces.map(face => rimOf(face[pick])).reduce((most, one) => most.map((value, i) => Math.max(value, one[i]))),
    near = whole('arrays'),
    far = whole('lighter');
  assert.ok(Math.max(...near) - Math.min(...near) > 2);
  near.forEach((value, i) => assert.ok(Math.abs(value - far[i]) < 3, `${value} ${far[i]}`));
  const count = pick => faces.reduce((sum, face) => sum + face[pick].index.length / 3, 0);
  assert.ok(count('lighter') < 0.6 * count('arrays'));
  assert.ok(count('arrays') < 20000);
});

test('the same seed lays the same face, and another another', () => {
  assert.deepEqual(make().faces, make().faces);
  assert.notDeepEqual([...make().faces[0].arrays.position], [...make(seeded(6)).faces[0].arrays.position]);
});

test('a place that may not be changed keeps the land, and so does the foot of a cliff that is built on', () => {
  const { cliffs, faces } = make({ free: x => (x > 0 ? 1 : 0) });
  cliffs.adopt(faces, sheet);
  for (let z = -60; z <= 60; z += 10) assert.equal(cliffs.heightAt(-Math.sqrt(RADIUS ** 2 - z * z), z), -Infinity);
  assert.ok(cliffs.heightAt(RADIUS, 0) > -Infinity);
  const built = make({}, { bare: () => 30 });
  built.cliffs.adopt(built.faces, sheet);
  for (let k = 0; k < sheet.heights.length; k++)
    if (sheet.heights[k] < 75) assert.equal(built.cliffs.sunkAt(k), 0, 'the points a kept wall stands on stay');
  // and before the wall it keeps the rock hangs down to the foot as a skin
  let lowest = Infinity;
  for (const { arrays } of built.faces)
    for (let v = 0; v < arrays.position.length; v += 3) {
      const [x, y, z] = arrays.position.slice(v, v + 3);
      lowest = Math.min(lowest, y);
      if (y > 12 && y < 38) assert.ok(Math.hypot(x, z) - (RADIUS + 10) < 8, 'no thicker than that');
    }
  assert.ok(lowest < 11);
});

test('a drop too low for a cliff is given no face', () => {
  const low = { ...sheet, heights: sheet.heights.map(height => 10 + (height - 10) * 0.05) };
  assert.equal(createCliffFaces({ vnoise, hash2 }).layFaces([{ outline, distance }], low).length, 0);
  assert.ok(CLIFF_FACE_SHAPE.least[0] > 6);
});

test('gullies cut the rim back here and there, no two of a size, and none in even steps', () => {
  const rock = createCliffRock({ vnoise, hash2 }),
    middles = [];
  let deepest = 0,
    whole = 0;
  for (let along = 0; along < 6000; along += 2) {
    const { back, drop, wide } = rock.gullyAt(along);
    assert.ok(back >= 0 && drop >= 0 && Number.isFinite(wide));
    if (!back) whole++;
    if (back > rock.gullyAt(along - 2).back && back >= rock.gullyAt(along + 2).back) middles.push([along, back]);
    deepest = Math.max(deepest, back);
  }
  const steps = middles.slice(1).map(([along], i) => along - middles[i][0]),
    sizes = middles.map(([, back]) => back);
  assert.ok(middles.length > 20 && whole > 800, 'gullies, and rim between them');
  assert.ok(Math.max(...steps) > 2 * Math.min(...steps));
  assert.ok(Math.max(...sizes) > 1.5 * Math.min(...sizes));
  assert.ok(deepest > 7, `the deepest cuts ${deepest} m back`);
});

test('a small mesa told how high a wall is wholly worn is as broken as a great one', () => {
  const low = { ...sheet, heights: sheet.heights.map(height => 10 + (height - 10) * 0.25) },
    strays = line => {
      const { columns } = createCliffFaces({ vnoise, hash2 }).layFaces([{ outline, distance, ...line }], low)[0],
        middle = columns.map(({ out, wall }) => out[wall + 2]),
        mean = middle.reduce((sum, value) => sum + value, 0) / middle.length;
      return Math.hypot(...middle.map(value => value - mean)) / Math.sqrt(middle.length);
    };
  assert.ok(strays({ whole: 40 }) > 1.3 * strays({}));
});

// Mesas on one sheet: `within` gives the metres in from the nearest rim of a list of ovals [x, half its length along x, half along z].
function mesasOf(ovals) {
  const cliffs = ovals.map(([middle, long, wide]) => ({
      outline: Array.from({ length: 60 }, (_, i) => [
        middle + long * Math.cos((i / 60) * 2 * Math.PI),
        wide * Math.sin((i / 60) * 2 * Math.PI),
      ]),
      distance: (x, z) => (1 - Math.hypot((x - middle) / long, z / wide)) * Math.min(long, wide),
    })),
    ground = { ...sheet, heights: new Float32Array(stride * stride) };
  for (let k = 0; k < ground.heights.length; k++) {
    const x = edge + (k % stride) * spacing,
      z = edge + Math.floor(k / stride) * spacing,
      within = Math.max(...cliffs.map(cliff => cliff.distance(x, z)));
    ground.heights[k] = 10 + HIGH * Math.min(1, Math.max(0, within / 14 + 0.5));
  }
  return { cliffs, ground };
}

test('on a narrow top the faces of its two sides meet, and neither hangs over the other wall', () => {
  const { cliffs, ground } = mesasOf([[0, 150, 26]]),
    laid = createCliffFaces({ vnoise, hash2 });
  let high = 0;
  for (const { arrays } of laid.layFaces(cliffs, ground))
    for (let v = 0; v < arrays.position.length; v += 3) {
      const [x, y, z] = arrays.position.subarray(v, v + 3);
      if (y < 0.8 * HIGH) continue;
      high++;
      assert.ok(
        cliffs[0].distance(x, z) > -12,
        `rock ${y.toFixed(0)} m up lies ${(-cliffs[0].distance(x, z)).toFixed(0)} m out from the rim`,
      );
    }
  assert.ok(high > 500);
});

test('in the cleft between two mesas that all but touch, the lowered land shows through neither wall', () => {
  const { cliffs, ground } = mesasOf([
      [-105, 95, 80],
      [105, 95, 80],
    ]),
    laid = createCliffFaces({ vnoise, hash2 }),
    faces = laid.layFaces(cliffs, ground);
  laid.adopt(faces, ground);
  const lowered = ground.heights.map((height, k) => height - laid.sunkAt(k));
  let through = 0,
    asked = 0;
  for (const { columns } of faces)
    for (const { x, z, nx, nz, laid: share, out, height } of columns) {
      if (share < 0.98) continue;
      for (let row = 1; row + 2 < out.length; row++) {
        const [px, pz] = [x + nx * out[row], z + nz * out[row]];
        asked++;
        if (gridTriangleHeight(ground, lowered, px, pz) > Math.max(height[row], laid.heightAt(px, pz)) + 2) through++;
      }
    }
  assert.ok(asked > 5000);
  assert.ok(through < 0.004 * asked, `${through} of ${asked}`);
});

test('behind a hill that its cliff cuts through, the rock goes down with the land', () => {
  const { cliffs, ground } = mesasOf([[0, 150, 110]]);
  for (let k = 0; k < ground.heights.length; k++) {
    const [x, z] = [edge + (k % stride) * spacing, edge + Math.floor(k / stride) * spacing];
    if (cliffs[0].distance(x, z) > 0) ground.heights[k] += Math.max(0, 50 - 1.1 * Math.hypot(x, z - 90)); // a hill on the rim
  }
  for (const { columns } of createCliffFaces({ vnoise, hash2 }).layFaces(cliffs, ground))
    for (const { x, z, nx, nz, laid, out, height, wall } of columns) {
      if (laid < 0.98) continue;
      for (let row = 0; row < wall - 4; row++) {
        const over = height[row] - gridTriangleHeight(ground, ground.heights, x + nx * out[row], z + nz * out[row]);
        assert.ok(over < 3, `the top lies ${over.toFixed(1)} m over the land`);
      }
    }
});

test('the scree of a cliff ends at the lip of the one below it, and hangs over nothing', () => {
  // one mesa on another: a wall of 60 m, a level step of about 12 m before it, and a second wall of 60 m under that
  const steps = [
      [RADIUS, 70],
      [RADIUS + 26, 10],
    ], // prettier-ignore -- each cliff's radius, and its foot
    ground = { ...sheet, heights: new Float32Array(sheet.heights.length).fill(10) },
    cliffs = steps.map(([radius]) => ({
      distance: (x, z) => radius - Math.hypot(x, z),
      outline: outline.map(([x, z]) => [(x * radius) / RADIUS, (z * radius) / RADIUS]),
    }));
  for (let k = 0; k < ground.heights.length; k++)
    for (const { distance: within } of cliffs) {
      const inside = within(edge + (k % stride) * spacing, edge + Math.floor(k / stride) * spacing);
      ground.heights[k] += 60 * Math.min(1, Math.max(0, inside / 14 + 0.5));
    }
  const laid = createCliffFaces({ vnoise, hash2 }),
    faces = laid.layFaces(cliffs, ground);
  laid.adopt(faces, ground);
  let hung = 0,
    asked = 0;
  for (const { columns } of faces)
    for (const { x, z, nx, nz, laid: share, out, height } of columns) {
      if (share < 0.98 || Math.hypot(x, z) > RADIUS + 10) continue; // the upper cliff's
      const last = out.length - 1;
      for (let row = last - 3; row < last; row++) {
        asked++;
        const land = gridTriangleHeight(ground, ground.heights, x + nx * out[row], z + nz * out[row]);
        if (land < 60 && height[row] > land + 4) hung++;
      }
    }
  assert.ok(asked > 200);
  assert.ok(hung < 0.01 * asked, `${hung} of ${asked} places of the scree hang in the air`);
});

test('where a face gives way to the land its brow draws back with its wall, and hangs out before it nowhere', () => {
  // the land may be changed on one side only, and the more the further over
  const { faces } = make({ free: x => Math.min(1, Math.max(0, x / 40 + 0.5)) });
  let asked = 0;
  for (const { columns } of faces)
    for (const { laid, out, wall } of columns) {
      if (laid <= 0.3 || laid >= 0.98) continue;
      asked++;
      const back = out[wall - 1] - out[wall];
      assert.ok(back < 0.05, `laid ${laid.toFixed(2)}, the wall begins ${back.toFixed(1)} m behind the end of its brow`);
    }
  assert.ok(asked > 3);
});
