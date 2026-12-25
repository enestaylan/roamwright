import assert from 'node:assert/strict';
import test from 'node:test';
import { canineBodies } from '../geometry/animals/canine-body.js';
import { cattleSkinsWork } from '../geometry/animals/cattle-body.js';
import { cattleBuild } from '../geometry/animals/cattle-breeds.js';
import { cattleLandmarks } from '../geometry/animals/cattle-landmarks.js';
import { hoofedHair } from '../geometry/animals/coat-lengths.js';
import { PATCH, isHair } from '../geometry/animals/coat-shares.js';
import { COAT_FAR, LONG_COAT_FAR, TUFT_TAG, WOOL_FAR, isCoat, offRoot, tuftTag } from '../geometry/animals/coat-tags.js';
import { atOnce } from '../runtime/frames/in-steps.js';

const NEAR = [2, 2],
  SPOTTED = 3, // the seed of a cow with white on her
  lone = {
    cow: atOnce(cattleSkinsWork('cow', NEAR, {}, { seed: SPOTTED }))[0],
    ox: atOnce(cattleSkinsWork('ox', NEAR, {}, { seed: 1 }))[0],
    streetDog: canineBodies({ breed: 'streetDog', c1: 0xb0744f, h: 0.55 })[1],
    wolf: canineBodies({ breed: 'wolf', h: 0.8 })[1],
  };

/** The corners of a skin that lie on one another, by place: tufts, eyes and teeth left out, which are sheets and shapes of their own. */
function* meetings({ position, aTag }) {
  const at = new Map();
  for (let i = 0; i < aTag.length; i++) {
    if (!isHair(aTag[i]) || aTag[i] >= TUFT_TAG) continue;
    const key = [0, 1, 2].map(c => Math.round(position[i * 3 + c] * 1e6)).join();
    const first = at.get(key);
    if (first === undefined) at.set(key, i);
    else yield [first, i];
  }
}

test('a tuft’s tag says which of its corners are off the root', () => {
  for (const angle of [0, 0.7, 1.9, Math.PI])
    for (const length of [0.002, 0.02, 0.11])
      for (let kind = 0; kind < 8; kind++)
        for (const side of [0, 1])
          for (const along of [0, 0.5, 1]) {
            const [tag] = new Float32Array([tuftTag({ angle, length, kind, wool: kind % 2 > 0 }, side, along)]);
            assert.equal(offRoot(tag), along > 0, `${angle} ${length} ${kind} ${side} ${along}`);
          }
});

test('a patch ends within the triangles, where the hair decides, and not along the sides of the net', () => {
  for (const name of ['cow', 'streetDog']) {
    const { aRest, aTag, color } = lone[name],
      within = i => (aRest[i * 4 + 3] / 32767 - PATCH.middle) / PATCH.half;
    let crossed = 0,
      step = 0;
    for (let i = 0; i < aTag.length; i += 3) {
      if (![0, 1, 2].every(k => isHair(aTag[i + k]) && aTag[i + k] < TUFT_TAG)) continue;
      const [a, b, c] = [within(i), within(i + 1), within(i + 2)];
      if (Math.min(a, b, c) < 0 && Math.max(a, b, c) > 0) crossed++;
      // a side whose ends are both on one side of the edge is the edge itself only where the next triangle jumps: corners that meet agree
      if (Math.min(a, b, c) <= -0.99 && Math.max(a, b, c) >= 0.99) step++;
    }
    assert.ok(crossed > 100, `${name}: ${crossed} triangles hold the edge of a patch`);
    assert.ok(step < 0.2 * crossed, `${name}: in ${step} of ${crossed} the edge is one triangle’s whole breadth`);
    for (const [a, b] of meetings(lone[name])) {
      assert.ok(Math.abs(within(a) - within(b)) < 1e-3, `${name}: triangles that meet agree how far within a patch they are`);
      for (let k = 0; k < 3; k++) assert.ok(Math.abs(color[a * 3 + k] - color[b * 3 + k]) <= 1, `${name}: and on the colour beside it`);
    }
  }
});

test('the skin has no gap at the shoulder, the neck or anywhere, however the beast stands: corners that meet hang on the same bones', () => {
  for (const [name, parts] of Object.entries(lone)) {
    let met = 0;
    for (const [a, b] of meetings(parts)) {
      met++;
      for (let k = 0; k < 4; k++) {
        assert.equal(parts.skinWeight[a * 4 + k], parts.skinWeight[b * 4 + k], name);
        if (parts.skinWeight[a * 4 + k]) assert.equal(parts.skinIndex[a * 4 + k], parts.skinIndex[b * 4 + k], name);
      }
    }
    assert.ok(met > 20000, `${name}: ${met}`);
  }
});

test('under tufts the skin is a coat of hair at every detail: else each tuft throws its whole sheet’s shadow on it as a dark square', () => {
  for (const build of ['sheep', 'goat', 'camel', 'bison'])
    for (const detail of [1, 2]) {
      const [{ aTag }] = atOnce(cattleSkinsWork(build, [detail, detail])),
        bare = aTag.filter(tag => [COAT_FAR, LONG_COAT_FAR, WOOL_FAR].some(far => Math.abs(tag - far) < 1e-4));
      assert.ok(
        aTag.some(tag => tag >= TUFT_TAG && isCoat(tag)),
        `${build} at detail ${detail} has tufts`,
      );
      assert.equal(bare.length, 0, `${build} at detail ${detail}: corners drawn with no hair under its tufts`);
    }
});

test('a dog or a wolf wears its hair in the middle skin too, whose patches would else end along the sides of the net', () => {
  for (const breed of ['streetDog', 'hound', 'wolf']) {
    const { aTag } = canineBodies({ breed }, 1)[1],
      coats = aTag.filter(isCoat).length,
      bare = aTag.filter(tag => Math.abs(tag - COAT_FAR) < 1e-4 || Math.abs(tag - LONG_COAT_FAR) < 1e-4).length;
    assert.ok(coats > 0.7 * aTag.length, `${breed}: ${coats} of ${aTag.length} corners are coat`);
    assert.ok(bare < 0.02 * aTag.length, `${breed}: ${bare} corners of its hide drawn with no hair`);
  }
});

test('hair grows longer by soft passages: nowhere twice as long two centimetres on', () => {
  const p = cattleBuild('camel', {}),
    lengthAt = hoofedHair(p, cattleLandmarks(p)),
    bare = { face: 0, along: 0, up: 0 };
  for (let y = 0.5; y < 1.2; y += 0.02)
    for (let z = -0.5; z < 0.6; z += 0.02) {
      const here = lengthAt([0.1, y, z], 0, bare, 0);
      assert.ok(here > 0.004 && here < 0.12);
      for (const next of [lengthAt([0.1, y + 0.01, z], 0, bare, 0), lengthAt([0.1, y, z + 0.01], 0, bare, 0)])
        assert.ok(Math.max(next / here, here / next) < 2, `${y.toFixed(2)} ${z.toFixed(2)}: ${here} beside ${next}`);
    }
});
