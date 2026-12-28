import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { fitHead } from '../geometry/people/head-fit.js';
import { headNear } from '../geometry/people/head-near.js';
import { headMesh } from '../geometry/people/head-mesh.js';
import { headWarp } from '../geometry/people/head-traits.js';
import { CUTS, scalp } from '../geometry/people/hair-cuts.js';
import { STRAND } from '../geometry/people/hair-ribbon.js';
import { fromAfar } from '../geometry/people/hair-single.js';
import { growPersonHair } from '../geometry/people/person-hair.js';
import { shortnessOf } from '../geometry/people/hair-choice.js';
import { HAIR_FAR } from '../geometry/people/hair-tags.js';
import { C } from '../geometry/builder/primitives.js';
import { mulberry32 } from '../math/numbers/random.js';
import { createHair } from '../rendering/people/hair.js';
import { LOOK, buildBody } from './figure-stage.js';

const same = (p, out) => {
  for (let k = 0; k < 3; k++) out[k] = p[k];
  return out;
};
const grownAs = look =>
  growPersonHair(
    { colour: [0.2, 0.1, 0.05], brow: 0, lashes: false, ...look },
    { mesh: headMesh(), warp: headWarp({}) },
    same,
    mulberry32(4),
  ).parts();

// The share of the scalp, where hair stands thick, that lies under a lock: the locks are laid down on the skin, a cell of it a millimetre
// and a half wide, and the places looked at are spread evenly over it.
function covered({ position, index }) {
  const CELL = 1.5,
    FINE = 12,
    PLACES = 6000,
    under = new Set(),
    key = p => p.map(v => Math.round(v / CELL)).join(),
    onSkin = p => {
      const out = headNear.gradient(...p, [0, 0, 0]),
        off = headNear.distance(...p);
      return p.map((v, k) => v - out[k] * off);
    },
    between = (at, corners, t, u, v) =>
      [0, 1, 2].map(k => at[corners[t] * 3 + k] * (1 - u - v) + at[corners[t + 1] * 3 + k] * u + at[corners[t + 2] * 3 + k] * v);
  for (let t = 0; t < index.length; t += 3)
    for (let i = 0; i <= FINE; i++)
      for (let j = 0; i + j <= FINE; j++) under.add(key(onSkin(between(position, index, t, i / FINE, j / FINE))));
  const { at, index: corners } = headMesh(),
    chance = mulberry32(9);
  let [all, hidden] = [0, 0];
  while (all < PLACES) {
    const t = Math.floor((chance() * corners.length) / 3) * 3,
      [u, v] = [chance() / 2, chance() / 2],
      p = onSkin(between(at, corners, t, u, v));
    if (scalp(...p, CUTS.cropped) < 0.9) continue;
    all++;
    if (under.has(key(p))) hidden++;
  }
  return hidden / all;
}

test('clipped hair covers the scalp and lies along it', () => {
  const parts = grownAs({ cut: 'cropped' }),
    share = covered(parts);
  assert.ok(share > 0.96, `${(share * 100).toFixed(1)} % of the scalp lies under a lock`);
  let most = 0;
  for (let i = 0; i < parts.position.length; i += 3) most = Math.max(most, headNear.distance(...parts.position.subarray(i, i + 3)));
  assert.ok(most < 12, `a lock stands ${most.toFixed(1)} mm off`);
});

test('grey is a share of the locks, and the rest keep their colour and their places', () => {
  const [plain, going] = [grownAs({ cut: 'cropped' }), grownAs({ cut: 'cropped', grey: 0.25 })];
  const pale = ({ color }) => {
    let n = 0;
    for (let i = 0; i < color.length; i += 4) if (color[i + 2] > 0.6 * color[i]) n++;
    return n / (color.length / 4);
  };
  assert.equal(pale(plain), 0);
  assert.ok(Math.abs(pale(going) - 0.25) < 0.03, `${pale(going)}`);
});

test('the engine’s own head fitted to itself is left as it is', () => {
  const { at, index } = headMesh(2),
    { warp, unit } = fitHead({ position: at, index, eyes: [0, 0, 72] });
  assert.ok(Math.abs(unit - 1) < 0.02, `${unit}`);
  let most = 0;
  for (let i = 0; i < at.length; i += 3) {
    if (at[i + 1] < 0 || at[i + 2] > 40) continue; // over the skull, where hair grows
    const p = [at[i], at[i + 1], at[i + 2]],
      q = warp(p, [0, 0, 0]);
    most = Math.max(most, Math.hypot(...q.map((v, k) => v - p[k])));
  }
  assert.ok(most < 3.5, `a place of the skull moves by ${most.toFixed(2)} mm`);
});

test('hair stands on a head of another shape: a ball twice as large, in its own measure', () => {
  const ball = new THREE.SphereGeometry(0.2, 32, 24),
    eyes = [0, 0.02, 0.19],
    position = ball.attributes.position.array.slice(),
    { mesh, dispose } = createHair({ cut: 'cropped', brow: 0, lashes: false, head: { position, index: ball.index.array, eyes } }),
    points = mesh.geometry.attributes.position.array;
  const off = [];
  for (let i = 0; i < points.length; i += 3) off.push(Math.hypot(points[i], points[i + 1], points[i + 2]) - 0.2);
  off.sort((a, b) => a - b);
  // (a ball has neither nape nor jaw: the few locks that grow there on a head are left out)
  const [near, far] = [0.02, 0.98].map(share => off[Math.floor(share * (off.length - 1))]);
  assert.ok(near > -0.006 && far < 0.02, `from ${(near * 1000).toFixed(1)} to ${(far * 1000).toFixed(1)} mm off the ball`);
  dispose();
});

test('hair with nothing passed is a mesh ready for a scene, the same from the same seed', () => {
  const [a, b, c] = [createHair(), createHair(), createHair({ seed: 2 })].map(({ mesh }) => mesh.geometry.attributes.position.array);
  assert.ok(a.length > 1000);
  assert.deepEqual(a, b);
  assert.notDeepEqual(a.slice(0, 300), c.slice(0, 300));
});
test('a cropped head has the colour of its hair near by and farther off, and not the skin’s', () => {
  const CROWN = 1.73; // metres
  for (const hair of [0x7a4a34, 0xb8965a, 0x211914]) {
    const look = { ...LOOK, person: {}, hairStyle: 'cropped', skin: 0xdab18f, hair },
      own = C(hair);
    const share = (points, colourOf, belongs) => {
      const sum = [0, 0, 0];
      let count = 0;
      for (let i = 0; i * 3 < points.length; i++) {
        if (points[i * 3 + 1] < CROWN || !belongs(i)) continue;
        colourOf(i).forEach((v, k) => (sum[k] += v));
        count++;
      }
      return sum.map((v, k) => v / count / own[k]);
    };
    for (const lod of [0, 1, 2, 3]) {
      const { parts, head } = buildBody(look, 7, lod),
        strands = lod ? null : head.hair,
        [red, green, blue] = strands
          ? share(
              strands.position,
              i => [0, 1, 2].map(k => (strands.color[i * 4 + k] / 255) ** 2),
              () => true,
            )
          : share(
              parts.position,
              i => [0, 1, 2].map(k => parts.color[i * 3 + k] / 255),
              i => Math.abs(parts.aTag[i] - HAIR_FAR) < 0.005,
            );
      const told = `0x${hair.toString(16)}, detail ${lod}: ${[red, green, blue].map(v => v.toFixed(2))} of the hair's own`;
      // (farther off the shade between the locks is in the colour)
      assert.ok(Math.min(red, green, blue) > 0.35 && Math.max(red, green, blue) < 1.35, told);
      assert.ok(Math.max(red, green, blue) / Math.min(red, green, blue) < 1.5, told);
    }
  }
});

test('a hair that lies by itself on a greying head has the whole head’s colour: grey, a pixel broad, it would be a white speck', () => {
  const colour = [0.2, 0.1, 0.05],
    grey = 0.25,
    { color, aRun } = grownAs({ cut: 'short', grey, colour }),
    whole = fromAfar(colour, grey);
  let count = 0;
  for (let i = 0; i * 4 < aRun.length; i++) {
    if (aRun[i * 4 + 3] !== STRAND.single) continue;
    count++;
    const [red, , blue] = [0, 1, 2].map(k => (color[i * 4 + k] / 255) ** 2);
    assert.ok(Math.abs(blue / red - whole[2] / whole[0]) < 0.03, `blue is ${(blue / red).toFixed(2)} of red`);
  }
  assert.ok(count > 1000);
});

test('hair says how short it is: cropped 1, falling 0, and a beard speaks for a bald head', () => {
  const of = look => shortnessOf({ colour: [0, 0, 0], ...look });
  for (const cut of ['cropped', 'short', 'balding']) assert.equal(of({ cut }), 1, cut);
  for (const cut of ['long', 'ragged', 'wild']) assert.equal(of({ cut }), 0, cut);
  assert.equal(of({ cut: 'cropped', length: 6 }), 0);
  assert.deepEqual([of({ beard: 'short' }), of({ beard: 'long' })], [1, 0]);
});
