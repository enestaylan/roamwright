import test from 'node:test';
import assert from 'node:assert/strict';
import { COATS, MARKS, coatBySeed, coatPalette, packCoat, unpackCoat, wearCoat } from '../geometry/animals/coat-breeds.js';
import { WITHERS as CANINE, canineWork } from '../geometry/animals/canine-body.js';
import { cattleSkinsWork } from '../geometry/animals/cattle-body.js';
import { BODY, REST_SPAN, isHair, strandRoot } from '../geometry/animals/coat-shares.js';
import { horseCoats } from '../geometry/animals/animal-horse-coat.js';
import { horseParts } from '../geometry/animals/animal-horse-body.js';
import { WITHERS, horseBuild } from '../geometry/animals/horse-breeds.js';
import { atOnce } from '../runtime/frames/in-steps.js';

test('a coat packed into an instance colour comes out as it went in, at the card’s own precision', () => {
  for (const rows of Object.values(COATS))
    for (let seed = 0; seed < 200; seed++) {
      const coat = coatBySeed(rows, seed),
        back = unpackCoat(packCoat(coat).map(Math.fround));
      assert.equal(back.seed, coat.seed);
      assert.equal(back.mark, coat.mark);
      for (const part of ['white', 'points', 'pale']) assert.ok(Math.abs(back[part] - coat[part]) <= 0.5 / 15 + 1e-9, part);
      back.tint.forEach((v, i) => assert.ok(Math.abs(v - coat.tint[i]) < 1e-3));
    }
});

test('no two beasts of a herd are alike, the same seed is the same beast, and a herd shows several of its kind’s coats', () => {
  const herd = Array.from({ length: 40 }, (_, i) => packCoat(coatBySeed(COATS.cattle, i * 101.3)));
  assert.equal(new Set(herd.map(String)).size, herd.length);
  assert.deepEqual(packCoat(coatBySeed(COATS.cattle, 7)), packCoat(coatBySeed(COATS.cattle, 7)));
  const coats = herd.map(unpackCoat);
  assert.ok(
    coats.some(c => c.white > 0.4) && coats.some(c => c.white < 0.1) && coats.some(c => c.points > 0.7) && coats.some(c => c.points < 0.4),
  );
  assert.ok(Object.values(COATS).every(rows => rows.every(row => !row.mark || MARKS.includes(row.mark))));
});

test('no two coats of a palette are the same, and those next to each other are of different colours', () => {
  const white = () => ({ r: 1, g: 1, b: 1, setRGB(r, g, b) { return Object.assign(this, { r, g, b }); } }), // prettier-ignore
    coats = coatPalette([0x6a4630, 0x2e2622, 0xc8c2b6].map(horseCoats), 12, white).map(({ r, g, b }) => [r, g, b]);
  assert.equal(coats.length, 36);
  assert.equal(new Set(coats.map(String)).size, 36);
  for (let i = 1; i < coats.length; i++) {
    const [one, next] = [coats[i - 1], coats[i]].map(coat => unpackCoat(coat).tint);
    assert.ok(Math.max(...one.map((v, k) => Math.abs(v - next[k]))) > 0.02, `${i}: ${one} beside ${next}`);
  }
});

test('a beast keeps the colour chosen for it, a little lighter or darker', () => {
  const colour = { r: 0.2, g: 0.12, b: 0.07, setRGB(...of) { return of; } }, // prettier-ignore
    { tint } = unpackCoat(wearCoat(colour, { rows: COATS.cattle, body: null }, 5));
  assert.ok(tint[0] > tint[1] && tint[1] > tint[2]);
  assert.ok(Math.abs(tint[0] / 0.2 - 1) < 0.25, `${tint}`);
});

test('a herd’s skin carries shares where it is hair and its own colours where it is bare, and where each corner was at rest', () => {
  for (const [name, parts, K] of [
    ['cow', atOnce(cattleSkinsWork('cow', [1, 1], undefined, null))[0], null],
    ['horse', horseParts('shared', { cloth: 0, tack: false, build: horseBuild('horse'), detail: 1, marked: false }), WITHERS],
    ['dog', atOnce(canineWork({ breed: 'streetDog', c1: 'shared' }, 1))[1], CANINE],
  ]) {
    let body = 0,
      hooves = 0,
      muzzle = 0;
    assert.equal(parts.aRest.length, parts.aTag.length * 4, name);
    for (let i = 0; i < parts.aTag.length; i++) {
      const [r, g, b] = parts.color.slice(i * 3, i * 3 + 3),
        part = (parts.aRest[i * 4 + 3] / 32767) * REST_SPAN;
      assert.ok(part < 0.9 * REST_SPAN, 'a part no geometry without resting places could be taken for');
      if (K) assert.ok(Math.abs((parts.aRest[i * 4 + 1] / 32767) * REST_SPAN * K - parts.position[i * 3 + 1]) < 1e-3);
      if (part > 0.95) hooves++;
      if (part < -0.8) muzzle++;
      if (isHair(parts.aTag[i])) {
        if (Math.abs(g / 255 - BODY[1]) < 0.05) body++;
      } else if (parts.aTag[i] < 1.6)
        assert.ok(r < 60 || b > 0.45 * r, `${name}: a share left in bare skin: ${[r, g, b]}, tag ${parts.aTag[i]}`);
    }
    assert.ok(body > 50 && hooves > 10 && muzzle > 10, `${name}: ${[body, hooves, muzzle]}`);
  }
});

test('a long tuft is of the colour it is rooted in, and a short one ends a patch where the skin does', () => {
  const [{ position, aTag, aRest }] = atOnce(cattleSkinsWork('goat', [2, 0], undefined, null)),
    apart = (array, a, b, n) => Math.hypot(...[0, 1, 2].map(c => array[a * n + c] - array[b * n + c])),
    metres = REST_SPAN / 32767;
  let long = 0,
    short = 0;
  for (let i = 0, root = 0; i < aTag.length; i++) {
    root = strandRoot(aTag, i, root);
    const length = apart(position, i, root, 3);
    if (root === i || length < 0.01) continue;
    const moved = apart(aRest, i, root, 4) * metres;
    if (length > 0.09) {
      assert.equal(moved, 0);
      long++;
    } else if (length < 0.03) {
      assert.ok(moved > length && moved < 1.6 * length, `${moved} withers heights of ${length} m`);
      short++;
    }
  }
  assert.ok(long > 50 && short > 200, `${long} long, ${short} short`);
});
