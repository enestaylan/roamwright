import assert from 'node:assert/strict';
import test from 'node:test';
import { CityFaces, SURFACE, SURFACES } from '../geometry/builder/city-surface.js';
import { beamsAlong, buildBeam } from '../geometry/ground/area-edges.js';
import { layGround } from '../geometry/ground/laid-ground.js';
import { softCorners } from '../math/plane/soft-corners.js';

const LAWN = [[0, 0], [30, 0], [30, 20], [0, 20]]; // prettier-ignore

test('a corner goes round on a curve, and an edge that hardly turns stays as it is', () => {
  const soft = softCorners(LAWN, 3);
  assert.ok(soft.length > 28);
  for (const [i, [x, z]] of soft.entries()) {
    assert.ok(x >= 0 && x <= 30 && z >= 0 && z <= 20);
    // no corner is left, and no two points are one
    assert.ok(LAWN.every(([cx, cz]) => Math.hypot(x - cx, z - cz) > 1));
    const [nx, nz] = soft[(i + 1) % soft.length];
    assert.ok(Math.hypot(nx - x, nz - z) > 0.05);
  }
  const nearly = [[0, 0], [10, 0], [20, 0.5], [20, 20], [0, 20]]; // prettier-ignore
  assert.ok(softCorners(nearly, 2).some(([x, z]) => x === 10 && z === 0));
});

test('an arc told in a few straight pieces is round again, and the true corners stay sharp', () => {
  const apse = [[-4, 0], [-4, 6], [4, 6], [4, 0], [3.7, -1.53], [2.83, -2.83], [1.53, -3.7], [0, -4], [-1.53, -3.7], [-2.83, -2.83], [-3.7, -1.53]]; // prettier-ignore
  const soft = softCorners(apse, Infinity, { upTo: 0.7 });
  for (const x of [-4, 4]) assert.ok(soft.some(point => point[0] === x && point[1] === 6));
  const arc = soft.filter(([, z]) => z < -0.9);
  assert.ok(arc.length > 24, `${arc.length} points`);
  for (const [x, z] of arc) assert.ok(Math.abs(Math.hypot(x, z) - 4) < 0.1);
});

test('a curve ends before the next one begins, however short the way between', () => {
  const small = softCorners([[0, 0], [1, 0], [1, 1], [0, 1]], 9); // prettier-ignore
  assert.equal(new Set(small.map(point => point.join())).size, small.length);
});

test('the outer edge of a kerb is rounded off by its nose, and stands no higher or farther out for it', () => {
  const kerb = beamsAlong({ line: [...LAWN].reverse(), closed: true, width: 0.2, beyond: () => 'road', levels: () => [0, 0.15] }),
    built = nose => {
      const faces = new CityFaces().use(SURFACE.granite, [0.5, 0.5, 0.5]);
      for (const beam of kerb) buildBeam(faces, beam, nose);
      return { faces: faces.faces, ...faces.parts() };
    },
    [sharp, worn] = [built(0), built(0.03)];
  assert.equal(worn.faces, sharp.faces + 2 * kerb.length);
  let isOnCorner = false;
  for (let i = 0; i < worn.position.length; i += 3) {
    const [x, y, z] = worn.position.slice(i, i + 3);
    assert.ok(x > -1e-4 && x < 30 + 1e-4 && z > -1e-4 && z < 20 + 1e-4 && y < 0.15 + 1e-4);
    isOnCorner ||= Math.abs(z) < 1e-4 && y > 0.149;
  }
  assert.equal(isOnCorner, false);
});

test('a sunken road rounds the kerb towards the tyres and meets the high walk without a slit', () => {
  const ground = layGround({
    heightAt: () => 0,
    rect: { x0: -8, x1: 8, z0: -8, z1: 8 },
    areas: [
      {
        line: [
          [-8, 0],
          [8, 0],
        ],
        width: 6,
        surface: 'asphalt',
        colour: 0x515151,
        rise: -0.13,
        edge: { width: 0.2, nose: 0.03 },
      },
    ],
  });
  const backs = new Set(),
    fronts = new Set();
  for (const { faces } of ground.tiles()) {
    const { position, normal, kind } = faces.parts();
    for (let at = 0; at < position.length / 3; at++) {
      if (kind[4 * at] % SURFACES !== SURFACE.granite) continue;
      const z = position[at * 3 + 2],
        y = position[at * 3 + 1];
      if (Math.abs(z) === 3 && y === 0) backs.add(Math.sign(z));
      if (Math.abs(Math.abs(z) - 2.8) < 1e-5) assert.ok(y <= -0.0299);
      if (normal[at * 4 + 1] > 0 && normal[at * 4 + 1] < 127) {
        assert.ok(Math.abs(z) < 2.83 && z * normal[at * 4 + 2] < 0);
        fronts.add(Math.sign(z));
      }
    }
  }
  assert.equal(backs.size, 2);
  assert.equal(fronts.size, 2);
});

test('the caps of an isolated kerb meet every facet of its rounded lip', () => {
  for (const inside of [true, false]) {
    const faces = new CityFaces().use(SURFACE.granite, [0.5, 0.5, 0.5]);
    const beams = beamsAlong({ line: [[0, 0], [1, 0]], closed: false, width: 0.2, beyond: () => 'road', levels: () => [0, 0.15] }); // prettier-ignore
    for (const beam of beams) buildBeam(faces, beam, 0.03, inside);
    const { position } = faces.parts();
    for (const end of [0, 1]) {
      const rim = new Map();
      for (let i = 0; i < position.length; i += 3) {
        const [x, y, z] = position.slice(i, i + 3);
        if (x === end && y > 0.1) rim.set(z, (rim.get(z) ?? 0) + 1);
      }
      // At either end the four upper corners are shared by the lengthwise faces and their cap.
      assert.deepEqual([...rim.values()].sort(), [3, 3, 4, 4]);
    }
  }
});

test('only the stretch of a road kerb by a paved strip takes its colour and rounded nose', () => {
  const ground = layGround({
    heightAt: () => 0,
    rect: { x0: -8, x1: 8, z0: -8, z1: 8 },
    areas: [
      {
        line: [
          [-6, 4],
          [0, 4],
        ],
        width: 2,
        surface: 'flags',
        colour: 0xdddddd,
        kerbColour: 0xbb6040,
        kerbNose: 0.03,
      },
    ],
    kerbs: [
      {
        line: [
          [-7, 3],
          [7, 3],
          [7, -3],
          [-7, -3],
        ],
        group: 'road',
        width: 0.2,
        colour: 0x707070,
        holds: { surface: 'asphalt', colour: 0x444444, rise: -0.13 },
      },
    ],
  });
  const seen = new Set();
  for (const { faces } of ground.tiles()) {
    const { position, kind, normal, paint } = faces.parts();
    for (let i = 0; i < position.length / 3; i++) {
      const x = position[3 * i],
        z = position[3 * i + 2];
      if (kind[4 * i] % SURFACES !== SURFACE.granite || z < 2.79 || Math.abs(x) < 0.1 || Math.abs(x) > 5.9) continue;
      const isRed = paint[4 * i] > paint[4 * i + 1];
      assert.equal(isRed, x < 0);
      const bevel = normal[4 * i + 1] > 0 && normal[4 * i + 1] < 127;
      if (bevel) assert.ok(isRed);
      seen.add(bevel ? 'lip' : isRed ? 'red' : 'grey');
    }
  }
  assert.deepEqual(seen, new Set(['lip', 'red', 'grey']));
});

test('a kerb ends at a stair cheek even where the next corner is only a hand away', () => {
  const kerb = {
    line: [
      [-5, 3],
      [-1.3, 3],
      [-1, 3],
      [5, 3],
      [5, -3],
      [-5, -3],
    ],
    group: 'road',
    width: 0.18,
    holds: { surface: 'asphalt', rise: -0.12 },
  };
  const ground = layGround({
    heightAt: () => 0,
    rect: { x0: -8, z0: -8, x1: 8, z1: 8 },
    areas: [],
    kerbs: [kerb],
    flights: [{ from: [0, 2.9], to: [0, 6], width: 2, y0: 0, y1: 1.2, steps: 8, cheeks: { width: 0.25, rise: 0.4 } }],
  });
  const front = ground.edgesOf(kerb).filter(({ from, to }) => from[1] === 3 && to[1] === 3);
  assert.ok(front.some(({ from }) => from[0] < -2));
  assert.ok(front.some(({ to }) => to[0] > 2));
  for (const { from, to } of front) assert.ok(to[0] <= -1.24 || from[0] >= 1.24);
});
