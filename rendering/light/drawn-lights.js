/**
 * Lights drawn from many places into one: sparks, wisps or souls that hang in threads between where they came from and a middle, then twist together,
 * shrink into it and go out. Several swarms, each a little later than the last, come as waves.
 *
 * ```js
 * import { createDrawnLights } from 'roamwright/rendering/light/drawn-lights.js';
 *
 * const pointScale = { value: 800 }; // pixels to a metre, one metre from the eye
 * const wisps = createDrawnLights({ sites: [[20, 3, 0], [-14, -2, 9]], count: 900, color: 0xc0d892, pointScale, random: Math.random, parent: scene });
 * wisps.step(7); // in every frame, the seconds since they first showed
 * ```
 *
 * @level place
 * @need a swarm of lights that gathers from many places and goes out in one
 * @module
 */
import { Color } from 'three';
import { sstep } from '../../math/numbers/scalar.js';
import { createLightPoints } from './light-points.js';

/** How they hang, gather and shine unless told otherwise: metres, seconds, radians. */
export const DRAWN_LIGHTS = Object.freeze({
  count: 1400,
  color: 0x9fe8c4, // sRGB hex
  eye: 1.68, // how high their middle stands
  loose: [0.19, 0.87], // how far they stray from their thread near the middle, and how much further at its far end
  bent: 0.71, // how far a thread turns on its way in
  waves: 1.4, // how high it rises and falls on the way
  gathers: [6, 12], // when they are drawn in
  twist: 0.62, // and how far they turn as they are
  shows: [0, 2, 6], // when the first is seen, when all are, and when they are brightest
  bright: [0.042, 0.125], // how bright they are then, first and last
  emitter: 0.022, // the breadth of one, and of its halo
  halo: 0.106,
  fadeIn: [1.1, 3.5], // how near the eye one fades
  fadeOut: [32, 76],
});

/**
 * Makes one swarm of them.
 *
 * @param {object} options What `DRAWN_LIGHTS` holds, each its own if left out, and:
 * @param {number[][]} options.sites Where they come from, `[x, y, z]` metres about their middle.
 * @param {{ value: number }} options.pointScale Pixels one metre covers one metre from the eye (`perspectivePointScale`).
 * @param {() => number} options.random What scatters them.
 * @param {number} [options.late=0] How much later than told this swarm gathers, seconds: a wave after the first.
 * @param {string} [options.name] Its name.
 * @param {Object3D} [options.parent] What it stands in.
 * @returns {{ points: Points, step: (seconds: number) => void }} The swarm, and what sets it for a second.
 */
export function createDrawnLights({ sites, pointScale, random, late = 0, name = 'Drawn lights', parent = null, ...given }) {
  const { count, color, eye, loose, bent, waves, gathers, twist, shows, bright, emitter, halo, fadeIn, fadeOut } = {
      ...DRAWN_LIGHTS,
      ...given,
    },
    positions = new Float32Array(3 * count),
    intensity = { value: 0 };
  for (let i = 0; i < count; i++) {
    const [x, y, z] = sites[i % sites.length],
      out = 0.12 + 0.88 * random(),
      stray = loose[0] + out * loose[1],
      turn = bent * (1 - out),
      [cos, sin] = [Math.cos(turn) * out, Math.sin(turn) * out];
    positions[3 * i] = x * cos - z * sin + stray * (random() - 0.5);
    positions[3 * i + 1] = y * out + Math.sin(out * 7 + late) * waves + stray * (random() - 0.5);
    positions[3 * i + 2] = z * cos + x * sin + stray * (random() - 0.5);
  }
  const points = createLightPoints({
    positions,
    pointScale,
    color: new Color(color),
    intensity,
    emitterDiameter: emitter,
    haloDiameter: halo,
    fadeIn,
    fadeOut,
  });
  points.name = name;
  parent?.add(points);
  return {
    points,
    step(seconds) {
      const pull = sstep(gathers[0] + late, gathers[1] + late, seconds),
        [first, whole, brightest] = shows;
      points.scale.setScalar(1 - 0.99 * pull);
      points.position.set(0, eye + 0.14 * Math.sin(seconds + late), 0);
      points.rotation.y = -twist * pull;
      intensity.value =
        (bright[0] + (bright[1] - bright[0]) * sstep(whole, brightest, seconds)) *
        (1 - sstep(0.56, 1, pull)) *
        sstep(first, whole, seconds);
      points.visible = intensity.value > 0;
    },
  };
}
