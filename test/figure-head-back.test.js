import assert from 'node:assert/strict';
import test from 'node:test';
import { createFigureBuilder } from '../index.js';
import { headFn } from '../geometry/people/head-shape.js';

// A face is drawn by where a point lies up and across; the back of a head has points at the same places, and none of a face.
// A skin as dark as these is drawn with the sheen it shows its form by, the forehead's among it.
const { buildBody } = createFigureBuilder();
const EYES = 1.665, // the height of the eyes, the middle of the head
  LEVEL = { eye: EYES, mouth: EYES - 0.067, brow: EYES + 0.02 },
  skull = headFn();
const LOOKS = {
  bald: { bare: true, garb: 'skin', hairStyle: 'bald', skin: 0x1c1a1b },
  aged: { bare: true, garb: 'skin', hairStyle: 'bald', skin: 0x1c1a1b, age: 0.8, beard: true },
};

// The bare points behind the middle of a head built at a level of detail, between the jaw and the crown.
function behind(look, lod) {
  const { position, normal, color, aTag } = buildBody(look, 7, lod).parts,
    scale = normal instanceof Float32Array ? 1 : 1 / 127,
    points = [];
  for (let i = 0; i < position.length; i += 3) {
    const [x, y, z] = position.subarray(i, i + 3);
    if (y < EYES - 0.07 || y > EYES + 0.08 || z > -0.045 || Math.abs(x) > 0.062 || (aTag && aTag[i / 3] !== 1)) continue;
    if (skull.reach(x, y - EYES, z) < 0.92) continue; // the top of the neck, buried in the head
    points.push({ x, y, z, n: [...normal.subarray(i, i + 3)].map(v => v * scale), light: color[i] + color[i + 1] + color[i + 2] });
  }
  return points;
}

for (const [name, look] of Object.entries(LOOKS))
  for (const lod of [0, 1])
    test(`the back of a ${name} head at detail ${lod} faces backward and carries no part of a face`, () => {
      const points = behind(look, lod);
      assert.ok(points.length > 8, `only ${points.length} points`);
      for (const { x, y, z, n } of points) {
        const out = (n[0] * x + n[2] * (z + 0.01)) / Math.hypot(x, z + 0.01);
        assert.ok(out > 0.2, `the skin at ${[x, y, z].map(v => v.toFixed(3))} is turned into the head (${out.toFixed(2)})`);
      }
      // where the eyes, the mouth and the brows lie in front, the skin behind is no darker or lighter than the skull about it
      const usual = points.map(p => p.light).sort((a, b) => a - b)[points.length >> 1];
      for (const level of [LEVEL.eye, LEVEL.brow, LEVEL.mouth])
        for (const p of points.filter(q => Math.abs(q.y - level) < 0.012))
          assert.ok(Math.abs(p.light / usual - 1) < 0.16, `a mark behind at ${p.y.toFixed(3)}: ${(p.light / usual).toFixed(2)}`);
    });
