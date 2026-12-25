/**
 * The grass about the walker on the map page: a sward wherever the ground's own colours say it is grown over.
 * @module
 */

import { TUFT_SHAPE, createSmallPlants } from 'roamwright';
import { createSward, layLitter } from 'roamwright/geometry/plants/sward.js';
import { clamp, sstep } from 'roamwright/math/numbers/scalar.js';
import { createWind } from 'roamwright/motion/weather/wind.js';
import { createTuftPatch } from 'roamwright/rendering/plants/plant-tuft-patch.js';

/**
 * Grow the grass.
 * @param {import('../geometry/maps/map-place.js').MapPlace} place - The place.
 * @param {object} stage - What the page began with (`initExample`).
 * @param {THREE.Object3D} stage.worldGroup - Where the grass is added.
 * @param {THREE.Camera} stage.camera - The walker's eye.
 * @param {{ vnoise: Function }} stage.noise - The page's noise.
 * @param {Function} stage.hash - The page's hash.
 * @param {number} stage.seed - Other grass.
 * @returns {{ update: (seconds: number) => void }} For each frame.
 */
export function growMeadow(place, { worldGroup, camera, noise, hash, seed }) {
  const breeze = createWind({ direction: 0.4 }),
    uTime = { value: 0 },
    plants = createSmallPlants({ seed: seed * 37 + 5, uTime, ...breeze.uniforms }),
    { trodden } = plants.pressed,
    swardAt = createSward({ vnoise: noise.vnoise }),
    soil = { damp: 0, dry: 0, stones: 0, wear: 0 },
    grown = { high: 0, r: 1, g: 1, b: 1, dry: 0, stalks: 0 },
    { sheet, heightAt } = place,
    linear = byte => (byte / 255) ** 2.2;
  const { tuftPatch } = createTuftPatch({
    camera,
    scene: worldGroup,
    currentSpace: () => worldGroup,
    density: () => 42,
    plants: plants.plants,
    plantGeometry: plants.plantGeometry,
    batchMaterial: plants.batchMaterial,
    hash,
  });
  const meadow = tuftPatch(
    () => worldGroup,
    heightAt,
    (x, z, chance, lot, _ix, _iz, tuft) => {
      const open = place.meadowAt(x, z),
        beside = place.streetDistance(x, z);
      if (open < 0.3 || beside < 0.3) return false;
      const y = heightAt(x, z);
      soil.dry = clamp(y / 90, 0, 0.6);
      soil.wear = Math.max(sstep(0.9, 0.3, open), sstep(2.5, 0.3, beside)) * 0.9;
      soil.stones = clamp((Math.hypot(heightAt(x + 1, z) - y, heightAt(x, z + 1) - y) - 0.4) * 2, 0, 1);
      if (!swardAt(x, z, lot, soil, grown)) return false;
      // of the ground's own colour, so that the sward passes into the land where it ends
      const k = Math.round((z - sheet.z0) / sheet.spacing) * sheet.stride + Math.round((x - sheet.x0) / sheet.spacing),
        lit = 0.95 + chance * 0.25;
      tuft.y = y - 0.03;
      tuft.wide = 0.5 + chance * 0.4;
      tuft.tall = grown.high / TUFT_SHAPE.tallest;
      tuft.r = linear(sheet.colors[k * 3]) * grown.r * lit;
      tuft.g = linear(sheet.colors[k * 3 + 1]) * grown.g * lit;
      tuft.b = linear(sheet.colors[k * 3 + 2]) * grown.b * lit;
      if (grown.plant === 'litter') return layLitter(tuft, chance);
      tuft.plant = grown.plant;
      tuft.dry = grown.dry;
      tuft.stalks = grown.stalks;
      return true;
    },
  );
  const EYE = 2.2, // metres over the ground under which the visitor walks, and lays the grass
    TREAD = 0.5; // metres to a side of the feet
  return {
    update(seconds) {
      const { x, y, z } = camera.position;
      trodden.begin(x, z, Math.max(0, seconds - uTime.value));
      if (y - heightAt(x, z) < EYE) trodden.tread(x, z, TREAD);
      uTime.value = seconds;
      breeze.update(seconds, 1);
      meadow.update();
    },
  };
}
