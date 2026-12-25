import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARM_L, ARM_R, SHOULDERS } from '../geometry/bodies/figure-bones.js';
import { lookWith } from '../geometry/people/crowd-either.js';
import { wornHead } from '../geometry/people/crowd-head.js';
import { DEFAULT_CROWD_LOOKS } from '../geometry/people/crowd-looks.js';
import { bendToOwn } from '../geometry/people/crowd-own-form.js';
import { todaysBodies, todaysCrowd, todaysHead } from '../geometry/people/crowd-today.js';
import { createFigureBuilder } from '../geometry/people/figure-body.js';
import { TODAY_LOOKS } from '../geometry/people/looks-today.js';

const PIXEL = 0.003, // metres
  ACROSS = 170,
  UP = 150,
  TOP = 1.62, // the breast, the shoulders and the neck are looked at, from this height down
  BESIDE = 2, // pixels at the edge of a neckline within which the two may differ
  [CLOTH, SKIN] = [1, 2],
  TURNS = [0, 0.8, 1.57, Math.PI];

// Draws triangles into a picture seen from `turn` round the figure, each point `kind` (nothing where 0), the nearest kept.
function draw({ depth, shows }, at, index, turn, kind) {
  const [c, s] = [Math.cos(turn), Math.sin(turn)],
    x = i => (at[i * 3] * c - at[i * 3 + 2] * s) / PIXEL + ACROSS / 2,
    y = i => (TOP - at[i * 3 + 1]) / PIXEL,
    z = i => at[i * 3] * s + at[i * 3 + 2] * c;
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, d] = index.subarray(t, t + 3),
      what = kind(a);
    if (!what) continue;
    const [ax, ay, bx, by, dx, dy] = [x(a), y(a), x(b), y(b), x(d), y(d)],
      area = (bx - ax) * (dy - ay) - (dx - ax) * (by - ay);
    if (Math.abs(area) < 1e-9) continue;
    for (let q = Math.max(0, Math.ceil(Math.min(ay, by, dy))); q <= Math.min(UP - 1, Math.max(ay, by, dy)); q++)
      for (let p = Math.max(0, Math.ceil(Math.min(ax, bx, dx))); p <= Math.min(ACROSS - 1, Math.max(ax, bx, dx)); p++) {
        const v = ((p - ax) * (dy - ay) - (dx - ax) * (q - ay)) / area,
          w = ((bx - ax) * (q - ay) - (p - ax) * (by - ay)) / area;
        if (v < 0 || w < 0 || v + w > 1) continue;
        const deep = z(a) + v * (z(b) - z(a)) + w * (z(d) - z(a));
        if (deep <= depth[q * ACROSS + p]) continue;
        depth[q * ACROSS + p] = deep;
        shows[q * ACROSS + p] = what;
      }
  }
}

// The square centimetres, over all the turns, where a near head's skin is seen and the same clothes in all their triangles hide it.
function skinThrough(buildBody, look, head, { own, lift = 0 }) {
  const bald = { ...look, hairStyle: 'bald', beard: undefined },
    known = buildBody(bald, 5, 0),
    placed = ({ position, skinIndex, skinWeight }) => {
      const at = Float32Array.from(position),
        joints = skinIndex.length / (at.length / 3);
      if (own) bendToOwn({ position: at, skinIndex, skinWeight }, own);
      // the arms lifted out to the sides from the shoulder
      for (let i = 0; lift && i < at.length / 3; i++) {
        let turned = 0,
          whole = 0;
        for (let k = i * joints; k < (i + 1) * joints; k++) {
          whole += skinWeight[k];
          if (skinIndex[k] >= ARM_L && skinIndex[k] <= ARM_R + 1) turned += skinWeight[k];
        }
        const side = Math.sign(at[i * 3]),
          [x, y] = [at[i * 3] - side * known.sx, at[i * 3 + 1] - SHOULDERS],
          angle = side * lift;
        at[i * 3] += (turned / whole) * (x * Math.cos(angle) - y * Math.sin(angle) - x);
        at[i * 3 + 1] += (turned / whole) * (x * Math.sin(angle) + y * Math.cos(angle) - y);
      }
      return at;
    },
    body = buildBody(bald, 5, 3).parts,
    [flesh, cloth, whole, face] = [head.flesh, body, known.parts, known.head.flesh],
    [fleshAt, clothAt, wholeAt, faceAt] = [flesh, cloth, whole, face].map(placed),
    picture = () => ({ depth: new Float32Array(ACROSS * UP).fill(-9), shows: new Uint8Array(ACROSS * UP) });
  let seen = 0;
  for (const turn of TURNS) {
    const [crowd, sewn] = [picture(), picture()];
    draw(crowd, clothAt, cloth.index, turn, i => (cloth.aTag[i] < 0 ? CLOTH : 0));
    draw(crowd, fleshAt, flesh.index, turn, () => SKIN);
    draw(sewn, wholeAt, whole.index, turn, () => CLOTH);
    draw(sewn, faceAt, face.index, turn, () => SKIN);
    for (let q = BESIDE; q < UP - BESIDE; q++)
      for (let p = BESIDE; p < ACROSS - BESIDE; p++) {
        if (crowd.shows[q * ACROSS + p] !== SKIN) continue;
        let within = true;
        for (let k = 0; within && k < (2 * BESIDE + 1) ** 2; k++)
          within = sewn.shows[(q + Math.floor(k / 5) - BESIDE) * ACROSS + p + (k % 5) - BESIDE] === CLOTH;
        if (within) seen++;
      }
  }
  return seen * PIXEL * PIXEL * 1e4;
}

const LEAN = { face: [0, 0, 0, 0, 0, 0], girth: -0.75, breadth: -1, hair: 0 },
  STOUT = { face: [0, 0, 0, 0, 0, 0], girth: 0.75, breadth: 1, hair: 0 },
  AS = [{}, { own: LEAN }, { own: STOUT }, { lift: 1.3 }];

test('no skin of a near head comes through what its body wears, whatever the build and with the arms lifted', () => {
  const { buildBody } = createFigureBuilder(),
    looks = new Map(DEFAULT_CROWD_LOOKS);
  // a tunic, a shirt under a waistcoat, a tunic under a cloak, and one under a jack
  for (const [name, dress] of [
    ['walker', 0],
    ['walker', 1],
    ['walker', 2],
    ['sapper', 0],
  ]) {
    const look = { ...lookWith(looks.get(name), [0, dress, 0]), skin: 0xc09070, hair: 0x2a1c14 },
      head = wornHead(buildBody, look, 5);
    for (const as of AS) {
      const seen = skinThrough(buildBody, look, head, as);
      assert.ok(seen < 0.5, `${name} ${dress} ${JSON.stringify(as)}: ${seen.toFixed(1)} cm2 of skin through the cloth`);
    }
  }
});

test('nor through the clothes of today', () => {
  const buildBody = todaysBodies(),
    looks = new Map(todaysCrowd({ looks: TODAY_LOOKS }).looks);
  for (const name of ['uncle', 'worker', 'long coat']) {
    const look = { ...looks.get(name), skin: 0xc09070, hair: 0x2a1c14 },
      seen = skinThrough(buildBody, look, todaysHead(buildBody, look, 5), {});
    assert.ok(seen < 0.5, `${name}: ${seen.toFixed(1)} cm2 of skin through the cloth`);
  }
});
