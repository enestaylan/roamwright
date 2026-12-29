import assert from 'node:assert/strict';
import test from 'node:test';
import { createFigureBuilder } from '../index.js';
import { headForm } from '../geometry/people/head-form.js';
import { headWarp } from '../geometry/people/head-traits.js';
import { personOf } from '../geometry/people/person-of.js';

const LOOK = { garb: 'tunic', h: 1, w: 1, skin: 0xb98f6e, hair: 0x2a2018, c1: 0x445566, c2: 0x332211, hairStyle: 'short', person: {} },
  STEEP = 2.7, // millimetres a cheek falls back in one millimetre toward its side, at the most
  RINGED = 1.6, // millimetres the skin under an eye may stand out before the cheek below it
  ALIKE = 0.1; // how far apart a face may be near and far off

// How far forward the sculpted face stands at a place seen from the front (millimetres).
function front(x, y) {
  let z = 125;
  for (let i = 0; i < 200; i++) {
    const off = headForm.distance(x, y, z);
    if (off < 0.005) break;
    z -= off * 0.6;
  }
  return z;
}

test('beside the mouth the cheek runs back in one sweep: no edge from its corner to the jaw', () => {
  for (let y = -52; y >= -80; y -= 2)
    for (let x = 24; x < 37; x++) {
      const falls = front(x, y) - front(x + 1, y);
      assert.ok(falls < STEEP, `${falls.toFixed(1)} mm at ${x}, ${y}`);
    }
});

test('no eye stands so far out of its socket that a ring lies under it', () => {
  const [under, cheek] = [-10, -18].map(y => [30, y, front(30, y)]);
  for (const fem of [0, 1])
    for (let seed = 1; seed <= 60; seed++) {
      const { traits } = personOf({ ...LOOK, fem }, seed * 7919),
        warp = headWarp(traits),
        out = [under, cheek].map(p => warp(p, [0, 0, 0])[2]);
      assert.ok(out[0] - out[1] < RINGED, `${fem ? 'woman' : 'man'} ${seed}: ${(out[0] - out[1]).toFixed(1)} mm`);
    }
});

// The middle colour of a head's skin on the brow and the cheeks, linear.
function skinOf(position, colour, count, eye, read, part = null) {
  const sum = [0, 0, 0, 0];
  for (let i = 0; i < count; i++) {
    const [x, y, z] = [position[i * 3], position[i * 3 + 1] - eye[1], position[i * 3 + 2]].map(v => v * 1000),
      brow = Math.abs(x) < 34 && y > 36 && y < 50,
      cheek = Math.abs(x) > 24 && Math.abs(x) < 46 && y > -44 && y < -22;
    if (z < 55 || !(part === 'cheek' ? cheek : brow || cheek)) continue;
    for (let k = 0; k < 3; k++) sum[k] += read(i, k, colour);
    sum[3]++;
  }
  assert.ok(sum[3] > 6, 'points of skin');
  return sum.slice(0, 3).map(v => v / sum[3]);
}

test('a face far off is as light as the same one near, and of the same colour', () => {
  const { buildBody } = createFigureBuilder({});
  for (const skin of [0xe3b999, 0xb98f6e, 0x6b4630]) {
    const look = { ...LOOK, skin, hairStyle: 'bald' },
      [near, far] = [0, 1].map(lod => buildBody(look, 7, lod)),
      { flesh } = near.head,
      stride = (far.parts.color.length * 3) / far.parts.position.length,
      close = skinOf(flesh.position, flesh.color, flesh.position.length / 3, near.eyeP, (i, k, c) => (c[i * 4 + k] / 255) ** 2),
      off = skinOf(far.parts.position, far.parts.color, far.parts.position.length / 3, far.eyeP, (i, k, c) => c[i * stride + k] / 255);
    for (let k = 0; k < 3; k++)
      assert.ok(
        Math.abs(off[k] / close[k] - 1) < ALIKE,
        `${skin.toString(16)}: ${off.map(v => v.toFixed(3))} beside ${close.map(v => v.toFixed(3))}`,
      );
  }
});

test('blood flushes a cheek, and it stays the skin that was given', () => {
  const { buildBody } = createFigureBuilder({}),
    skin = 0xe3b999,
    given = [16, 8, 0].map(at => ((((skin >> at) & 255) / 255 + 0.055) / 1.055) ** 2.4),
    { head, eyeP } = buildBody({ ...LOOK, skin }, 7, 0),
    { position, color } = head.flesh,
    near = skinOf(position, color, position.length / 3, eyeP, (i, k, c) => (c[i * 4 + k] / 255) ** 2, 'cheek'),
    shares = near.map((v, k) => v / given[k]);
  assert.ok(Math.min(...shares) / Math.max(...shares) > 0.93, `red, green and blue of the skin given: ${shares.map(v => v.toFixed(2))}`);
});
