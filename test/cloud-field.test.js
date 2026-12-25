import assert from 'node:assert/strict';
import test from 'node:test';
import { createCloudField } from '../rendering/sky/cloud-field.js';

// A page's fills, as `createTextureFills` hands a texture out: every call is written down with its options.
function pageFills() {
  const asked = [];
  let made = 0;
  return {
    asked,
    filledTexture: (name, options) => {
      asked.push([name, options]);
      return { name, options, made: made++ };
    },
  };
}
const FILLS = { grain: 'grain', sheet: 'sheet', volume: 'volume' };

test("a cloud field's sheet and billows are filled once, as data read plainly, and a ground's grain is made once with them", () => {
  const field = createCloudField(),
    fills = pageFills(),
    grain = field.grainTexture(fills.filledTexture, FILLS);
  assert.deepEqual(
    fills.asked,
    [
      ['grain', { aniso: 4 }],
      ['sheet', { data: true, aniso: 1 }],
      ['volume', { data: true, aniso: 1 }],
    ],
    'the grain first, then the field its alpha carries a copy of',
  );
  assert.equal(field.uniforms.uCloudField.value.name, 'sheet');
  assert.equal(field.billows.value.name, 'volume');
  assert.equal(field.grainTexture(fills.filledTexture, FILLS), grain, 'asked for again, the grain is the same texture');
  assert.equal(fills.asked.length, 3, 'and nothing more is filled');
});

test('the anisotropy asked of the grain and of the field is passed on to each', () => {
  const field = createCloudField(),
    fills = pageFills();
  field.grainTexture(fills.filledTexture, FILLS, { grainAnisotropy: 8, fieldAnisotropy: 2 });
  assert.deepEqual(
    fills.asked.map(([name]) => name),
    ['grain', 'sheet', 'volume'],
  );
  assert.equal(fills.asked[0][1].aniso, 8);
  assert.equal(fills.asked[1][1].aniso, 2);
  assert.equal(fills.asked[2][1].aniso, 2);
});

test("the field's two textures are filled once by themselves, and each field keeps its own", () => {
  const field = createCloudField(),
    other = createCloudField(),
    fills = pageFills();
  field.fillTextures(fills.filledTexture, FILLS);
  field.fillTextures(fills.filledTexture, FILLS);
  assert.deepEqual(
    fills.asked,
    [
      ['sheet', { data: true, aniso: 1 }],
      ['volume', { data: true, aniso: 1 }],
    ],
    'filled once: a second asking fills nothing',
  );
  assert.equal(other.uniforms.uCloudField.value, null, "one field's textures are not another's");
  const grain = field.grainTexture(fills.filledTexture, FILLS);
  assert.deepEqual(
    fills.asked.slice(2).map(([name]) => name),
    ['grain'],
    'a grain asked for after the field has its textures is filled alone',
  );
  assert.notEqual(other.grainTexture(fills.filledTexture, FILLS), grain, 'each field has its own grain');
});
