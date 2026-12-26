'use strict';

/**
 * Finds what each part of the picture costs: it draws the same frames with one kind of thing left out at a time (ground, houses,
 * people, plants) and compares how many a second the graphics card gets through.
 * @module
 */

/**
 * Measure full-frame fenced throughput with each eye layer omitted from the render list.
 * A world's classifier names a layer for an (object, material) pair. The mirror and shadow
 * map keep their own casters. Post covers orthographic renders outside the world scene.
 * Supply a benchmark that returns to the same starting mark for each sample on a moving route.
 */
async function measureFrameLayers(game, classify, bench = frames => game.bench(frames)) {
  const { renderer, scene, camera, mirror } = game;
  const list = renderer.renderLists.get(scene, 0),
    push = list.push,
    render = renderer.render,
    shadows = renderer.shadowMap.render,
    labels = new WeakMap(),
    layers = new Set();
  let skip = null;
  list.push = function (object, geometry, material, groupOrder, z, group, lens) {
    if (lens === camera) {
      let byMaterial = labels.get(object);
      if (!byMaterial) labels.set(object, (byMaterial = new Map()));
      let label = byMaterial.get(material);
      if (!label) {
        label = classify(object, material);
        byMaterial.set(material, label);
        layers.add(label);
      }
      if (skip === label || skip === 'whole eye list') return;
    }
    return push.call(this, object, geometry, material, groupOrder, z, group, lens);
  };
  renderer.render = function (world, lens) {
    if (skip === 'post' && world !== scene && lens.isOrthographicCamera) return;
    return render.call(this, world, lens);
  };
  renderer.shadowMap.render = function (...args) {
    if (skip !== 'shadow maps') return shadows.apply(this, args);
  };
  const mirrorOff = mirror?.off;
  async function sample(part) {
    skip = part;
    if (mirror) mirror.off = mirrorOff || part === 'mirror';
    await bench(3);
    return (await bench(18)).ms;
  }
  try {
    await sample(null);
    const parts = [...layers].sort().concat('whole eye list', 'shadow maps', 'post');
    if (mirror && !mirrorOff) parts.push('mirror');
    const result = {};
    for (const part of parts) {
      const pairs = [];
      for (let turn = 0; turn < 3; turn++) {
        const reversed = turn % 2 === 1;
        const first = await sample(reversed ? part : null);
        const second = await sample(reversed ? null : part);
        pairs.push(reversed ? [second, first] : [first, second]);
      }
      result[part] = pairs;
    }
    return result;
  } finally {
    list.push = push;
    renderer.render = render;
    renderer.shadowMap.render = shadows;
    if (mirror) mirror.off = mirrorOff;
  }
}

/**
 * Tells to which family of things a draw of the eye belongs. Passed to a page as text; must remain self-contained. What no sign gives
 * away stays a family of its own: an unnamed standard material can be of a wagon, a rock or a ship.
 *
 * @param {object} game The page contract, for its `quarters`.
 * @param {Record<string, object>} [kitMaterials] The materials the world's houses and streets are built with.
 * @returns {(object: object, material: object) => string} The family of a mesh drawn with a material.
 */
function eyeFamily(game, kitMaterials) {
  const kit = new Set(Object.values(kitMaterials ?? {}));
  const houses = new Set();
  for (const quarter of game.quarters ?? []) quarter.group?.traverse(object => houses.add(object));
  return (object, material) => {
    const attributes = object.geometry?.attributes ?? {},
      key = material.customProgramCacheKey(),
      uniforms = material.uniforms ?? {};
    if (object.name === 'ground' || attributes.road) return 'terrain and roads';
    if (attributes.aBank || uniforms.uDeep) return 'water';
    if (attributes.skinIndex || attributes.aCrowdRows || /crowd|herd/i.test(object.name)) return 'crowds and herds';
    if (attributes.aLeaf || attributes.aImpostorPos || attributes.aPlant) return 'foliage and ground cover';
    if (houses.has(object) || kit.has(material) || /surf:(wall|roof)/.test(key)) return 'buildings and street kit';
    if (material.isShaderMaterial || material.isMeshBasicMaterial || key === 'swarm') return 'sky and effects';
    return 'other props and surfaces';
  };
}

/**
 * The classifier of {@link measureFrameLayers} for a page whose houses are built with materials of the world's own.
 *
 * @param {string} kit Where the page holds them, by name: `'WORLD.materials'` for `window.WORLD.materials`.
 * @returns {string} The text of a function that takes the page contract, for `classifyLayer`.
 */
const eyeFamiliesWith = kit => {
  const held = ['window', ...kit.split('.')].reduce((path, key) => `${path}?.[${JSON.stringify(key)}]`);
  return `game => (${eyeFamily})(game, ${held})`;
};

module.exports = { eyeFamiliesWith, eyeFamily, measureFrameLayers };
