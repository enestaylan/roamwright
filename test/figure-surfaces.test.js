import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { NOSE_HOLE, ONE_EYE } from 'roamwright/geometry/people/head-features.js';
import { headFn } from 'roamwright/geometry/people/head-shape.js';
import { capFn, snoutFn } from '../geometry/people/figure-sculpt.js';
import { faceAt, faceGrid, faceSculpt } from 'roamwright/geometry/people/face-grid.js';
import { buildEar } from 'roamwright/geometry/people/ear.js';
import { GeometryBuilder, boneHelm, createFigureBuilder } from 'roamwright';
import { KIND, defineGarmentKinds, garmentTag } from 'roamwright/geometry/bodies/garment-tags.js';
import { createClothTextures } from 'roamwright/math/textures/cloth-textures.js';

test('sampled face grids join sparse back rows and keep feature channels', () => {
  const grid = faceGrid([-110, -70, -20, 0, 20, 78, 108], [0, 15, 40, 65], [90, 135, 180], [-70, 20, 78]);
  const neutral = headFn(),
    broad = headFn({ jaw: 1, nose: 1.6 });
  const face = faceSculpt(neutral, grid);
  const other = faceSculpt(broad, grid);
  assert.notDeepEqual(face.P, other.P);
  assert.equal(face.CH.length, (face.P.length / 3) * 8);
  assert.ok(face.P.every(Number.isFinite) && face.N.every(Number.isFinite));
  for (const i of face.idx) assert.ok(i >= 0 && i < face.P.length / 3);
  for (let i = 0; i < grid.nr; i++) {
    const first = i * grid.nc * 3,
      last = first + (grid.nc - 1) * 3;
    assert.deepEqual(face.N.slice(first, first + 3), face.N.slice(last, last + 3));
  }
  const point = new Vector3();
  neutral.skull(new Vector3(0, 0, 1), point);
  assert.ok(Math.abs(neutral.reach(point.x, point.y, point.z) - 1) < 1e-6);
  const [x, y, z, nx, ny, nz] = faceAt(neutral, 0.015, 0);
  assert.ok(x > 0 && Math.abs(y) < 0.01 && z > 0 && Math.abs(Math.hypot(nx, ny, nz) - 1) < 1e-6);
});

test('both ears return into the sampled skull on different heads', () => {
  const center = 1.6;
  for (const head of [headFn(), headFn({ jaw: 1, cheek: 1.8, chinW: 1.35 })]) {
    for (const side of [-1, 1]) {
      const ear = new GeometryBuilder();
      buildEar(ear, head, side, { height: center, skin: [0.4, 0.25, 0.18], bone: 1 });
      const { position, normal } = ear.parts();
      const rear = position.slice(-28 * 9);
      assert.equal(position.length / 9, 182);
      assert.ok(normal.every(Number.isFinite));
      for (let i = 0; i < rear.length; i += 9) {
        const reaches = [0, 3, 6].map(j => head.reach(rear[i + j], rear[i + j + 1] - center, rear[i + j + 2]));
        assert.ok(
          reaches.some(reach => reach < 0.92),
          'Each return triangle touches the buried attachment',
        );
      }
    }
  }
});

test('a one-eyed head and the hole a lost nose leaves take their shapes from the features', () => {
  assert.equal(headFn({}).one, null);
  assert.equal(headFn({ oneEye: true }).one.r, ONE_EYE.r / 1000);
  const big = headFn({ oneEye: { r: 22, y: 20 } }).one;
  assert.equal(big.r, 0.022);
  assert.equal(big.y, 0.02);
  assert.equal(big.wide, ONE_EYE.wide / 1000, 'what is not given keeps its default');

  const wound = [-56, 14, 42, -45, 14, 4],
    point = { x: 0, y: 0, z: 0 },
    depthAt = features => {
      headFn(features, true).point((NOSE_HOLE.top + NOSE_HOLE.foot) / 2, 0, point);
      return point.z;
    };
  const usual = depthAt({ wound }),
    deeper = depthAt({ wound, noseHole: { deep: NOSE_HOLE.deep + 4 } });
  assert.ok(Math.abs(usual - deeper - 0.004) < 1e-4, 'the hole sinks 4 mm deeper');
  // once healed the hole is a scar: sunk by its healed depth only, shallower than it was open and deeper than whole flesh
  const whole = depthAt({}),
    healed = depthAt({ wound, healed: true });
  assert.ok(healed < whole - 1e-4 && healed > usual + 1e-4, 'and neither whole flesh nor the open hole: a scar between them');
});

test('a bone helmet can draw both horns or shorten the side chosen by the caller', () => {
  const build = breakAt =>
    createFigureBuilder({ bareSkull: (fig, head) => boneHelm(fig, head, breakAt) }).buildBody({ skull: 1, hairStyle: 'bald' }, 0, 0).parts
      .position;
  const intact = build();
  const left = build({ side: -1, length: 0.045 });
  const right = build({ side: 1, length: 0.045 });
  assert.ok(intact.length > left.length);
  assert.equal(left.length, right.length);
  assert.notDeepEqual(left, right);
});

test('seeded garment fields supply weave, fold slopes and crease slopes', () => {
  const bytes = (seed, name) => {
    const fill = createClothTextures({ seed })[name](),
      data = new Uint8ClampedArray(24 * 24 * 3),
      pixel = [0, 0, 0];
    for (let i = 0; i < 24 * 24; i++) {
      fill((i % 24) / 24, Math.floor(i / 24) / 24, pixel);
      data.set(pixel, i * 3);
    }
    return data;
  };
  for (const name of ['weave', 'folds', 'crumple']) {
    const field = bytes(17, name);
    assert.ok(new Set(field).size > 10);
    assert.deepEqual(field, bytes(17, name));
    assert.notDeepEqual(field, bytes(18, name));
  }
  assert.equal(garmentTag(-1, KIND.plate), -5.1);
  assert.ok(Math.abs(garmentTag(1, KIND.linen) + 1.9) < 1e-12);
  const customKinds = defineGarmentKinds(['felt', 'canvas', 'hide']);
  assert.deepEqual(customKinds, { felt: 0, canvas: 1, hide: 2 });
  assert.ok(Math.abs(garmentTag(0.5, customKinds.hide) + 2.5) < 1e-12);
});

test('a cap over the skull sits where it is put, drops lower below the middle, sinks under a margin, swells, lies over a skull and is grained three ways', () => {
  const at = new Vector3(),
    channels = [0, 0];
  const directions = [];
  for (let a = 0; a < 24; a++)
    for (let b = 1; b < 12; b++) {
      const y = Math.cos((b / 12) * Math.PI),
        r = Math.sin((b / 12) * Math.PI);
      directions.push(new Vector3(Math.cos(a * 0.27) * r, y, Math.sin(a * 0.27) * r));
    }
  const sample = shape =>
    directions.map(direction => {
      shape(direction, at, channels);
      return [at.x, at.y, at.z, channels[0], channels[1]];
    });
  const smooth = sample(capFn(0.11, 0.12, 0.115, { noise: 0 }));
  assert.ok(
    smooth.every(([x, y, z, , grain], i) => {
      const d = directions[i];
      return (
        Math.abs(x - d.x * 0.11) < 1e-12 &&
        Math.abs(y - d.y * 0.12) < 1e-12 &&
        Math.abs(z - d.z * 0.115 * (d.z < 0 ? 1.08 : 1)) < 1e-12 &&
        grain === 1
      );
    }),
    'a smooth cap is the direction stretched by its radii, a little deeper behind',
  );
  assert.ok(
    sample(capFn(0.11, 0.12, 0.115, { noise: 0, ahead: 0.08 })).every(
      ([x, y, z], i) =>
        Math.abs(x - smooth[i][0]) < 1e-12 && Math.abs(y - smooth[i][1]) < 1e-12 && Math.abs(z - smooth[i][2] - 0.08) < 1e-12,
    ),
    'moved forward',
  );
  const dropped = sample(capFn(0.11, 0.12, 0.115, { noise: 0, ahead: 0, lower: 0.2 }));
  assert.ok(
    dropped.every(([, y], i) => Math.abs(y - smooth[i][1] * (directions[i].y < 0 ? 1.2 : 1)) < 1e-12),
    'reaching further below the middle of the head only',
  );
  const sunk = sample(capFn(0.11, 0.12, 0.115, { noise: 0, ahead: 0, lower: 0, margin: (x, y) => y }));
  assert.ok(
    sunk.every(([x], i) => {
      const y = directions[i].y;
      const share = x / (smooth[i][0] || 1);
      return y < -0.1 ? Math.abs(share - 0.84) < 1e-12 : y > 0.03 ? Math.abs(share - 1) < 1e-12 : share > 0.84 && share < 1;
    }),
    'where the margin says so the cap sinks under the skin, and nowhere else',
  );
  assert.ok(
    sample(capFn(0.11, 0.12, 0.115, { noise: 0, ahead: 0, lower: 0, margin: null, strands: { k: (x, y) => 1 + 0.1 * y } })).every(
      ([x, y, z], i) =>
        Math.abs(x - smooth[i][0] * (1 + 0.1 * directions[i].y)) < 1e-12 &&
        Math.abs(y - smooth[i][1] * (1 + 0.1 * directions[i].y)) < 1e-12 &&
        Math.abs(z - smooth[i][2] * (1 + 0.1 * directions[i].y)) < 1e-12,
    ),
    'and swells where it is told to',
  );
  const overSkull = sample(
    capFn(0.5, 0.6, 0.7, { noise: 0, ahead: 0, lower: 0, margin: null, strands: { skull: (d, o) => o.copy(d).multiplyScalar(0.2) } }),
  );
  assert.ok(
    overSkull.every(
      ([x, y, z], i) =>
        Math.abs(x - directions[i].x * 0.1) < 1e-12 &&
        Math.abs(y - directions[i].y * 0.12) < 1e-12 &&
        Math.abs(z - directions[i].z * 0.14) < 1e-12,
    ),
    'over a skull its radii say how far out from it it lies',
  );
  const grains = [0, 1, 2].map(grain =>
    sample(capFn(0.11, 0.12, 0.115, { noise: 0.3, ahead: 0, lower: 0, margin: null, strands: { grain } })).map(([, , , c, brightness]) => [
      c,
      brightness,
    ]),
  );
  for (const grain of grains)
    assert.ok(
      grain.every(([channel, brightness]) => channel === 0 && Number.isFinite(brightness)),
      'the grain is a brightness in the second channel',
    );
  assert.notDeepEqual(grains[0], grains[1]);
  assert.notDeepEqual(grains[1], grains[2]);
  assert.ok(
    grains[0].some(([_, brightness]) => brightness !== 1),
    'and not the smooth cap`s',
  );
});

test('a muzzle is longest in front, narrowest and lowest there, and marks its jaw below', () => {
  const at = new Vector3(),
    channels = [0, 0];
  const snout = snoutFn(0.2, 0.25, 0.6, 0.4);
  snout(new Vector3(0, 0, -1), at, channels);
  assert.deepEqual([at.x, at.y, at.z, channels[0], channels[1]], [0, 0, -0.6, 0, 1], 'the back of the head');
  snout(new Vector3(1, 0, 1), at, channels);
  assert.deepEqual([at.x, at.y, at.z, channels[0]], [0.1, -0.045, 0.84, 0], 'the front: half as broad, drawn out by its share');
  snout(new Vector3(0, -1, 1), at, channels);
  assert.deepEqual([at.y, channels[0]], [-0.25 * 0.58 - 0.045, 1], 'the jaw is marked below');
  snout(new Vector3(0, 0, 0), at, channels);
  assert.deepEqual([at.z, channels[0]], [0, 0], 'beside the head nothing is drawn out or marked');
});
