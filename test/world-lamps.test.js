/** The lamps of a small world: where they stand, when they are lit, and that what stands about them takes their light. */
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { lampTexels } from '../math/light/lamp-texels.js';
import { standUnderLamps } from '../rendering/light/lamp-light.js';
import { createTreeImpostorMaterial } from '../rendering/batches/tree-impostor.js';
import { standWorldLamps } from '../rendering/world/world-lamps.js';
import { createWorld } from '../rendering/world/world.js';
import { fakePage } from '../tools/fake-page.mjs';
import { contextOf, skyOf, withoutCard } from './world-around.js';

const street = { line: [[-50, 0], [50, 0]], width: 6 }, // prettier-ignore
  stand = options => {
    const { worldGroup: parent, renderer, camera } = contextOf();
    return { parent, ...standWorldLamps({ parent, renderer, camera, groundAt: x => x / 10, ...options }) };
  };

test('lamps stand on the two sides of a road in turn, off the other roads and the houses', () => {
  const { lamps } = stand({ roads: [street] });
  assert.equal(lamps.length, 5);
  assert.deepEqual(lamps.map(({ z }) => Math.sign(z)), [-1, 1, -1, 1, -1]); // prettier-ignore
  for (const { x, y, z } of lamps) {
    assert.ok(Math.abs(z) > 3 && Math.abs(z) < 4.5, 'beside the road');
    assert.ok(Math.abs(y - x / 10 - 3.5) < 1e-9, 'on the ground there');
  }
  const [first, second] = lamps;
  assert.equal(stand({ roads: [street], homes: [{ x: first.x, z: first.z, w: 8, d: 8 }] }).lamps.length, 4);
  const across = { line: [[second.x, -30], [second.x, 30]] }; // prettier-ignore
  for (const { x, z } of stand({ roads: [street, across] }).lamps)
    assert.ok(Math.abs(z) > 3 && (Math.abs(x - second.x) > 2.5 || Math.abs(z) > 30));
});

test('lamps stand where a list says, and a slip in it is told in one line', () => {
  assert.deepEqual(stand({ list: [{ x: 10, z: 4 }] }).lamps, [{ x: 10, y: 4.5, z: 4 }]);
  assert.throws(() => stand({ list: [{ x: 10, y: 4 }] }), /lamps\[0\]: there is no field "y" \(did you mean "x"\?\), only: x, z/);
  assert.throws(() => stand({}), /lamps stand along roads, and there are none/);
});

test('the light of lanterns that hang elsewhere comes alone, as high as each is, and stops nobody', () => {
  const { lamps, outlines, parent } = stand({ list: [{ x: 10, z: 4, up: 2, yaw: 1, out: 0.4 }, { x: -20, z: 1 }], posts: false }); // prettier-ignore
  assert.deepEqual(lamps, [{ x: 10, y: 3, z: 4 }, { x: -20, y: 1.5, z: 1 }]); // prettier-ignore
  assert.deepEqual(outlines, []);
  assert.deepEqual(parent.children.map(child => child.type), ['Points']); // prettier-ignore
});

test('a map with heights tells for each point how high the light over it hangs', () => {
  const { data, width, rect, rise } = lampTexels([0, 0, 40, 0], { texel: 1, reach: 8, heights: [3, 13] }),
    at = (x, z) => ((Math.floor(z - rect[1]) * width + Math.floor(x - rect[0])) * 4) | 0;
  assert.deepEqual(rise, [3, 10]);
  assert.deepEqual([data[at(1, 1) + 1], data[at(41, 1) + 1]], [0, 255]);
  assert.ok(data[at(1, 1)] > 120 && data[at(20, 1)] === 0);
});

test('every lit surface takes the light, each keeping what it does to its shader itself', () => {
  const { parent, shineOn } = stand({ roads: [street] }),
    plain = new THREE.MeshStandardMaterial(),
    [own, other] = ['A', 'B'].map(letter =>
      Object.assign(new THREE.MeshStandardMaterial(), {
        onBeforeCompile: new Function('shader', `shader.fragmentShader += '// ${letter}'`),
      }),
    ),
    basic = new THREE.MeshBasicMaterial(),
    before = basic.customProgramCacheKey();
  for (const material of [plain, own, other, basic]) parent.add(new THREE.Mesh(new THREE.BoxGeometry(), material));
  shineOn(parent);
  shineOn(parent);
  const compiled = material => {
    const shader = {
      uniforms: {},
      vertexShader: THREE.ShaderLib.standard.vertexShader,
      fragmentShader: THREE.ShaderLib.standard.fragmentShader,
    };
    material.onBeforeCompile(shader, null);
    return shader;
  };
  for (const material of [plain, own, other])
    assert.equal(compiled(material).fragmentShader.split('uniform sampler2D uLampMap').length, 2, 'once');
  assert.match(compiled(own).fragmentShader, /\/\/ A$/);
  assert.equal(new Set([plain, own, other].map(material => material.customProgramCacheKey())).size, 3, 'a program for each');
  assert.equal(basic.customProgramCacheKey(), before);
});

test('no whole number is reckoned with in what the lamps write into a shader: a graphics card refuses it', () => {
  const none = { value: null };
  for (const [kind, more] of [
    ['on a flat map', {}],
    ['with heights', { uLampRise: none }],
    ['among shops', { uGlowColours: none, uSpill: none }],
  ]) {
    const shader = {
      uniforms: {},
      vertexShader: '',
      fragmentShader: '#include <common>\nvoid main() {\n#include <lights_fragment_end>\n}',
    };
    standUnderLamps(shader, { uNight: none, uLampMap: none, uLampRect: none, uLampColour: none, ...more });
    const written = shader.fragmentShader.replace(/\/\/.*|^\s*#.*$/gm, '');
    assert.match(written, /directDiffuse \+=/, kind);
    assert.deepEqual(written.match(/(?<![\w.\[])\d+(?![\w.\]])\s*[*/+-][^;]*|[*/+-]\s*\d+(?![\w.])[^;]*/g), null, kind);
  }
});
test('what puts its points in the world itself says where, so that the lamps know it: a tree far off is not black by day', () => {
  const { shineOn, parent } = stand({ list: [{ x: 0, z: 0 }] }),
    material = createTreeImpostorMaterial({ headings: 8, tileSize: 64, species: [{}], texture: null, speciesTexture: {} });
  parent.add(new THREE.Mesh(new THREE.PlaneGeometry(), material));
  shineOn(parent);
  const shader = { uniforms: {}, ...THREE.ShaderLib.standard };
  material.onBeforeCompile(shader, null);
  const said = shader.vertexShader.indexOf('#define STANDS_IN_WORLD impWorldPos'),
    read = shader.vertexShader.indexOf('vStands = STANDS_IN_WORLD;');
  assert.ok(said > shader.vertexShader.indexOf('vec3 impWorldPos ='), 'said where it is known');
  assert.ok(read > said, 'and read after that');
});

test('a world has lamps where it asks for them, dark by day and lit by night, and nobody walks through a post', async () => {
  const sky = skyOf(),
    frames = [],
    host = Object.assign(fakePage(), { requestAnimationFrame: work => frames.push(work) }),
    run = count => {
      for (let i = 0; i < count; i++) frames.splice(0).forEach(work => work(100 + 16 * i));
    },
    make = lamps =>
      createWorld(withoutCard({ host, title: false, roads: [street], people: false, trees: false, sky: () => sky, ...lamps }));
  const world = await make({ lamps: [{ x: 6, z: 5 }] }),
    { uIntensity } = world.worldGroup.children.find(child => child.isPoints).material.uniforms,
    { x, y, z } = world.lamps.lamps[0];
  run(2);
  assert.equal(uIntensity.value, 0);
  sky.env.day = 0;
  run(2);
  assert.equal(uIntensity.value, 1);
  assert.deepEqual([x, z], [6, 5]);
  assert.ok(world.spaces.overhead.ground(6, 5, Infinity) >= y - 0.01, 'the post is there');
  world.dispose();
  const without = await make({});
  assert.equal(without.lamps, null);
  without.dispose();
  await assert.rejects(make({ lamps: [{ x: 6 }] }), /createWorld: lamps\[0\] has no number z/);
});
