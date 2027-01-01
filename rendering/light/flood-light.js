/**
 * Floodlights wash a wall, a group of moving people or a thin sheet. Use `createCityMaterial` on buildings and `floodWash` on standard materials.
 * The lamps cast no shadows. A shared dimmer at zero skips their light calculation. Set them in a ring with `ringOfFloods` or along a line with `rowOfFloods`.
 *
 * ```js
 * const round = ringOfFloods({ x: 0, y: 0, z: 0, away: 13, count: 6, up: 30 }); // a tower's, in warm white
 * const wall = rowOfFloods({ from: [0, 0, 6], to: [40, 0, 6], count: 5, aim: [0, 9, -6], colour: 0xffb066 }); // along a city wall
 * const skyline = floodsRound([{ x: 900, z: 400, size: 50, height: 40 }]); // each great thing of a far shore
 * const bridge = rowOfFloods({ from: [0, 1, 0], to: [0, 1, 90], count: 4, aim: [8, 14, 0], colour: 0x6f8cff, strength: 3, spread: 0.9 }); // blue, on a pier
 * const material = createCityMaterial(cityUniforms(), { floods: round });
 * const level = { value: 0 };
 * const light = floodWash(wall, { level, through: 0.4 });
 * const cloth = light(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }));
 * level.value = 0.8;
 * ```
 *
 * @level matter
 * @need a tower, a city wall or a monument lit by floodlights from below at night
 * @module
 */

import { Vector3, Vector4 } from 'three';
import { C } from '../../geometry/builder/primitives.js';

const WARM = 0xffc98a; // a warm white, sRGB

/**
 * One floodlight.
 * @typedef {object} Flood
 * @property {number[]} at Where it stands, `[x, y, z]`, metres. @property {number[]} to The point it is turned to.
 * @property {number} [colour] Its light's, sRGB. @property {number} [strength=9] How bright.
 * @property {number} [spread=0.6] How far its cone opens to each side, radians. @property {number} [reach=16] Metres at which it has fallen to a quarter.
 */

/**
 * Floodlights in a ring round a thing, turned in to it and up.
 *
 * @param {object} o
 * @param {number} o.x The middle of the ring, metres. @param {number} [o.y=0] @param {number} o.z
 * @param {number} o.away How far from the middle they stand, metres.
 * @param {number} [o.count=6] How many. @param {number} [o.turn=0] Where the first stands, radians from +z towards +x.
 * @param {number} [o.up=20] How high over their foot they aim, metres.
 * @param {(x: number, z: number) => number} [o.heightAt] The ground's height, where it is not level: each stands on it.
 * @param {Partial<Flood>} [o.lamp] What else is told of each ({@link Flood}).
 * @returns {Flood[]}
 */
export function ringOfFloods({ x, y = 0, z, away, count = 6, turn = 0, up = 20, heightAt = () => y, ...lamp }) {
  return Array.from({ length: count }, (_, i) => {
    const angle = turn + (i / count) * 2 * Math.PI,
      [ax, az] = [x + Math.sin(angle) * away, z + Math.cos(angle) * away],
      foot = heightAt(ax, az) + 0.3;
    return { ...lamp, at: [ax, foot, az], to: [x, foot + up, z] };
  });
}

/**
 * Floodlights round each of many great things far off, as large as they need: domes, halls and towers of a skyline that are washed with light every night.
 *
 * @param {readonly { x: number, z: number, size?: number, width?: number, height: number, turn?: number }[]} things As `buildFarShore` takes them, each by its
 *   place: `size` or `width` is its side, `height` how high it is, metres.
 * @param {object} [o]
 * @param {(x: number, z: number) => number} [o.heightAt] The ground's height, metres.
 * @param {number} [o.count=4] How many lamps to each: together with the others they are all worked out at every point of what is lit.
 * @param {number} [o.strength=8] How bright each is. @param {number} [o.spread=1] How far its cone opens to each side, radians.
 * @param {Partial<Flood>} [o.lamp] What else is told of each ({@link Flood}); how far they reach goes by the height.
 * @returns {Flood[]}
 */
export function floodsRound(things, { heightAt, count = 4, strength = 8, spread = 1, ...lamp } = {}) {
  return things.flatMap(({ x, z, width = 10, size = width, height, turn = 0 }) =>
    ringOfFloods({
      ...{ x, z, heightAt, count, strength, spread, reach: height * 2.4, ...lamp },
      ...{ away: size * 1.05, up: height * 0.75, turn: turn + Math.PI / count },
    }),
  );
}

/**
 * Floodlights in a row, all turned the same way.
 *
 * @param {object} o
 * @param {number[]} o.from Where the first stands, `[x, y, z]`. @param {number[]} o.to Where the last does.
 * @param {number} [o.count=3] How many. @param {number[]} o.aim From each to the point it is turned to, metres.
 * @param {Partial<Flood>} [o.lamp] What else is told of each ({@link Flood}).
 * @returns {Flood[]}
 */
export function rowOfFloods({ from, to, count = 3, aim, ...lamp }) {
  return Array.from({ length: count }, (_, i) => {
    const at = from.map((n, k) => n + ((to[k] - n) * i) / Math.max(1, count - 1));
    return { ...lamp, at, to: at.map((n, k) => n + aim[k]) };
  });
}

/**
 * What a shader takes to be lit by them.
 *
 * @param {readonly Flood[]} floods
 * @param {number} [through=0] How strongly the back of a thin sheet catches light, before the roughness curve.
 * @returns {{ uniforms: object, declarations: string, light: (at: string, normal: string) => string }} The uniforms by name, what a fragment shader
 *   declares, and the `vec3` of light that falls on a place of the world which looks along a normal, both named by GLSL expressions.
 */
export function floodShader(floods, through = 0) {
  const count = floods.length;
  if (!count) throw new RangeError('A list of floodlights is asked for, with one at least.');
  return {
    uniforms: {
      ...(through > 0 && { uFloodThrough: { value: through } }),
      uFloodAt: { value: floods.map(({ at, reach = 16 }) => new Vector4(...at, 1 / (reach * reach))) },
      uFloodWay: { value: floods.map(({ at, to, spread = 0.6 }) => new Vector4(...new Vector3(...to).sub(new Vector3(...at)).normalize(), Math.cos(spread))) }, // prettier-ignore
      uFloodColour: { value: floods.map(({ colour = WARM, strength = 9 }) => new Vector3(...C(colour)).multiplyScalar(strength)) },
    },
    declarations: /* glsl */ `uniform vec4 uFloodAt[${count}]; uniform vec4 uFloodWay[${count}]; uniform vec3 uFloodColour[${count}];
${through > 0 ? 'uniform float uFloodThrough;' : ''}
vec3 floodsOn(vec3 at, vec3 looks) {
  vec3 all = vec3(0.0);
  for (int i = 0; i < ${count}; i++) {
    vec3 way = at - uFloodAt[i].xyz; float far = max(length(way), 0.4); way /= far;
    // rough stone catches what grazes it, and a lamp is as broad as its glass, so that the edge of its light is soft
    float cone = smoothstep(uFloodWay[i].w - 0.34, min(uFloodWay[i].w + 0.2, 1.0), dot(way, uFloodWay[i].xyz)), falls = dot(-way, looks);
    falls = max(falls, ${through > 0 ? '-falls * uFloodThrough' : '0.0'});
    all += uFloodColour[i] * cone * pow(falls, 0.6) / (1.0 + 3.0 * far * far * uFloodAt[i].w);
  }
  return all;
}`,
    light: (at, normal) => `floodsOn(${at}, ${normal})`,
  };
}

/**
 * Light standard materials with one bank of floods. The lamps stay in world metres as a mesh moves, even when it is skinned or instanced.
 * Share the returned function across materials, before their first draw. Use another bank for each independently dimmed group.
 *
 * @param {readonly Flood[]} floods
 * @param {object} [options]
 * @param {{value: number}} [options.level] Shared dimmer, 0 off to 1 full. Full unless given.
 * @param {number} [options.through=0] Relative incidence on the reverse face of thin cloth or glass, 0 to 1.
 * @param {number[][]} [options.bounds] Two opposite corners, minimum then maximum, limiting the light to one space.
 * @returns {(material: import('three').MeshStandardMaterial) => import('three').MeshStandardMaterial} Lights the given material and returns it.
 */
export function floodWash(floods, { level = { value: 1 }, through = 0, bounds } = {}) {
  const bank = floodShader(floods, through),
    uniforms = { ...bank.uniforms, uFloodLevel: level },
    key = `:floods-${floods.length}-${through > 0}-${!!bounds}`;
  if (bounds) {
    uniforms.uFloodMin = { value: new Vector3(...bounds[0]) };
    uniforms.uFloodMax = { value: new Vector3(...bounds[1]) };
  }
  return material => {
    const compile = material.onBeforeCompile,
      previous = material.customProgramCacheKey();
    material.customProgramCacheKey = () => previous + key;
    material.onBeforeCompile = (shader, renderer) => {
      compile.call(material, shader, renderer);
      Object.assign(shader.uniforms, uniforms);
      // View space already accounts for the final pose, wind and instance transform.
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>\nuniform float uFloodLevel;\n${bounds ? 'uniform vec3 uFloodMin, uFloodMax;' : ''}\n${bank.declarations}`,
        )
        .replace(
          '#include <lights_fragment_end>',
          /* glsl */ `#include <lights_fragment_end>
        if (uFloodLevel > 0.0) {
          vec3 here = cameraPosition - vViewPosition * mat3(viewMatrix);
          ${bounds ? 'if (all(greaterThanEqual(here,uFloodMin)) && all(lessThanEqual(here,uFloodMax)))' : ''}
          reflectedLight.directDiffuse += BRDF_Lambert(diffuseColor.rgb) * uFloodLevel * ${bank.light('here', 'normal * mat3(viewMatrix)')};
        }`,
        );
    };
    return material;
  };
}
