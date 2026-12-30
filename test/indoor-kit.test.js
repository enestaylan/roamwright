import assert from 'node:assert/strict';
import test from 'node:test';
import { BoxGeometry, Color, Group, Mesh, MeshStandardMaterial, Raycaster, Vector3 } from 'three';
import { GB } from '../geometry/builder/builder.js';
import { createIndoorKit, darkVeil } from '../rendering/rooms/indoor-kit.js';
import { bakeRoomMeshesAsync, createRoomLightRuntime, updateRoomLight } from '../rendering/rooms/room-light.js';

const materials = () => Object.fromEntries(['stone', 'glass', 'stain', 'trim'].map(name => [name, new MeshStandardMaterial({ name })]));

test('an indoor kit lights copies of its materials and leaves what shines and what is out of doors alone', async () => {
  const outdoors = materials(),
    marked = [],
    indoors = createIndoorKit(outdoors, { onMark: mesh => marked.push(mesh) }),
    builders = { stone: new GB(), stain: new GB(), trim: new GB() },
    group = new Group();
  assert.notEqual(indoors.materials.stone, outdoors.stone);
  assert.equal(indoors.materials.glass, outdoors.glass);
  for (const builder of Object.values(builders)) builder.box(0, 0, 0, 1, 1, 1, new Color(1, 1, 1));
  const bounds = { x0: -2, x1: 2, y0: 0, y1: 3, z0: -2, z1: 2 };
  await bakeRoomMeshesAsync(indoors.entries(builders), group, {
    bounds,
    occluders: [],
    windows: [],
    lamps: [],
    yieldFrame: async () => {},
  });
  const [stone, stain, trim] = group.children;
  assert.equal(group.children.length, 3, 'a mesh to a filled builder');
  assert.ok(stone.geometry.attributes.aInteriorSky && !stain.geometry.attributes.aInteriorSky);
  assert.deepEqual([stone, stain, trim].map(mesh => [mesh.castShadow, mesh.receiveShadow]), [[true, true], [false, false], [false, true]]); // prettier-ignore
  assert.deepEqual(marked, [stain]);
});

test('a veil of darkness hides what is behind it from its front alone, and its hoods from every side', () => {
  const dark = darkVeil({ wide: 4, high: 3, hoods: [{ z: -2, wide: 1, high: 2, deep: 1 }] }),
    chair = new Mesh(new BoxGeometry(0.4, 1, 0.4), new MeshStandardMaterial()),
    scene = new Group().add(dark, chair);
  chair.position.set(0, 0.5, -2);
  scene.updateMatrixWorld(true);
  const first = (from, towards) => new Raycaster(new Vector3(...from), new Vector3(...towards)).intersectObject(scene, true)[0]?.object;
  assert.equal(first([1.5, 1, 3], [0, 0, -1]), dark.children[0]);
  assert.equal(first([1.5, 1, -3], [0, 0, 1]), undefined, 'open from behind');
  assert.equal(first([3, 1, -2], [-1, 0, 0]), dark.children[1]);
});

test('where no window reaches, the lamps of a room in the open burn by day as by night, and those of a court are out by day', () => {
  const { uniforms } = createIndoorKit(materials(), { outdoors: { value: 0.2 } }),
    bounds = { x0: 0, x1: 1, y0: 0, y1: 1, z0: 0, z1: 1 },
    light = Object.assign(createRoomLightRuntime({ id: 'cellar', bounds, uniforms }), { dayLamp: 0.3, nightLamp: 0.9 }),
    sky = {
      dusk: 0,
      wet: 0,
      dust: 0,
      nightSky: 1,
      time: 0,
      horizon: new Color(),
      zenith: new Color(),
      sunColor: new Color(),
      sunDir: new Vector3(0, 1, 0),
    },
    glowAt = day => {
      updateRoomLight(light, 0.016, { ...sky, day });
      return [uniforms.uLampGlow, uniforms.uLampAlone, uniforms.uLampOpen].map(({ value }) => Number(value.toFixed(6)));
    };
  assert.deepEqual(glowAt(1), [0.3, 0.9, 0]);
  assert.deepEqual(glowAt(0), [0.9, 0.9, 0.9]);
});
