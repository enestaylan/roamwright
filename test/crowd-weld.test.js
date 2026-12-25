import assert from 'node:assert/strict';
import test from 'node:test';
import { HEAD } from '../geometry/bodies/figure-bones.js';
import { HAIR_NEAR, HAIR_FAR } from '../geometry/people/hair-tags.js';
import { PLAIN_SKIN_TAG } from '../geometry/people/skin-pattern-tags.js';
import { crowdArrays } from '../geometry/people/crowd-weld.js';

// A figure's parts holding one vertex per row: [tag, colour].
function partOf(rows) {
  return {
    position: Float32Array.from(rows.flatMap((_, i) => [i * 0.1, 1.7, 0])),
    normal: Float32Array.from(rows.flatMap(() => [0, 0, 1])),
    color: Uint8Array.from(rows.flatMap(row => row[1])),
    aTag: Float32Array.from(rows.map(row => row[0])),
    skinIndex: Uint16Array.from(rows.flatMap(() => [HEAD, 0, 0, 0])),
    skinWeight: Uint8Array.from(rows.flatMap(() => [255, 0, 0, 0])),
  };
}

// The share of a crowd figure's skin the weld keeps as its shade (geometry/people/crowd-weld.js).
const skinShade = red => Math.min(255, Math.round(red / 0.84));
const grey = (out, i) => [out.color[i * 3], out.color[i * 3 + 1], out.color[i * 3 + 2]];

test('a crowd weld dyes hair that carries some skin with the hair tint, and leaves no marker blue in skin', () => {
  // A crowd figure is built with a grey for its skin and a blue marker for its hair, each dyed later from a palette. The body's
  // builders blend the two where they meet; the weld reads each blend for what it is.
  const out = crowdArrays(
    partOf([
      [PLAIN_SKIN_TAG, [75, 74, 170]], // the shadow of a hairline: skin that took some of the hair marker
      [PLAIN_SKIN_TAG, [83, 83, 226]], // a thin beard's stubble
      [PLAIN_SKIN_TAG, [200, 200, 200]], // skin in its own shade
      [HAIR_NEAR, [71, 71, 168]], // a lock's root, carrying some of the skin's grey
      [HAIR_NEAR, [0, 0, 231]], // hair: the marker whole
      [HAIR_FAR, [0, 0, 213]], // a fall of hair under its mass, the marker dimmed
      [HAIR_NEAR, [40, 60, 120]], // a hair colour of the look's own, no marker in it
      [0, [80, 80, 200]], // a brow
    ]),
    null,
  );
  const slots = [2, 2, 2, 3, 3, 3, 0, 3];
  for (const [i, slot] of slots.entries()) assert.equal(out.aPalette[i], slot, `vertex ${i}: palette slot`);
  // skin keeps its own share of the colour as a grey shade: no blue left to dye violet
  assert.deepEqual(grey(out, 0), [skinShade(75), skinShade(75), skinShade(75)]);
  assert.deepEqual(grey(out, 1), [skinShade(83), skinShade(83), skinShade(83)]);
  assert.deepEqual(grey(out, 2), [skinShade(200), skinShade(200), skinShade(200)]);
  // hair takes the hair's tint at the brightness of the marker it holds
  assert.deepEqual(grey(out, 3), [168, 168, 168]);
  assert.deepEqual(grey(out, 4), [231, 231, 231]);
  assert.deepEqual(grey(out, 5), [213, 213, 213]);
  assert.deepEqual(grey(out, 6), [40, 60, 120], "a hair colour of the look's own is drawn as it is");
  assert.deepEqual(grey(out, 7), [150, 150, 150], "a brow: the hair's tint, a shade darker");
  for (let i = 0; i < 3; i++) assert.ok(out.color[i * 3 + 2] <= out.color[i * 3], `skin vertex ${i} carries no blue beyond its red`);
});

test('what is carried keeps its own colour: dark blue is a brow on a body alone', () => {
  const navy = [40, 42, 80],
    { aPalette, color } = crowdArrays(partOf([[0, [80, 80, 200]]]), partOf([[0, navy]]));
  assert.deepEqual(Array.from(aPalette), [3, 0]);
  assert.deepEqual(Array.from(color.slice(3, 6)), navy);
});

test('hair says how short it is beside its slot, and nothing else does', () => {
  const HAIR = 3, // its slot (rendering/people/crowd-own-shader.js, crowdSlot)
    rows = [
      [HAIR_FAR, [0, 0, 255]],
      [PLAIN_SKIN_TAG, [100, 100, 100]],
    ],
    dyed = short => Array.from(crowdArrays(partOf(rows), null, { short }).aPalette);
  const [falls, cropped] = [dyed(0), dyed(1)];
  assert.equal(falls[0] % 8, HAIR);
  assert.equal(cropped[0] - falls[0], 255 * 2 ** 15);
  assert.equal(cropped[1], falls[1]);
});
