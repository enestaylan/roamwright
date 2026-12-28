// What a town adds to its land, from rows: trees, yards, its sounds, its paving and the net over its harbour.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Matrix4 } from 'three';
import { GeometryBuilder } from '../geometry/builder/builder.js';
import { QUAY_REEDS, quayReeds } from '../geometry/plants/shore-reeds.js';
import { buildClayOven } from '../geometry/towns/clay-kiln.js';
import { pierBerths } from '../geometry/towns/harbour-front.js';
import { layPlank } from '../geometry/towns/harbour-gangway.js';
import { growBeachPalms, growTownGroves } from '../geometry/towns/town-groves.js';
import { raiseTownYards } from '../geometry/towns/town-yards.js';
import { mulberry32 } from '../math/numbers/random.js';
import { landPaving, landSounds } from '../motion/solids/land-conditions.js';
import { createSlungNet } from '../rendering/towns/slung-net.js';

const townKit = (height = () => 4) => {
  const solids = [],
    wood = new GeometryBuilder();
  wood.M = new Matrix4();
  return {
    f: { water: 0, world: (u, v) => [u, -v] },
    Y: height,
    solid: (...solid) => solids.push(solid),
    solids,
    herds: [],
    wood,
    grey: new GeometryBuilder(),
  };
};

test('a nursery stands in its rows, and nothing grows in the water', () => {
  const nursery = [{ u: 0, v: 0, rows: 3, per: 5, gap: 2, row: 3 }];
  assert.equal(growTownGroves(townKit(), { nursery }, mulberry32(1)).length, 15 * 16);
  assert.equal(
    growTownGroves(
      townKit(() => 0.5),
      { nursery },
      mulberry32(1),
    ).length,
    0,
  );
  const kit = townKit(),
    old = growTownGroves(kit, { groves: [{ u: 0, v: 0, r: 40, n: 6 }] }, mulberry32(2));
  assert.equal(old.length / 16, kit.solids.length);
});

test('a corral tells its horses and is fenced, and a boat is built by whoever knows how', () => {
  const kit = townKit(),
    boats = [],
    houses = {};
  Object.assign(kit, { kit: houses });
  kit.f.yaw = 1;
  raiseTownYards(
    kit,
    [
      { kind: 'corral', u: 5, v: 9, r: 8, horses: 3, coat: 1 },
      { kind: 'boat', u: 4, v: 3, turn: 2, len: 5 },
      { kind: 'boat', u: 0, v: 0 },
    ],
    mulberry32(3),
    {
      kitAt: (into, x, y, z, yaw, solid, build, random) => build(Object.assign(into, { x, y, z, yaw }), random),
      boat: (into, random, length, open) => boats.push({ ...into, length, open, kit: into === houses }),
    },
  );
  assert.deepEqual(kit.herds, [{ coat: 1, x: 5, z: -9, r: 8, horses: 3 }]);
  assert.ok(kit.wood.build().attributes.position.count > 100);
  assert.deepEqual(
    boats.map(({ x, y, z, yaw, length, open, kit: own }) => [x, y, z, yaw, length, open, own]),
    [
      [4, 3.75, -3, 3, 5, true, true],
      [0, 3.75, -0, 1, 6, true, true],
    ],
  );
  assert.deepEqual(kit.solids.slice(-2), [
    [4, 3, 1.2, 2.5, 2],
    [0, 0, 1.2, 3, 0],
  ]);
});

test('reeds stand in the shallows either side of a quay, as tall as the water asks, and none in the deep or on dry land', () => {
  const kit = townKit((u, v) => v * 0.2),
    rows = [];
  quayReeds(
    kit,
    { from: 30, reach: 60, out: 20 },
    {
      plant: (kind, colour, matrix) => rows.push([kind, ...matrix.elements]),
      hash: (i, j) => (i + j) % 2,
      random: mulberry32(5),
    },
  );
  assert.ok(rows.length > 60 && rows.length % QUAY_REEDS.stems === 0);
  assert.ok(rows.some(([, ...m]) => m[12] < -20) && rows.some(([, ...m]) => m[12] > 20));
  for (const [kind, ...m] of rows) {
    assert.ok(QUAY_REEDS.kinds.includes(kind));
    assert.ok(m[13] >= -2.5 - 1e-6 && m[13] <= 0.2 + 1e-6);
    assert.ok(m[13] + m[5] * QUAY_REEDS.tall >= 1.9 - 1e-6, 'it reaches out of the water');
  }
});

test('palms lean out to sea over sand a little above the water, and a shore with none has none', () => {
  const beach = { from: 40, reach: 90 },
    palms = growBeachPalms(
      townKit((u, v) => v * 0.1),
      beach,
      mulberry32(6),
    );
  assert.ok(palms.length / 16 > 6);
  for (let i = 0; i < palms.length; i += 16) {
    assert.ok(palms[i + 13] >= 0.4 && palms[i + 13] <= 2.6);
    assert.ok(palms[i + 6] > 0, 'its top hangs toward the sea, along +z here');
  }
  assert.equal(growBeachPalms(townKit(), beach, mulberry32(6)).length, 0);
});

test('a plank falls from the quay to the ship beside it', () => {
  const { wood } = townKit();
  layPlank(wood, { along: 12, quay: 2.4, edge: 1, wide: 1.8, long: 7.6, colour: [0.1, 0.1, 0.1] });
  const { min, max } = new Box3().setFromBufferAttribute(wood.build().attributes.position);
  assert.ok(Math.abs(min.x - 11.1) < 1e-5 && Math.abs(max.x - 12.9) < 1e-5);
  assert.ok(min.z > 0.9 && max.z < 8.7 && min.y < 1.5 && max.y > 2.5);
});

test('a bread oven is a dome with a dark mouth in front', () => {
  const clay = new GeometryBuilder(),
    soot = new GeometryBuilder();
  buildClayOven({ clay, soot }, { x: 3, z: 2, width: 2, height: 2.6 });
  const dome = new Box3().setFromBufferAttribute(clay.build().attributes.position),
    mouth = new Box3().setFromBufferAttribute(soot.build().attributes.position);
  assert.ok(Math.abs(dome.min.x - 2) < 0.05 && Math.abs(dome.max.x - 4) < 0.05 && dome.max.y > 1);
  assert.ok(mouth.max.z > dome.max.z && mouth.min.z < dome.max.z);
});

test('a town is heard in it and not far from it, and stone floors laid later are paving too', () => {
  const plan = { half: 100, depth: 200, quayHalf: 40 },
    frames = [{ plan, u: x => x, v: (x, z) => -z }],
    heard = landSounds({ frames, bank: () => 500, shore: () => 500, waterside: () => 0 });
  assert.equal(heard(0, -50, {}).city, 1);
  assert.equal(heard(900, -50, {}).city, 0);
  assert.equal(heard(0, 0, {}).harbour, 1);
  const decks = [],
    pavedAt = landPaving({ decks, frames: [], onRoad: () => false });
  assert.equal(pavedAt(0, 0), false);
  decks.push({ surface: 'stone', x: 0, z: 0, hx: 2, hz: 2, c: 1, s: 0, y: 1 });
  assert.equal(pavedAt(0, 0), true);
});

test('a net is one sheet, cut out by its card', () => {
  const net = createSlungNet({ position: new Float32Array(9), uv: new Float32Array(6), index: new Uint32Array([0, 1, 2]) });
  assert.equal(net.geometry.index.count, 3);
  assert.ok(net.material.map && net.material.alphaTest > 0);
});

test('boats alternate along a pier from the edge of its quay', () => {
  const boats = [];
  pierBerths({ world: (u, v) => [u, -v], water: 1, yaw: 2 }, { u: 8, v: 2, craft: 3 }, (...at) => boats.push(at), {
    first: 6,
    off: 3,
    gap: 10,
  });
  assert.deepEqual(boats, [
    [11, 1, 4, 2],
    [5, 1, 9, 2],
    [11, 1, 14, 2],
  ]);
});
