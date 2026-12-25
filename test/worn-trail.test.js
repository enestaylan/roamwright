import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { ShaderLib } from 'three';
import { ROAD_RIBBON, roadRibbon } from '../geometry/towns/road-ribbon.js';
import { gradeTrailCells, gradedTrailHeight } from '../geometry/land/trail-grade.js';
import { WORN_TRAIL, wornTrailLine, wornTrailWidth } from '../geometry/land/worn-trail.js';
import { createCartTrackMaterial, createFootTrailMaterial } from '../rendering/land/cart-track.js';
import { layRoads } from '../rendering/land/road-ribbons.js';

const straight = [
    [0, 0],
    [200, 0],
    [400, 0],
  ],
  most = WORN_TRAIL.wander.reduce((sum, [, amplitude]) => sum + amplitude, 0),
  readers = { ground: () => 2, soil: () => ({ r: 0.4, g: 0.3, b: 0.2 }), verge: () => ({ r: 0.2, g: 0.35, b: 0.15 }) };

test('a worn trail wanders off its surveyed line between its ends, and keeps it at its ends and in kept places', () => {
  const kept = { x: 300, z: 0, r: 30 },
    line = wornTrailLine(straight, { seed: 4, keep: [kept] });
  assert.deepEqual(line[0], [0, 0]);
  assert.ok(Math.hypot(line.at(-1)[0] - 400, line.at(-1)[1]) < 1e-9);
  let widest = 0;
  for (const [x, z] of line) {
    widest = Math.max(widest, Math.abs(z));
    assert.ok(Math.abs(z) <= most + 1e-9, 'never further aside than its bends add up to');
    if (Math.abs(x - kept.x) < kept.r - 1) assert.ok(Math.abs(z) < 1e-9, 'a street or ford keeps the surveyed line');
  }
  assert.ok(widest > 1, 'it bends by metres between its ends');
  assert.notDeepEqual(line, wornTrailLine(straight, { seed: 5, keep: [kept] }), 'each seed its own bends');
  assert.deepEqual(line, wornTrailLine(straight, { seed: 4, keep: [kept] }), 'the same seed the same trail, on page or worker');
});

test('a worn trail narrows and widens within its shares of the width', () => {
  const [least, most] = WORN_TRAIL.width;
  let lo = Infinity,
    hi = -Infinity;
  for (let s = 0; s < 600; s += 0.5) {
    const w = wornTrailWidth(s, 3);
    lo = Math.min(lo, w);
    hi = Math.max(hi, w);
  }
  assert.ok(lo >= least && hi <= most);
  assert.ok(hi - lo > (most - least) * 0.5, 'it really narrows and widens');
});

test("a foot trail keeps the slope's cross fall where a graded trail cuts a level shelf", () => {
  const fine = Array.from({ length: 31 }, (_, x) => [x * 2, 30]),
    sheet = { x0: 0, z0: 0, spacing: 2, stride: 31 },
    slope = (x, z) => 0.5 * z; // a side slope falling across the line
  const shelf = gradeTrailCells([{ fine, grade: 0.35, w: 2 }], sheet, slope),
    worn = gradeTrailCells([{ fine, grade: 0.35, w: 2, foot: true }], sheet, slope);
  const at = (cells, x, z) => gradedTrailHeight(slope(x * 2, z * 2), cells.get(z * 31 + x));
  assert.equal(at(shelf, 10, 13), at(shelf, 10, 17), 'the graded trail is level across');
  assert.ok(Math.abs(at(worn, 10, 17) - at(worn, 10, 13) - 4) < 1e-9, 'the foot trail lies on the slope as it falls');
  // along a spur the foot trail still cuts, as an offset that fades out across
  const spur = (x, z) => Math.max(0, 10 - Math.abs(x - 30) * 2) + 0.5 * z,
    cut = gradeTrailCells([{ fine, grade: 0.35, w: 2, foot: true }], sheet, spur),
    middle = cut.get(15 * 31 + 15);
  assert.ok(middle.worn === 1 && middle.cut < -3 && middle.wornMix === 1);
  assert.ok(cut.get(17 * 31 + 15).wornMix <= 0.5 && !cut.has(20 * 31 + 15), 'the cut fades out within a few cells');
  // its fill does not dam water at a ford
  const ford = { y: 0, mix: 0, wornMix: 1, worn: 1 };
  assert.equal(gradedTrailHeight(11.5, { ...ford, cut: 2 }, 12), 11.5);
  assert.equal(gradedTrailHeight(11.5, { ...ford, cut: -1 }, 12), 10.5);
  // where it keeps its surveyed line (a street, a scene's ground) it keeps the graded shelf too
  const kept = gradeTrailCells([{ fine, grade: 0.35, w: 2, foot: { keep: [{ x: 20, z: 30, r: 6 }] } }], sheet, slope);
  assert.equal(at(kept, 10, 13), at(kept, 10, 17), 'level across inside the kept circle');
  assert.ok(Math.abs(at(kept, 28, 17) - at(kept, 28, 13) - 4) < 1e-9, 'on the slope beyond it');
});

test('a foot trail is laid on its worn line, narrows and widens, keeps a narrow verge and fades where the ground holds none', () => {
  const trail = { pts: straight, w: 2, foot: { seed: 2 } },
    m = ROAD_RIBBON.across.length + 2,
    rock = (x, z) => (x > 150 && x < 250 ? 0 : 1),
    ribbon = roadRibbon(trail, { ...readers, wear: rock });
  const row = i => ({ z: (ribbon.position[i * m * 3 + 2] + ribbon.position[(i * m + m - 1) * 3 + 2]) / 2, x: ribbon.position[i * m * 3] });
  const rows = ribbon.position.length / 3 / m;
  let aside = 0,
    faded = 0;
  const halves = new Set();
  for (let i = 0; i < rows; i++) {
    const { x, z } = row(i);
    aside = Math.max(aside, Math.abs(z));
    halves.add(ribbon.road[i * m * 4 + 2].toFixed(2));
    const alpha = ribbon.color[(i * m + Math.floor(m / 2)) * 4 + 3];
    if (x > 160 && x < 240) assert.equal(alpha, 0, 'it fades out over the rock');
    else if (alpha > 0) faded++;
  }
  assert.ok(aside > 1, 'its rows follow the worn line');
  assert.ok(halves.size > 10, 'its half width changes along it');
  assert.ok(faded > 0);
  const across = Math.abs(ribbon.position[2] - ribbon.position[(m - 1) * 3 + 2]);
  assert.ok(Math.abs(across - 2 * (WORN_TRAIL.width[1] + ROAD_RIBBON.footVerge)) < 0.2, 'a narrow verge beyond its widest');
});

test('foot trails are drawn by their own material, made once a laying, and earth roads by the earth', () => {
  const made = [],
    earth = new THREE.MeshStandardMaterial({ name: 'earth' }),
    foot = new THREE.MeshStandardMaterial({ name: 'foot' }),
    roads = [
      { pts: straight, w: 5 },
      { pts: straight, w: 2, foot: true },
      { pts: straight, w: 2, foot: { seed: 1 } },
    ];
  const meshes = layRoads({
    roads,
    parent: new THREE.Group(),
    ...readers,
    material: kind => (made.push(kind), kind === 'foot' ? foot : earth),
  });
  assert.deepEqual(made, ['earth', 'foot']);
  assert.deepEqual(
    meshes.map(mesh => mesh.material.name),
    ['earth', 'foot', 'foot'],
  );
});

test('a foot trail has no wheel ruts, and its own program', () => {
  const fragmentOf = material => {
    const shader = { uniforms: {}, vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader };
    material.onBeforeCompile(shader);
    return shader.fragmentShader;
  };
  const trail = createFootTrailMaterial({ grit: null }),
    cart = createCartTrackMaterial({ grit: null }),
    frag = fragmentOf(trail);
  assert.doesNotMatch(frag, /gauge/);
  assert.match(frag, /feet = exp\(/);
  assert.match(frag, /uniform vec3 uEarth;/, 'its trodden earth a uniform, declared outside main');
  assert.doesNotMatch(fragmentOf(cart), /uEarth/, "the cart track's program is as it was");
  assert.match(frag, /if \(near > 0\.0\)/, 'grit only at walking distance');
  assert.doesNotMatch(frag, /root/, 'no root is ruled across the tread: it reads as a seam');
  assert.notEqual(trail.customProgramCacheKey(), cart.customProgramCacheKey());
});
