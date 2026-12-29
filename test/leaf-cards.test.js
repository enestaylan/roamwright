import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { shapeParts } from '../geometry/plants/foliage.js';
import { LEAF_CARD_TILES, TILES_ACROSS } from '../geometry/plants/leaf-tiles.js';
import { leafCardAtlas, leafCardCoverage } from '../geometry/plants/leaf-atlas.js';
import { addTipSprays, addLeafCards, LEAF_CARD_BASE, LEAF_TWIG, leafCardCode, leafCardUv } from '../geometry/plants/leaf-cards.js';
import { TRS } from '../geometry/builder/primitives.js';
import { createWind } from '../motion/weather/wind.js';
import { LEAF_CARD_SHADOW, leafCardCutout } from '../rendering/materials/leaf-card-texture.js';
import { leafCardTexture } from '../rendering/materials/plant-textures.js';
import { installShadowDepth } from '../rendering/materials/shadow-depth.js';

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
      const across = uv[0] * TILES_ACROSS - (tile % TILES_ACROSS),
        up = uv[1] * TILES_ACROSS - Math.floor(tile / TILES_ACROSS);
      assert.ok(across > 0 && across < 1, 'u within the tile');
      assert.ok(up > 0 && up < 1, 'v within the tile');
      assert.equal(across > 0.5, corner === 1 || corner === 2, 'corners 1 and 2 on the right');
      assert.equal(up > 0.5, corner >= 2, 'corners 2 and 3 at the top');
    }
});

test('a twig is no card: the impostor bake and the shader read it as bark', () => {
  assert.ok(LEAF_TWIG < 0);
  assert.equal(leafCardUv(LEAF_TWIG, [0, 0]), false);
});

test('the leaf atlas is the same every time, and every mipmap keeps its tiles covered', () => {
  const atlas = leafCardAtlas();
  assert.equal(atlas, leafCardAtlas(), 'made once and kept');
  assert.equal(atlas.levels.length, Math.log2(atlas.size) + 1, 'a full chain to one texel');
  // the share of a tile's texels that are drawn at a level
  const shareOf = (level, tile) => {
    const side = level.width / TILES_ACROSS,
      x0 = (tile % TILES_ACROSS) * side,
      y0 = Math.floor(tile / TILES_ACROSS) * side;
    let over = 0;
    for (let y = y0; y < y0 + side; y++) for (let x = x0; x < x0 + side; x++) if (level.data[(y * level.width + x) * 2 + 1] >= 128) over++;
    return over / (side * side);
  };
  for (const [name, tile] of Object.entries(LEAF_CARD_TILES)) {
    const full = shareOf(atlas.levels[0], tile);
    // a winter spray is all sky, an oak's bough the closest of all
    assert.ok(full > (name === 'twigs' ? 0.05 : 0.2) && full < 0.56, `${name}: leaves, and sky between them (${full.toFixed(2)})`);
    for (let k = 1; k < 5; k++) assert.ok(Math.abs(shareOf(atlas.levels[k], tile) - full) < 0.05, `${name}: level ${k} keeps the coverage`);
  }
  // a tile's middle is twig or leaf, its corner sky
  assert.ok(leafCardCoverage(0.127, 0.125) > 0.5);
  assert.ok(leafCardCoverage(0.005, 0.005) < 0.5);
});

test('a clump of cards: both faces with the same bent normals, tinted in the clump, more cards for a bigger clump', () => {
  const small = shapeParts(),
    big = shapeParts();
  const smallCards = addLeafCards(small, TRS(0, 3, 0, 1.2, 1, 1.2), green, { seed: 3 });
  const bigCards = addLeafCards(big, TRS(0, 3, 0, 3, 2.5, 3), green, { seed: 3 });
  assert.ok(bigCards > smallCards * 3, `${bigCards} cards for a big clump, ${smallCards} for a small`);
  assert.equal(small.p.length, smallCards * 12 * 3, 'four triangles a card');
  assert.equal(small.l.length, smallCards * 12);
  for (let card = 0; card < smallCards; card++) {
    const at = card * 36;
    // the back faces share the front faces' normals corner for corner, so a front-face material lights both sides alike
    const byCorner = new Map();
    for (let k = 0; k < 12; k++) {
      const corner = (small.l[card * 12 + k] - LEAF_CARD_BASE) % 4,
        normal = small.n.slice(at + k * 3, at + k * 3 + 3);
      if (byCorner.has(corner)) assert.deepEqual(normal, byCorner.get(corner));
      else byCorner.set(corner, normal);
    }
    assert.equal(byCorner.size, 4);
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
  assert.equal(material.userData.shadowCut, LEAF_CARD_SHADOW);
});

test('leaf cards cast cut-out shadows: the shadow hooks give their meshes a depth material that discards as the leaves do', () => {
  const renderer = {},
    hooks = installShadowDepth(renderer),
    geometry = new THREE.BoxGeometry(),
    mesh = new THREE.InstancedMesh(geometry, leafCardCutout(new THREE.MeshStandardMaterial()), 1);
  try {
    mesh.onBeforeShadow(renderer, null, null, new THREE.OrthographicCamera(), geometry, new THREE.MeshDepthMaterial());
    const depth = mesh.customDepthMaterial,
      shader = { uniforms: {}, vertexShader: THREE.ShaderLib.depth.vertexShader, fragmentShader: THREE.ShaderLib.depth.fragmentShader };
    mesh.onAfterShadow(renderer, null, null, null, geometry, null);
    depth.onBeforeCompile(shader);
    assert.ok(shader.vertexShader.includes('vCard = leafCardOf(aLeaf)'));
    assert.match(shader.fragmentShader, /texture2D\(uLeafCards, vCard\.xy\)\.g < 0\.5\) discard/);
    assert.equal(shader.uniforms.uLeafCards.value, leafCardTexture());
    assert.equal(depth.customProgramCacheKey(), LEAF_CARD_SHADOW);
  } finally {
    hooks.dispose(mesh);
  }
});

test('the cards of a clump come in sprays, with sky between them: nearer their neighbours than cards each on its own', () => {
  const nearest = sprays => {
    const parts = shapeParts();
    addLeafCards(parts, new THREE.Matrix4().makeScale(4, 3, 4), (x, y, z, out) => out.fill(0.3), { seed: 5, card: 0.5, sprays });
    const centres = [];
    for (let i = 0; i < parts.p.length; i += 36) {
      const c = [0, 0, 0];
      for (let k = 0; k < 12; k++) for (let j = 0; j < 3; j++) c[j] += parts.p[i + k * 3 + j] / 12;
      centres.push(c);
    }
    let sum = 0;
    for (const a of centres) sum += Math.min(...centres.filter(b => b !== a).map(b => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])));
    return sum / centres.length;
  };
  assert.ok(nearest(5) < nearest(1) * 0.8);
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

test('a bough card holds many of its spray, at leaves a quarter the size', () => {
  // the runs of leaf along a tile's rows are its leaves' widths: far shorter on a bough than on its spray
  const { levels, size } = leafCardAtlas(),
    side = size / TILES_ACROSS,
    runs = tile => {
      let covered = 0,
        starts = 0;
      for (let y = 0; y < side; y++)
        for (let x = 1; x < side; x++) {
          const i = ((Math.floor(tile / TILES_ACROSS) * side + y) * size + (tile % TILES_ACROSS) * side + x) * 2 + 1,
            on = levels[0].data[i] >= 128;
          covered += on;
          starts += on && levels[0].data[i - 2] < 128;
        }
      return covered / starts;
    };
  for (const name of ['broad', 'round']) {
    const [bough, spray] = [runs(LEAF_CARD_TILES[`${name}Bough`]), runs(LEAF_CARD_TILES[name])];
    assert.ok(
      bough < spray * 0.75,
      `${name}: ${bough.toFixed(1)} texels of leaf at a stretch on its bough, ${spray.toFixed(1)} on its spray`,
    );
  }
});

test('sprays stand at the ends of boughs, the boughs’ own before their forks’, and no more of them than are asked for', () => {
  const tip = (x, y) => ({ at: new THREE.Matrix4().makeTranslation(x, y, 0) }),
    limbs = [{ tips: [tip(10, 5), tip(12, 9)] }, { tips: [tip(-10, 5)] }],
    laid = most => {
      const parts = { p: [], n: [], c: [], l: [] };
      addTipSprays(parts, limbs, (x, y, z, out) => ((out[0] = out[1] = out[2] = 0.1), out), { wide: 1, most, card: 0.4 });
      return parts.p.filter((_, i) => i % 3 === 0);
    };
  const own = laid(2);
  assert.ok(own.length > 0 && own.every(x => Math.abs(Math.abs(x) - 10) < 1.5));
  assert.ok(own.some(x => x > 0) && own.some(x => x < 0));
  assert.ok(laid(3).some(x => x > 11.6));
});

test('the wood of a plant takes the bark told, and its leaves are read sharper where that is asked', () => {
  const sourceOf = more => {
    const material = leafCardCutout(new THREE.MeshStandardMaterial({ vertexColors: true }), undefined, more),
      { vertexShader, fragmentShader } = THREE.ShaderLib.standard,
      shader = { uniforms: {}, vertexShader, fragmentShader };
    material.onBeforeCompile(shader);
    return { ...shader, key: material.customProgramCacheKey() };
  };
  const [plain, barked] = [sourceOf(), sourceOf({ bark: true, bias: -0.5 })];
  assert.ok(!plain.vertexShader.includes('aBark') && barked.vertexShader.includes('aBark'));
  assert.ok('uBark' in barked.uniforms && !('uBark' in plain.uniforms));
  assert.notEqual(plain.key, barked.key, 'each is a program of its own');
});
