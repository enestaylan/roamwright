import assert from 'node:assert/strict';
import test from 'node:test';
import { createCityFortification, createHouseKit, createNoise, createSpaces, createUnitShapes, mulberry32 } from '../index.js';
import { FOOTING, isFaced, wallFace } from '../geometry/towns/fort-wall-face.js';
import { townFrame } from '../geometry/towns/land-town-ground.js';
import { C } from '../geometry/builder/primitives.js';

const shapes = createUnitShapes();
const houseKit = createHouseKit({ shapes });

function recorder() {
  const boxes = [];
  return { boxes, box: (...args) => boxes.push(args) };
}

test('an unfaced wall keeps its trim in its own builder and colour and adds no course', () => {
  const K = { p: {}, stone: recorder(), grey: recorder() };
  const col = [0.5, 0.4, 0.3];
  const face = wallFace(K, col, C);
  assert.equal(isFaced(K.p), false);
  assert.equal(face.trim, K.stone);
  assert.equal(face.col, col);
  face.footing(0, 1, 0, 4, 3);
  face.band(0, 1, 10, 0, 4, 4);
  assert.equal(K.stone.boxes.length + K.grey.boxes.length, 0);
});

test('a faced wall shows its stone core in the grey builder: trim, footing and string course', () => {
  const K = { p: { facing: { core: 0xa8a090 } }, stone: recorder(), grey: recorder() };
  const face = wallFace(K, [0.5, 0.3, 0.2], C);
  assert.equal(isFaced(K.p), true);
  assert.equal(face.trim, K.grey);
  assert.deepEqual(face.col, C(0xa8a090));
  face.footing(5, 2, -3, 9, 3, 0.4);
  const [u, y, z, w, h, d, , ang] = K.grey.boxes[0];
  assert.deepEqual([u, z, ang], [5, -3, 0.4]);
  assert.ok(Math.abs(y + h - (2 + FOOTING.rise)) < 1e-9, 'the footing course stands its rise above the ground');
  assert.ok(w > 9 && d > 3, 'and projects beyond the face');
  face.band(5, 2, 10, -3, 8, 8);
  assert.ok(K.grey.boxes[1][1] > 2 && K.grey.boxes[1][1] < 12, 'the string course runs part way up the tower');
  assert.equal(K.stone.boxes.length, 0);
});

test('square towers on an arched-gate wall, faced in brick over a stone core', () => {
  const ground = (x, z) => 2 + Math.sin(x * 0.02) * Math.cos(z * 0.02);
  const { addBox } = createSpaces({ ground });
  const fort = createCityFortification({ ground, addBox, shapes, houseKit });
  const build = extra => {
    const plan = {
      yaw: 0.3,
      half: 70,
      depth: 120,
      wall: 0xa86e50,
      inland: true,
      round: true,
      gates: [
        { side: 'front', u: 0 },
        { side: 'back', u: 0 },
      ],
      ...extra,
    };
    const K = fort.cityKit({ id: 'w', decks: [], grid: new Map(), ground }, townFrame({ id: 'w', plan, x: 0, z: 0 }));
    fort.cityWalls(K, mulberry32(3));
    return K;
  };
  const round = build({});
  const square = build({ squareTowers: true });
  const faced = build({ squareTowers: true, facing: { core: 0xb0a898 } });
  assert.equal(round.grey.count, 0);
  assert.notEqual(square.stone.count, round.stone.count, 'square towers replace the round ones');
  assert.equal(square.grey.count, 0, 'an unfaced wall is all one masonry');
  assert.ok(faced.grey.count > 0, 'the core shows in the grey stone');
  assert.ok(faced.stone.count < square.stone.count, 'the trim leaves the face for the core');
  assert.ok(faced.stone.count + faced.grey.count > square.stone.count, 'and the footing and string courses are added');
});
