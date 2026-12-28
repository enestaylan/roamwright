// What a town adds to its land, from rows: trees, yards, its sounds, its paving and the net over its harbour.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4 } from 'three';
import { GeometryBuilder } from '../geometry/builder/builder.js';
import { growTownGroves } from '../geometry/towns/town-groves.js';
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
    boats = [];
  raiseTownYards(
    kit,
    [
      { kind: 'corral', u: 5, v: 9, r: 8, horses: 3, coat: 1 },
      { kind: 'boat', u: 0, v: 0, turn: 2 },
    ],
    mulberry32(3),
    {
      boat: (yard, turn) => boats.push(turn),
    },
  );
  assert.deepEqual(kit.herds, [{ coat: 1, x: 5, z: -9, r: 8, horses: 3 }]);
  assert.ok(kit.wood.build().attributes.position.count > 100);
  assert.deepEqual(boats, [2]);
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
