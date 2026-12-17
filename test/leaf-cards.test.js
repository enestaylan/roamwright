import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { shapeParts } from '../geometry/foliage.js';
import { LEAF_CARD_TILES, leafCardAtlas, leafCardCoverage } from '../geometry/leaf-atlas.js';
import { addLeafCards, LEAF_CARD_BASE, leafCardCode, leafCardUv } from '../geometry/leaf-cards.js';
import { TRS } from '../geometry/primitives.js';
import { createWind } from '../motion/wind.js';
import { leafCardCutout, leafCardTexture } from '../rendering/leaf-card-texture.js';

const green = (x, y, z, out) => {
  out[0] = 0.1;
  out[1] = 0.3 + 0.1 * y;
  out[2] = 0.08;
};

test('a card corner packs its tile and corner into aLeaf, decoded inside its own tile', () => {
  const uv = [0, 0];
  assert.equal(leafCardUv(0, uv), false, 'bark is no card');
  assert.equal(leafCardUv(1, uv), false, 'solid foliage is no card');
  for (const tile of Object.values(LEAF_CARD_TILES))
    for (let corner = 0; corner < 4; corner++) {
      const code = leafCardCode(tile, corner);
      assert.ok(code >= LEAF_CARD_BASE);
      assert.ok(leafCardUv(code, uv));
      const tileU = tile % 2,
        tileV = Math.floor(tile / 2);
      assert.ok(uv[0] > tileU / 2 && uv[0] < (tileU + 1) / 2, 'u within the tile');
      assert.ok(uv[1] > tileV / 2 && uv[1] < (tileV + 1) / 2, 'v within the tile');
      assert.equal(uv[0] > tileU / 2 + 0.25, corner === 1 || corner === 2, 'corners 1 and 2 on the right');
      assert.equal(uv[1] > tileV / 2 + 0.25, corner >= 2, 'corners 2 and 3 at the top');
    }
});

test('the leaf atlas is the same every time, and every mipmap keeps its tiles covered', () => {
  const atlas = leafCardAtlas();
  assert.equal(atlas, leafCardAtlas(), 'made once and kept');
  assert.equal(atlas.levels.length, Math.log2(atlas.size) + 1, 'a full chain to one texel');
  const shareOf = level => {
    let over = 0;
    for (let i = 1; i < level.data.length; i += 2) if (level.data[i] >= 128) over++;
    return over / (level.width * level.height);
  };
  const full = shareOf(atlas.levels[0]);
  assert.ok(full > 0.2 && full < 0.7, `leaves and gaps both (${full.toFixed(2)})`);
  for (let k = 1; k < atlas.levels.length - 3; k++)
    assert.ok(Math.abs(shareOf(atlas.levels[k]) - full) < 0.05, `level ${k} keeps the coverage`);
  // a broad tile's middle is leaf, its corner sky
  assert.ok(leafCardCoverage(0.25, 0.25) > 0.5);
  assert.ok(leafCardCoverage(0.005, 0.005) < 0.5);
});

test('a clump of cards: both faces with one bent normal, tinted in the clump, more cards for a bigger clump', () => {
  const small = shapeParts(),
    big = shapeParts();
  const smallCards = addLeafCards(small, TRS(0, 3, 0, 1.2, 1, 1.2), green, { seed: 3 });
  const bigCards = addLeafCards(big, TRS(0, 3, 0, 3, 2.5, 3), green, { seed: 3 });
  assert.ok(bigCards > smallCards * 3, `${bigCards} cards for a big clump, ${smallCards} for a small`);
  assert.equal(small.p.length, smallCards * 12 * 3, 'four triangles a card');
  assert.equal(small.l.length, smallCards * 12);
  for (let card = 0; card < smallCards; card++) {
    const at = card * 36;
    // the back faces share the front faces' normal, so a front-face material lights both sides alike
    for (let k = 3; k < 36; k += 3) assert.deepEqual(small.n.slice(at + k, at + k + 3), small.n.slice(at, at + 3));
    const a = new THREE.Vector3().fromArray(small.p, at),
      b = new THREE.Vector3().fromArray(small.p, at + 3),
      c = new THREE.Vector3().fromArray(small.p, at + 6),
      face = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)).normalize(),
      back = new THREE.Vector3().fromArray(small.p, at + 18),
      backB = new THREE.Vector3().fromArray(small.p, at + 21),
      backC = new THREE.Vector3().fromArray(small.p, at + 24),
      backFace = new THREE.Vector3().subVectors(backB, back).cross(new THREE.Vector3().subVectors(backC, back)).normalize();
    assert.ok(face.dot(backFace) < -0.99, 'the second pair of triangles faces the other way');
    const card0 = small.l[card * 12];
    assert.ok(card0 >= LEAF_CARD_BASE);
  }
  // the card is the asked size in the plant, however the clump is squashed
  const flat = shapeParts();
  addLeafCards(flat, TRS(0, 0, 0, 4, 0.5, 4), green, { seed: 1, card: 0.6 });
  const side = Math.hypot(flat.p[3] - flat.p[0], flat.p[4] - flat.p[1], flat.p[5] - flat.p[2]);
  assert.ok(side > 0.6 * 0.75 && side < 0.6 * 1.3, `a card ${side.toFixed(2)} m across`);
  // the same seed lays the same cards
  const again = shapeParts();
  addLeafCards(again, TRS(0, 3, 0, 1.2, 1, 1.2), green, { seed: 3 });
  assert.deepEqual(again, small);
});

test('cards lean their normals out of the crown given', () => {
  const parts = shapeParts(),
    crown = [0, 5, 0];
  addLeafCards(parts, TRS(2.5, 5, 0, 2, 2, 2), green, { seed: 7, crown, bend: 1 });
  let outward = 0;
  for (let i = 0; i < parts.n.length; i += 3) outward += parts.n[i]; // the clump stands to +x of the crown's middle
  assert.ok(outward / (parts.n.length / 3) > 0.4, 'normals lean away from the crown');
});

test('the leaf texture is one shared mipmapped texture, and the cutout patches a plain material', () => {
  const texture = leafCardTexture();
  assert.equal(texture, leafCardTexture());
  assert.equal(texture.generateMipmaps, false);
  assert.equal(texture.mipmaps.length, leafCardAtlas().levels.length);
  const material = leafCardCutout(new THREE.MeshStandardMaterial({ vertexColors: true }));
  const shader = {
    uniforms: {},
    vertexShader: THREE.ShaderLib.standard.vertexShader,
    fragmentShader: THREE.ShaderLib.standard.fragmentShader,
  };
  material.onBeforeCompile(shader);
  assert.ok(shader.vertexShader.includes('leafCardOf(aLeaf)'));
  assert.ok(shader.fragmentShader.includes('uLeafCards'));
  assert.equal(shader.uniforms.uLeafCards.value, texture);
  assert.match(material.customProgramCacheKey(), /leafCards/);
});

test('a calm holds the shaders still: no wind and no drift, while the air keeps its own state', () => {
  const wind = createWind();
  wind.update(10, 0);
  const drift = wind.uniforms.uWindDrift.value.clone();
  wind.update(10.2, 0, true);
  assert.equal(wind.uniforms.uWind.value.length(), 0, 'nothing sways');
  assert.ok(wind.uniforms.uWindDrift.value.equals(drift), 'nothing drifts');
  assert.ok(wind.wind.speed > 0, 'the air still blows for sound and weather');
  wind.update(10.4, 0);
  assert.ok(wind.uniforms.uWind.value.length() > 0, 'and the leaves move again after');
});
