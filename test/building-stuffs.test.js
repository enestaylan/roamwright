import assert from 'node:assert/strict';
import test from 'node:test';
import { createUnitShapes } from '../geometry/builder/primitives.js';
import { createHouseKit } from '../geometry/towns/house-kit.js';
import { buildingTextureFills } from '../math/textures/building-textures.js';
import { fillPixels } from '../math/textures/surface-textures.js';
import { EXTRA_KEYS, KIT_KEYS } from '../geometry/builder/house-kit-palette.js';
import { createBuildingStuffs, STUFF_LOOKS } from '../rendering/towns/building-stuffs.js';
import { createHouseKitMeshes } from '../rendering/towns/house-kit-meshes.js';
import { Group } from 'three';

test('every kind of a house kit has a stuff, and what a sky says reaches them', () => {
  const { materials, uniforms, update } = createBuildingStuffs({ seed: 3 });
  for (const kind of [...KIT_KEYS, ...EXTRA_KEYS]) assert.ok(materials[kind]?.isMaterial, kind);
  assert.notEqual(materials.stone, materials.rubble);
  update(4, 1, 2);
  assert.equal(uniforms.uNight.value, 1);
  assert.equal(uniforms.uTime.value, 4);
  assert.ok(uniforms.uLitShare.value > 0 && uniforms.uLitShare.value < 0.6, 'at two in the morning most lamps are out');
  update(5, 0, 12);
  assert.equal(uniforms.uLitShare.value, 0);
});

test('a stuff takes another look by its name, and a wrong name is told', () => {
  assert.ok(createBuildingStuffs({ looks: { stone: { bump: 1 } } }).materials.stone);
  assert.throws(() => createBuildingStuffs({ looks: { cheese: {} } }), /no stuff "cheese".*rubble/);
});

test('its tiles are painted the same for the same seed', () => {
  const small = seed => fillPixels({ ...buildingTextureFills({ seed }).rubble, size: 32 });
  assert.deepEqual(small(2), small(2));
  assert.notDeepEqual(small(2), small(3));
  for (const { tex } of Object.values(STUFF_LOOKS)) assert.ok(tex in buildingTextureFills());
});

test('what a kit has of sheets of metal or of brick comes to the page as a mesh of its own', () => {
  const kit = createHouseKit({ shapes: createUnitShapes() }).kitNew(),
    { materials } = createBuildingStuffs();
  kit.metal.box(0, 1, 0, 2, 1, 2, [0.2, 0.2, 0.22]);
  kit.brick.box(0, 0, 0, 2, 1, 2, [0.3, 0.12, 0.07]);
  const meshes = createHouseKitMeshes({ materials }).kitStatic(kit, new Group());
  assert.deepEqual(
    meshes.map(mesh => mesh.material),
    [materials.metal, materials.brick],
  );
});
