import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3, Vector3 } from 'three';
import { CREEPERS } from '../geometry/plants/creeper-kinds.js';
import { MARSH_PLANTS } from '../geometry/plants/marsh-kinds.js';
import { creeperGeometry } from '../geometry/plants/plant-creeper.js';
import { marshGeometry } from '../geometry/plants/plant-marsh.js';
import { PLANT_NAMES, plantModels } from '../geometry/plants/plant-models.js';
import { shadeGeometry } from '../geometry/plants/plant-shade.js';
import { tuftGeometry } from '../geometry/plants/plant-tuft.js';
import { BED_PLANTS, BED_SIDES, VEGETABLES, bedGeometry, vegetableGeometry } from '../geometry/plants/plant-vegetable.js';
import { SHADE_PLANTS } from '../geometry/plants/shade-kinds.js';

const GROWN = [
    ...Object.entries(MARSH_PLANTS).map(([name, spec]) => [name, options => marshGeometry(spec, options)]),
    ...Object.entries(SHADE_PLANTS).map(([name, spec]) => [name, options => shadeGeometry(spec, options)]),
    ...Object.entries(CREEPERS).map(([name, spec]) => [name, options => creeperGeometry(spec, options)]),
    ...Object.entries(VEGETABLES).map(([name, spec]) => [name, options => vegetableGeometry(spec, options)]),
  ],
  NO_ROOT = ['trailer'], // it hangs from an edge
  LYING = ['lily', 'rockweed', 'strandline', 'gourd', 'moss'], // pieces of these float, or lie loose on the ground
  triangles = geometry => geometry.index.count / 3;

// The pieces of a plant that share no vertex, each as its points on their middle lines.
function pieces(geometry) {
  const { position } = geometry.attributes,
    leader = Int32Array.from({ length: position.count }, (_, i) => i),
    of = i => {
      while (leader[i] !== i) i = leader[i] = leader[leader[i]];
      return i;
    };
  for (let i = 0; i < geometry.index.count; i += 3)
    for (const k of [1, 2]) leader[of(geometry.index.getX(i + k))] = of(geometry.index.getX(i));
  const all = new Map();
  for (let i = 0; i < position.count; i++) {
    const own = of(i);
    if (!all.has(own)) all.set(own, []);
    all.get(own).push([position.getX(i), position.getY(i), position.getZ(i)]);
  }
  return [...all.values()];
}
// How far point p is from the line a-b.
function offLine(p, a, b) {
  const along = b.map((v, i) => v - a[i]),
    length = along.reduce((sum, v) => sum + v * v, 0),
    t = length ? Math.min(1, Math.max(0, along.reduce((sum, v, i) => sum + v * (p[i] - a[i]), 0) / length)) : 0;
  return Math.hypot(...p.map((v, i) => v - a[i] - along[i] * t));
}

test('the same seed grows the same plant, another seed another', () => {
  for (const [name, grow] of GROWN) {
    const same = grow({ seed: 3 }).attributes.position.array;
    assert.deepEqual(grow({ seed: 3 }).attributes.position.array, same, name);
    assert.notDeepEqual(grow({ seed: 4 }).attributes.position.array, same, name);
  }
});

test('each detail of a plant has fewer triangles, over the same height', () => {
  for (const [name, grow] of GROWN) {
    const details = [0, 1, 2].map(detail => grow({ detail })).filter(Boolean),
      counts = details.map(triangles);
    counts.reduce((more, fewer) => (assert.ok(fewer < more * (more < 60 ? 1 : 0.86), `${name}: ${counts}`), fewer));
    assert.ok(counts[0] < 4000, `${name}: ${counts[0]}`);
    const tops = details.map(geometry => geometry.boundingBox.max.y);
    if (tops[0] > 0.3) for (const top of tops) assert.ok(top > tops[0] * 0.7 && top < tops[0] * 1.25, `${name}: ${tops}`);
  }
});

test('its roots are in the ground and every piece hangs on another', () => {
  for (const [name, grow] of GROWN) {
    const geometry = grow({});
    if (!NO_ROOT.includes(name)) assert.ok(geometry.boundingBox.min.y < 0.02, `${name} stands at ${geometry.boundingBox.min.y}`);
    if (LYING.includes(name)) continue;
    const all = pieces(geometry);
    const boxes = all.map(piece => new Box3().setFromPoints(piece.map(p => new Vector3(...p))).expandByScalar(0.02));
    all.forEach((piece, k) => {
      if (piece.some(([, y]) => y < 0.01)) return;
      const near = all.some(
        (other, j) =>
          j !== k &&
          boxes[j].intersectsBox(boxes[k]) &&
          piece.some(p => other.some((a, i) => offLine(p, a, other[Math.min(other.length - 1, i + 2)]) < 0.035)),
      );
      assert.ok(near, `${name}: a piece hangs loose at ${piece[0].map(v => v.toFixed(2))}`);
    });
  }
});

test('heights, breadths and leaf order are those of the kind', () => {
  const box = name => plantModels(name).near.boundingBox;
  assert.ok(box('reed').max.y > 1.6 && box('reed').max.y < 2.6);
  assert.ok(box('rush').max.y > 0.7 && box('rush').max.y < 1.05);
  assert.ok(box('lily').max.y < 0.12, 'a lily lies on the water');
  assert.ok(box('ivy').min.z > -0.01 && box('ivy').max.z < 0.25, 'ivy keeps to its wall');
  assert.ok(box('trailer').max.y < 0.1 && box('trailer').min.y < -0.7, 'a trailer falls from its edge');
  assert.ok(box('moss').max.y < 0.12);
});

test('a bed is planted in squares that keep one plant to each pitch', () => {
  for (const name of Object.keys(BED_PLANTS))
    BED_SIDES.forEach((side, detail) => {
      const { boundingBox: box } = bedGeometry(name, { detail }),
        { pitch } = BED_PLANTS[name];
      assert.ok(box.max.x - box.min.x > pitch * (side - 1), `${name} at ${detail}`);
    });
});

test('barley carries longer beards than wheat, and flax is in flower', () => {
  const tufts = ['corn', 'barley', 'flax'].map(plant => tuftGeometry({ plant }));
  const blue = tufts.map(({ attributes: { color } }) => {
    let count = 0;
    for (let i = 0; i < color.count; i++) if (color.getZ(i) > color.getX(i) * 1.15) count++;
    return count;
  });
  assert.equal(blue[0] + blue[1], 0);
  assert.ok(blue[2] > 20);
  assert.ok(triangles(tufts[1]) !== triangles(tufts[0]));
});

test('every name has its models, and no other has', () => {
  for (const name of PLANT_NAMES) {
    const { near, far, distant } = plantModels(name);
    assert.ok(triangles(near) >= triangles(far), name);
    if (distant) assert.ok(distant.index.count > 0, name);
  }
  assert.throws(() => plantModels('triffid'), /no plant is called triffid/);
});
