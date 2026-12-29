/**
 * The lights of far towns, roads and quays by night, as points that keep their size in every window: rows of `farLights` drawn, each in its colour. They shine as the town's own lamps do.
 *
 * ```js
 * const uniforms = cityUniforms(),
 *   outline = [[0, 0], [400, 0], [400, 200], [0, 200]],
 *   lights = createShoreLights({ group: scene, uniforms, rows: [farLights({ outline, every: 20, heightAt })] });
 * lights.update(canvas, camera); // once a frame
 * createShoreLights({ group: scene, uniforms, rows: [{ ...farLights({ line: [[0, 0], [400, 0]], every: 30 }), colour: [1, 0.8, 0.52], halo: 13 }] }); // the lamps of a road
 * ```
 *
 * @level place
 * @need the lights of a town, a shore or a road over the water at night
 * @module
 */
import { Color } from 'three';
import { perspectivePointScale } from '../gpu/viewport.js';
import { createLightPoints } from '../light/light-points.js';

const WINDOW = [1, 0.62, 0.3];

/**
 * @param {object} o
 * @param {import('three').Object3D} o.group What they join. @param {ReturnType<typeof import('./city-material.js').cityUniforms>} o.uniforms The town's, of which they take the night.
 * @param {{ positions: Float32Array, seeds?: Float32Array, colour?: number[], wide?: number, halo?: number, least?: number }[]} o.rows As `farLights` gives them; `colour` linear, a lit
 *   window's if not given; `wide` the lamp's breadth (1.1) and `halo` its halo's (8), metres; `least` the pixels a point covers at least (2.4).
 * @returns {{ points: object[], update: (canvas: { height: number }, camera: import('three').PerspectiveCamera) => void, dispose: () => void }}
 */
export function createShoreLights({ group, uniforms, rows }) {
  const pointScale = { value: 900 },
    points = rows.map(({ positions, seeds, colour = WINDOW, wide = 1.1, halo = 8, least = 2.4 }) =>
      createLightPoints({
        ...{ positions, seeds, pointScale, color: new Color(...colour), intensity: uniforms.uNight },
        ...{ emitterDiameter: wide, haloDiameter: halo, minPixels: least },
      }),
    );
  if (points.length) group.add(...points);
  return {
    points,
    update(canvas, camera) {
      pointScale.value = perspectivePointScale(canvas.height, camera.fov);
    },
    dispose() {
      for (const one of points) {
        one.removeFromParent();
        one.geometry.dispose();
        one.material.dispose();
      }
    },
  };
}
