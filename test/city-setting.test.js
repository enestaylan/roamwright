import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { buildEmbankment } from '../geometry/towns/city-embankment.js';
import { planQuarter } from '../geometry/towns/city-quarter.js';
import { quarterBounds, skylineHouses } from '../geometry/towns/city-skyline.js';
import { CityFaces, OPEN_SKY, SURFACE, SURFACES } from '../geometry/builder/city-surface.js';
import { FERRY } from '../geometry/vehicles/ferry.js';
import { createCityFerry } from '../rendering/towns/city-ferry.js';
import { glowTexels } from '../math/light/lamp-texels.js';
import { cityUniforms } from '../rendering/towns/city-material.js';
import { cityMesh } from '../rendering/towns/city-mesh.js';
import { medianFittings } from '../geometry/towns/quarter-things.js';
import { buildFitting } from '../geometry/towns/street-fittings.js';
import { lampsOf, lightStreets } from '../rendering/towns/street-light-map.js';
import { RENDER_LAYERS } from '../rendering/gpu/context.js';
import { createStreetTrees } from '../rendering/towns/street-trees.js';

test('each city surface fits in the bits left by the worn sides', () => {
  const kinds = Object.values(SURFACE);
  assert.ok(kinds.every(n => Number.isInteger(n) && n >= 0 && n < SURFACES));
  assert.equal(new Set(kinds).size, kinds.length);
});

const quarter = planQuarter({ seed: 7 }),
  bounds = quarterBounds(quarter.plan),
  uniforms = cityUniforms();

function extent(position, axis) {
  let low = Infinity,
    high = -Infinity;
  for (let i = axis; i < position.length; i += 3) {
    low = Math.min(low, position[i]);
    high = Math.max(high, position[i]);
  }
  return [low, high];
}

test('a river wall goes from under the water to over the street, and stands on the land side of its edge', () => {
  const faces = new CityFaces();
  buildEmbankment(faces, [-30, 9], [30, 9], { level: -4.2 });
  const { position } = faces.parts(),
    [low, high] = extent(position, 1);
  assert.ok(low < -4.2 && high > 1 && high < 1.6, `${low} to ${high}`);
  const [x0, x1] = extent(position, 0);
  assert.ok(x0 >= -30.2 && x1 <= 30.2);
  const bare = new CityFaces();
  buildEmbankment(bare, [-30, 9], [30, 9], { level: -4.2, railed: false });
  assert.ok(bare.faces < faces.faces / 10);
});

test("a quarter ends at its quay's edge, and needs a quay", () => {
  assert.ok(bounds.x0 < bounds.x1 && bounds.back < bounds.edge);
  for (const { footprint } of quarter.houses) for (const [, z] of footprint) assert.ok(z < bounds.edge, 'a house stands in the river');
  assert.throws(() => quarterBounds({ legs: [], nodes: [] }), RangeError);
});

test('the skyline is the same from the same seed and stands neither in the quarter nor in the river', () => {
  const houses = skylineHouses({ seed: 7, bounds, wide: 150 });
  assert.deepEqual(houses, skylineHouses({ seed: 7, bounds, wide: 150 }));
  assert.notDeepEqual(houses, skylineHouses({ seed: 8, bounds, wide: 150 }));
  for (const { footprint } of houses)
    for (const [x, z] of footprint) {
      assert.ok(z < bounds.edge || z > bounds.edge + 150, `${x}, ${z} is in the river`);
      assert.ok(z > bounds.edge || x < bounds.x0 || x > bounds.x1 || z < bounds.back, `${x}, ${z} is in the quarter`);
    }
});

test('a mesh of faces draws each face as its two triangles', () => {
  const faces = new CityFaces();
  faces.use(SURFACE.brick, [0.5, 0.3, 0.2]).panel(0, 0, 4, 3);
  const { geometry } = cityMesh(faces, new THREE.MeshBasicMaterial());
  assert.deepEqual([...geometry.index.array], [0, 1, 2, 1, 3, 2]);
  assert.equal(geometry.attributes.position.count, 4);
  assert.ok(geometry.boundingSphere.radius >= 2.5);
});

test('the map of the lamps is bright at a lamp and dark beyond its reach', () => {
  const lamp = { kind: 'lamp', x: 0, y: 0, z: 0, ax: 1, az: 0 },
    own = { uLampMap: { value: null }, uLampRect: { value: new THREE.Vector4() } };
  lightStreets(own, { items: [lamp, { ...lamp, x: 80 }, { ...lamp, kind: 'bin', x: 40 }], reach: 20 });
  const { data, width, height } = own.uLampMap.value.image,
    { x, y, z, w } = own.uLampRect.value,
    texel = data.length / (width * height),
    at = (px, pz) => data[(Math.floor((pz - y) * w * height) * width + Math.floor((px - x) * z * width)) * texel];
  assert.ok(at(0, 0) > 150 && at(80, 0) > 150, `${at(0, 0)}`);
  assert.equal(at(40, 0), 0);
});

test('a tree on a hill is as near as it is, not as high as the sea lies under it', () => {
  const group = new THREE.Group(),
    trees = createStreetTrees({ trees: [{ x: 0, y: 80, z: 0, pick: 0.5 }], group, uniforms: cityUniforms(), seed: 3 }),
    shown = eye => {
      trees.update(eye);
      return group.children.filter(({ visible, layers, count }) => count && visible && layers.isEnabled(RENDER_LAYERS.unmirrored)).length;
    };
  assert.ok(shown(new THREE.Vector3(6, 82, 0)) >= 1 && shown(new THREE.Vector3(40, 110, 0)) >= 1);
});

test('a town plants unlike trees, each of a green of its own, and says which it does not know', () => {
  const stood = species => {
    const group = new THREE.Group(),
      trees = Array.from({ length: 5 }, (_, i) => ({ x: i * 9, y: 0, z: 0, pick: 0.5, species }));
    createStreetTrees({ trees, group, uniforms: cityUniforms(), seed: 3 });
    return group.children.filter(({ isInstancedMesh }) => isInstancedMesh);
  };
  const high = species => Math.max(...stood(species).map(mesh => (mesh.computeBoundingBox(), mesh.boundingBox.max.y)));
  assert.ok(high('heaven') > high('locust') && high('locust') > high('small'));
  const greens = new Set(stood('small').filter(mesh => mesh.instanceColor).flatMap(({ instanceColor }) => Array.from(instanceColor.array).map((_, i, all) => (i % 3 ? 0 : (all[i] / all[i + 2]).toFixed(3))))); // prettier-ignore
  assert.ok(greens.size > 4, [...greens].join(' '));
  assert.throws(() => stood('beanstalk'), /beanstalk/);
});

test('street trees are drawn in full only near the eye', () => {
  const group = new THREE.Group(),
    trees = createStreetTrees({ trees: [0, 900].map(x => ({ x, y: 0, z: 0, pick: 0.5 })), group, uniforms, seed: 3 }),
    shown = () => group.children.map(mesh => mesh.visible);
  trees.update(new THREE.Vector3(0, 2, 0));
  const near = shown();
  assert.ok(near.includes(true) && near.includes(false));
  trees.update(new THREE.Vector3(900, 2, 0));
  assert.notDeepEqual(shown(), near);
});

test('a level that holds nothing back draws street trees in full from farther off, and no lower level from nearer', () => {
  const group = new THREE.Group(),
    trees = createStreetTrees({ trees: [{ x: 300, y: 0, z: 0, pick: 0.5 }], group, uniforms, seed: 3 }),
    shownWith = times => {
      trees.setReach(times);
      trees.update(new THREE.Vector3(0, 2, 0));
      return group.children.map(mesh => mesh.visible);
    },
    usual = shownWith(1);
  assert.deepEqual(shownWith(0.45), usual);
  assert.notDeepEqual(shownWith(Infinity), usual);
});

test('a ferry floats on the river, inside its walls, wherever she is', () => {
  const followed = [],
    river = { level: -3, wide: 160, edge: 10, wakes: { followWake: (...who) => followed.push(who), updateWakes() {} } },
    { mesh, update } = createCityFerry({ group: new THREE.Group(), uniforms, x: 0, river }),
    camera = new THREE.PerspectiveCamera();
  assert.equal(followed.length, 1);
  assert.equal(followed[0][4], 1, 'her screws leave a white road');
  for (let seconds = 0; seconds < 600; seconds += 5) {
    update(0.1, seconds, camera);
    assert.ok(Math.abs(mesh.position.y - river.level) < 0.1);
    assert.ok(mesh.position.z - FERRY.beam / 2 > river.edge && mesh.position.z + FERRY.beam / 2 < river.edge + river.wide);
  }
});

test('one-colour streets keep the same light in every row, including overlapping pools and windows across bands', () => {
  const more = [
      { x: 1, z: 7, reach: 55 },
      { x: 2, z: 5, to: [2, 65], out: [1, 0], reach: 18 },
      { x: 2, z: 62, strength: 0.42 },
    ],
    full = glowTexels(more),
    own = cityUniforms(),
    palette = own.uGlowColours.value.clone();
  lightStreets(own, { items: [], more });
  const mono = own.uLampMap.value;
  assert.equal(mono.format, THREE.RedFormat);
  assert.deepEqual(
    mono.image.data,
    full.data.filter((_, i) => i % 4 === 0),
  );
  assert.ok(own.uGlowColours.value.elements.every(value => value === 0));
  assert.ok(mono.image.data[64 * full.width + 75] > 0);
  lightStreets(own, { items: [], more: [...more, { x: 0, z: 0, channel: 3 }] });
  assert.equal(own.uLampMap.value.format, THREE.RGBAFormat);
  assert.deepEqual(own.uGlowColours.value, palette);
  mono.dispose();
  own.uLampMap.value.dispose();
});

test('painted lamps in the open receive the whole sky down to the foot', () => {
  const lamp = { kind: 'lamp', pick: 0.6, ax: 1, az: 0, x: 4, y: 0, z: 7 };
  const parts = options => {
    const faces = new CityFaces();
    buildFitting(faces, { ...lamp, ...options });
    return faces.parts().kind;
  };
  const bare = parts({}),
    painted = parts({ coat: 0xd6d8d9, view: OPEN_SKY });
  assert.equal(bare[0] % SURFACES, SURFACE.metal);
  assert.ok(bare[3] < 255);
  assert.equal(painted[0] % SURFACES, SURFACE.paint);
  assert.equal(painted[3], 255);
});

test('straight and swept arms meet at the cap of the mast for each rise', () => {
  for (const shape of [{ bow: 0.65 }, { bow: 1.1 }, { armRise: 0.48 }, { armRise: 0 }]) {
    const faces = new CityFaces(),
      up = 10.5;
    buildFitting(faces, { kind: 'lamp', twin: true, ...shape, up, arm: 2.6, pick: 0.6, ax: 1, az: 0, x: 0, y: 0, z: 0 });
    const { position } = faces.parts(),
      fork = up + 0.12 - (shape.bow ?? shape.armRise);
    let top = -Infinity;
    for (let i = 0; i < position.length; i += 3) {
      if (Math.hypot(position[i], position[i + 2]) < 0.06) top = Math.max(top, position[i + 1]);
    }
    assert.ok(top >= fork - 1e-5 && top <= fork + 0.033);
  }
});

test('twin street lamps throw their two pools from the centres of the lenses on the sloping road', () => {
  for (const form of [{}, { twin: true, up: 10, arm: 3.1 }, { twin: true, up: 11, arm: 2.5, bow: 0.75 }]) {
    const item = { kind: 'lamp', pick: 0.6, ax: 0.6, az: -0.8, x: 21, z: 3, y: -16, ...form },
      faces = new CityFaces(),
      lights = lampsOf([item]);
    buildFitting(faces, item);
    const { kind, position } = faces.parts();
    let heads = 0;
    for (let i = 0; i < position.length / 3; i += 4) {
      if (kind[i * 4] % SURFACES !== SURFACE.lamp) continue;
      const centre = [0, 1, 2].map(axis => [0, 1, 2, 3].reduce((sum, k) => sum + position[(i + k) * 3 + axis] / 4, 0));
      assert.ok(lights.some(({ x, y, z }) => Math.hypot(centre[0] - x, centre[1] - y, centre[2] - z) < 1e-5));
      heads++;
    }
    assert.equal(heads, form.twin ? 2 : 1);
    assert.equal(lights.length, heads);
    assert.ok(lights.every(({ high }) => high > 8 && high < 12));
  }
});

test('median fittings split the space between unlike kerbs, leaving out turns and narrow gaps', () => {
  const road = { line: [[0, 0], [0, 80]], width: 6 }, // prettier-ignore
    other = { line: [[12, 80], [12, 0]], width: 10 }, // prettier-ignore
    options = { every: 20, from: 5, isFree: (x, z) => z !== 25 },
    rows = medianFittings(road, other, options);
  assert.deepEqual(
    rows.map(({ x, z }) => [x, z]),
    [
      [5, 5],
      [5, 45],
      [5, 65],
    ],
  );
  assert.ok(rows.every(row => row.twin && row.yaw === -Math.PI / 2));
  assert.equal(medianFittings(road, other, { ...options, inset: 1 })[0].x, 4);
  assert.deepEqual(medianFittings(road, { ...other, width: 18 }, options), []);
  assert.throws(() => medianFittings(road, other, { every: 0 }), RangeError);
});
