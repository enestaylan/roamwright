import assert from 'node:assert/strict';
import test from 'node:test';
import { createBedProfile } from '../geometry/land/strata-beds.js';
import { bedColumnTexture } from '../rendering/land/strata-far-beds.js';

const options = { seed: 7, bedRange: [-20, 180], bandThickness: [16, 40] };

test('beds and bands fill their range from bottom to top with no gap', () => {
  const { bedAt, bandAt, bedProfile, bandProfile } = createBedProfile(options);
  for (const profile of [bedProfile, bandProfile]) {
    assert.ok(profile.top.at(-1) >= 180);
    profile.top.forEach((top, i) => assert.ok(Math.abs(top - profile.thick[i] - (i ? profile.top[i - 1] : -20)) < 1e-9));
  }
  for (const height of [-19, 0, 33.3, 90, 179]) {
    const bed = bedAt(height),
      band = bandAt(height);
    assert.ok(height <= bedProfile.top[bed] + 0.1 && height >= bedProfile.top[bed] - bedProfile.thick[bed] - 0.1);
    assert.ok(height <= bandProfile.top[band] + 0.1 && height >= bandProfile.top[band] - bandProfile.thick[band] - 0.1);
  }
  assert.ok(bandProfile.thick.every(thick => thick >= 16 && thick <= 40));
});

test('the column shows a shader the same beds, walls below ledges', () => {
  const { bedAt, bedProfile, column } = createBedProfile(options),
    { data, width, range } = column(1024);
  assert.deepEqual(range, [-20, 180]);
  assert.equal(data.length, width * 4);
  for (const i of [40, 300, 777]) assert.equal(data[i * 4 + 1], Math.round(255 * bedProfile.hard[bedAt(-20 + ((i + 0.5) / width) * 200)]));
  const leans = Array.from({ length: width }, (_, i) => data[i * 4 + 2]);
  assert.ok(Math.min(...leans) < 100 && Math.max(...leans) > 200, 'both walls and ledges');
  assert.deepEqual(createBedProfile(options).column(1024).data, data, 'the same seed lays the same beds');
});

test('the column becomes one row of texels with mipmaps', () => {
  const texture = bedColumnTexture(createBedProfile(options).column(256));
  assert.equal(texture.image.width, 256);
  assert.equal(texture.image.height, 1);
  assert.equal(texture.generateMipmaps, true);
  texture.dispose();
});
