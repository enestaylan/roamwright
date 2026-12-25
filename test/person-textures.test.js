import assert from 'node:assert/strict';
import test from 'node:test';
import { CHART, CHARTS, faceChart, GRAIN, skinGrain, skinPixels } from '../math/people/skin-textures.js';
import {
  faceChartTexture,
  paintPersonTexturesBy,
  personTexturesPainted,
  skinGrainTexture,
} from '../rendering/materials/person-textures.js';

test("the skins' images are empty until a worker has painted them, and painted here where it fails", async () => {
  const asked = [];
  let answer;
  paintPersonTexturesBy(what => {
    asked.push(what);
    return what === 'grain' ? new Promise(resolve => (answer = () => resolve(skinPixels(what)))) : Promise.reject(new Error('no worker'));
  });
  const grain = skinGrainTexture(),
    chart = faceChartTexture();
  assert.deepEqual(asked, ['grain', 'chart'], 'both are asked for at once');
  assert.equal(grain.image.data, null, 'nothing is painted on the page');
  assert.equal(grain.version, 0, 'and nothing sent to the card');
  let painted = false;
  const both = personTexturesPainted().then(() => (painted = true));
  await new Promise(resolve => setTimeout(resolve));
  assert.equal(painted, false, 'the wait is kept only when both are there');
  answer();
  await both;
  assert.deepEqual([grain.image.width, grain.image.height], [GRAIN.size, GRAIN.size]);
  assert.deepEqual([chart.image.width, chart.image.height], [CHARTS.across, CHARTS.up]);
  assert.deepEqual(grain.image.data, skinGrain().data);
  assert.ok(Buffer.from(chart.image.data).equals(Buffer.from(skinPixels('chart'))));
  const face = Buffer.from(faceChart().data),
    row = 300; // the face's lines lie at the left of the image, a hand's beside them
  assert.ok(
    Buffer.from(chart.image.data)
      .subarray(row * CHARTS.across * 4, (row * CHARTS.across + CHART.across) * 4)
      .equals(face.subarray(row * CHART.across * 4, (row + 1) * CHART.across * 4)),
  );
  assert.ok(grain.version > 0 && chart.version > 0, 'and both go to the card');
  assert.equal(skinGrainTexture(), grain, 'one of each to a page');
});
