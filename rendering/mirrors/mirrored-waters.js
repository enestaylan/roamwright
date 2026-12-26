/**
 * The waters a planar reflection is offered, of a whole land or of a single coast: how each is sampled (`planar-water-bodies.js`), from
 * how far and how high its reflection still counts, and what it is weighed by against the others in view. Hand it the reflection's own
 * `registerWater`; from then on the mirror belongs, frame by frame, to the water that fills most of the view.
 *
 * ```js
 * import { createMirroredWaters } from 'roamwright/rendering/mirrors/mirrored-waters.js';
 * import { createPlanarReflection } from 'roamwright/rendering/mirrors/planar-reflection.js';
 *
 * const { registerWater } = createPlanarReflection({ camera, renderer, scene, drawnSize }),
 *   mirrored = createMirroredWaters({ registerWater, materials: () => [water.material] });
 * mirrored.openWater({ id: 'bay', space: 'coast', level: 0, uniforms: water.material.uniforms, minX: -900, maxX: 900, minZ: 0, maxZ: 1400, groundAt });
 * ```
 *
 * @level place
 * @need seas, lakes, rivers and harbours that mirror what stands over them
 * @module
 */
import { clamp } from '../../math/numbers/scalar.js';
import { sampleLake, sampleRectangle, sampleRiver, sampleSea, WATER_BODY_DEFAULTS } from './planar-water-bodies.js';

/**
 * How each kind of water is offered: `fadeDistance` the metres from the eye, and `altitudeFade` the metres above it, over which its
 * reflection goes; `levelSpan` how far its level may stray, `scenePriority` how much more it weighs in a scene; and of the sea, the metres
 * of open water past a land's edge that count as its own, between the points it is weighed by and to a cell it is reckoned in, and how far
 * the ground must lie under it: within the land, where the sheet knows its depth, and elsewhere.
 */
export const MIRRORED_WATERS = Object.freeze({
  sea: Object.freeze({
    fadeDistance: [1000, 1450],
    altitudeFade: [260, 430],
    margin: 2600,
    sampleStep: 100,
    cellSize: 80,
    under: 0.04,
    underUnknown: 0.5,
  }),
  lake: Object.freeze({ fadeDistance: [900, 1300], altitudeFade: [250, 410], levelSpan: 0.75, scenePriority: 1.2 }),
  river: Object.freeze({ fadeDistance: [550, 850], altitudeFade: [180, 300], levelSpan: 1.8, scenePriority: 1.25 }),
  open: Object.freeze({ fadeDistance: [850, 1250], altitudeFade: [220, 360] }),
});

const SEA_BYTE = 128; // of a sheet's water depth, its fourth channel: from here up a point's water is the sea's

/**
 * Makes what offers waters to a mirror.
 * @param {object} options
 * @param {(water: object) => void} options.registerWater - The reflection's own (`createPlanarReflection`).
 * @param {() => import('three').Material[]} options.materials - The waters' materials, left out of the mirror's pass, asked when a water is offered.
 * @param {{ [kind in keyof typeof MIRRORED_WATERS]?: object }} [options.shape] - Changes to {@link MIRRORED_WATERS}, by kind.
 * @param {object} [options.land] - The land whose waters `landWaters` offers, read as it stands then: its `sheet` (`id`, frame and `depth`), `lakes`
 *   (a function that lists them), its rivers' `channels` (`createLandWaters`), `heightAt` its ground, `heightPastEdge` the ground past its sheet, and
 *   `lakeExtent(lake, reach)`, how far out in its plain radii a ragged lake reaches `reach` of it.
 * @returns {{ landWaters: (water: { sea: number, open: object, streams: object }) => void, openWater: (water: object) => void }}
 *   `landWaters` offers all of the land's, once it is baked: its `sea` level, and the uniforms of its `open` water and of its `streams`.
 *   `openWater` offers one water by itself, a coast, a harbour or a flood: `id`, the `space` it lies in, `level` in metres where it is
 *   sampled, `levelNow` its level now for one that rises, `stands` whether it stands at all now, its `uniforms`, more `materials` of its
 *   own, `minX`, `maxX`, `minZ` and `maxZ` where it is looked for, a point every `step` metres, where `groundAt` lies under it, and none
 *   further than `maxCellDistance` metres from the eye (0 for no limit).
 */
export function createMirroredWaters({ registerWater, materials, land: site = {}, shape = {} }) {
  const kinds = Object.fromEntries(Object.entries(MIRRORED_WATERS).map(([kind, figures]) => [kind, { ...figures, ...shape[kind] }]));

  function landSea({ sheet, sea: level, open, heightAt, heightPastEdge }) {
    const { x0, z0, size, spacing, stride, depth } = sheet,
      { margin, sampleStep, cellSize, under, underUnknown, ...fades } = kinds.sea,
      pointOf = along => clamp(Math.round(along / spacing), 0, stride - 1);
    function isWater(x, z) {
      // past the sheet the sea lies over the outer land's ground, whose coast is carried on from the border and bends away from
      // where the land's own sampler would put it; the drawn sea there must have its mirror too
      if (x < x0 || x > x0 + size || z < z0 || z > z0 + size) return heightPastEdge(x, z) < level - underUnknown;
      if (!depth) return heightAt(x, z) < level - underUnknown;
      if (depth[(pointOf(z - z0) * stride + pointOf(x - x0)) * 4 + 3] < SEA_BYTE) return false;
      return heightAt(x, z) < level - under;
    }
    const water = sampleSea({ x0, z0, size, margin, sampleStep, cellSize, level, isWater });
    if (!water) return;
    registerWater({
      ...{ id: `${sheet.id}:sea`, space: sheet.id, level, ...water, uniforms: open, materials: materials() },
      ...{ groundAt: heightAt, cameraInside: eye => isWater(eye.x, eye.z), ...fades },
    });
  }
  function landLake(lake, { sheet, open, heightAt, lakeExtent }) {
    // its water is read as far out as its ragged shore's lobes reach (the shares themselves are for an oval)
    const reach = share => Math.max(share, lakeExtent(lake, share)),
      water = sampleLake(lake, heightAt, {
        lakeReach: reach(WATER_BODY_DEFAULTS.lakeReach),
        lakeKeep: reach(WATER_BODY_DEFAULTS.lakeKeep),
      });
    if (!water) return;
    registerWater({
      ...{ id: `${sheet.id}:lake:${lake.id}`, space: sheet.id, level: lake.level, ...water },
      ...{ uniforms: open, materials: materials(), groundAt: heightAt, ...kinds.lake },
    });
  }
  function landRiver({ id, fine: points, width, bankReach, level: levelAt }, { sheet, streams, heightAt }) {
    const water = sampleRiver({ points, width, bankReach, levelAt, groundAt: heightAt });
    if (!water) return;
    registerWater({
      ...{ id: `${sheet.id}:river:${id}`, space: sheet.id, ...water },
      ...{ uniforms: streams, materials: materials(), groundAt: heightAt, ...kinds.river },
    });
  }

  return {
    landWaters(water) {
      const land = { lakeExtent: (lake, share) => share, ...site, ...water };
      landSea(land);
      for (const lake of land.lakes()) landLake(lake, land);
      for (const river of land.channels) landRiver(river, land);
    },
    openWater({ level, levelNow = level, stands = null, materials: own = [], step, groundAt = null, maxCellDistance = 0, ...water }) {
      const { id, space, uniforms, minX, maxX, minZ, maxZ } = water,
        found = sampleRectangle({ minX, maxX, minZ, maxZ, level, step, groundAt });
      if (!found) return;
      registerWater({
        ...{ id, space, level: levelNow, ...(stands && { blocked: () => !stands() }), ...found, uniforms },
        ...{ materials: own.length ? [...materials(), ...own] : materials(), groundAt, maxCellDistance, ...kinds.open },
      });
    },
  };
}
