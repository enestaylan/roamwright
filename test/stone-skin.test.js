import assert from 'node:assert/strict';
import test from 'node:test';
import { GB } from '../geometry/builder/builder.js';
import { STAIN_SKIN_DEFAULTS, stainSkin, stainTowerFaces, stainWallFaces, stainWallNearPoints } from '../geometry/stones/stone-skin.js';
import { mulberry32 } from '../math/numbers/random.js';

test('stainSkin builds a subdivided skin matching face normal and fade options', () => {
  assert.ok(Object.isFrozen(STAIN_SKIN_DEFAULTS));
  const gb = new GB();
  const stone = [0.6, 0.58, 0.54];
  const soot = [0, 0, 0];
  stainSkin(gb, { stone, stain: soot, u: 4, v: 10, du: 1, dv: 0, outU: 0, outV: 1, y0: 2, width: 6, height: 5 });
  const geo = gb.build();
  // 4 horizontal intervals x 2 vertical intervals x 2 triangles x 3 vertices = 48 vertices
  assert.equal(geo.attributes.position.count, 48);
  const pos = geo.attributes.position.array;
  const norm = geo.attributes.normal.array;
  const normScale = geo.attributes.normal.normalized ? 127 : 1;
  const col = geo.attributes.color.array;
  const colScale = geo.attributes.color.normalized ? 255 : 1;
  let minY = Infinity;
  let maxY = -Infinity;
  let minR = Infinity;
  let maxR = -Infinity;
  for (let i = 0; i < pos.length; i += 3) {
    assert.ok(Math.abs(pos[i + 2] - -(10 + STAIN_SKIN_DEFAULTS.off)) < 1e-5, 'proud of wall face');
    assert.ok(Math.abs(norm[i] / normScale - 0) < 0.02 && Math.abs(norm[i + 2] / normScale - -1) < 0.02, 'normal matches outward face');
    minY = Math.min(minY, pos[i + 1]);
    maxY = Math.max(maxY, pos[i + 1]);
    minR = Math.min(minR, col[i] / colScale);
    maxR = Math.max(maxR, col[i] / colScale);
  }
  assert.ok(Math.abs(minY - 2) < 1e-5 && Math.abs(maxY - 7) < 1e-5);
  // Core colour is darker than edge stone colour
  assert.ok(minR < maxR && Math.abs(maxR - stone[0]) < 0.01);
});

test('stainSkin downward mode puts peak stain at top and fades toward foot', () => {
  const gb = new GB();
  const stone = [0.4, 0.4, 0.4];
  const pale = [0.9, 0.9, 0.9];
  stainSkin(gb, { stone, stain: pale, u: 0, v: 0, du: 0, dv: 1, outU: -1, outV: 0, y0: 5, width: 3, height: 4, down: true, dark: 0.1 });
  const geo = gb.build();
  const pos = geo.attributes.position.array;
  const col = geo.attributes.color.array;
  const colScale = geo.attributes.color.normalized ? 255 : 1;
  let topBright = 0;
  let bottomBright = 0;
  for (let i = 0; i < pos.length; i += 3) {
    if (Math.abs(pos[i + 1] - 9) < 1e-4) topBright = Math.max(topBright, col[i] / colScale);
    if (Math.abs(pos[i + 1] - 5) < 1e-4) bottomBright = Math.max(bottomBright, col[i] / colScale);
  }
  assert.ok(topBright > bottomBright + 0.3, 'downward streak is strongest at top');
});

test('stainWallFaces, stainTowerFaces and stainWallNearPoints produce deterministic geometry', () => {
  const ground = (u, v) => 2 + 0.02 * u - 0.01 * v;
  const stone = [0.55, 0.53, 0.49];
  const soot = [0, 0, 0];
  const pale = [0.85, 0.84, 0.79];

  const run = () => {
    const gb = new GB();
    const rng = mulberry32(42);
    const faces = [
      [-40, 20, 1, 0, 0, 1, 80],
      [-40, 17, 1, 0, 0, -1, 80],
    ];
    stainWallFaces(gb, rng, ground, {
      wallColor: stone,
      stainColor: soot,
      faces,
      skip: u => Math.abs(u) < 6,
      foot: { faces: [faces[1]], step: 6, height: [2.2, 3.6], skip: u => Math.abs(u) < 6 },
    });
    stainTowerFaces(gb, rng, { u: 15, v: 10, topY: 18, width: 8, stoneColor: stone, stainColor: pale });
    stainWallNearPoints(gb, rng, ground, {
      outline: [
        { a: [-40, 20], b: [40, 20] },
        { a: [40, 20], b: [40, -20] },
      ],
      points: [{ u: 15, v: 10 }],
      wallColor: stone,
      stainColor: pale,
      skip: u => Math.abs(u) < 6,
    });
    return gb.build();
  };

  const a = run();
  const b = run();
  assert.ok(a.attributes.position.count > 500, 'all three helpers emitted stain skins');
  assert.deepEqual(a.attributes.position.array, b.attributes.position.array);
  assert.deepEqual(a.attributes.color.array, b.attributes.color.array);
});
