/**
 * The materials a room's surfaces are drawn with (`ROOM_SURFACES`), each reading the room's baked light: stone, timber, cloth
 * and plain surfaces (copies of a world's own, so that what is built out of doors is never changed by a room), limewashed
 * plaster, polished stone, metal, the leaded glass of a window lit by the sky beyond it, and the flame of a candle or a lamp.
 *
 * ```js
 * const { uniforms, wood, plaster, glass } = createRoomMaterials(); // one set for all the rooms of a world
 * ```
 *
 * @level matter
 * @need the wood, plaster, cloth, metal and window glass of a room, all under its own light
 * @module
 */

import * as THREE from 'three';
import { quarryGlass } from '../materials/quarry-glass.js';
import { markSharedMaterial } from '../gpu/dispose-meshes.js';
import { createInteriorLightUniforms, patchInteriorMaterial } from '../light/interior-bake.js';

const FLAME_GAIN = 3; // a flame's colour times this: over white, so bloom gives it a halo

// A material of the world's own for a surface, or a plain one where the world gives none.
const plainSurface = roughness => new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness: 0 });

// A bead catches light at its upper rim and darkens the glass below. Fade the entire pattern before a bead falls below a pixel.
const CONDENSATION = /* glsl */ `
  vec2 beadGrid = glassFace * vec2(62.0, 48.0);
  vec2 footprint = fwidth(beadGrid);
  float fineBeads = 1.0 - smoothstep(0.12, 0.46, max(footprint.x, footprint.y));
  if (fineBeads > 0.0) {
    vec2 cell = floor(beadGrid);
    vec3 h = fract(cell.xyx * vec3(0.1031, 0.1030, 0.0973));
    h += dot(h, h.yzx + 33.33);
    vec2 seed = fract((h.xx + h.yz) * h.zy);
    vec2 q = (fract(beadGrid) - (0.24 + 0.52 * seed)) / (0.06 + 0.15 * seed.x);
    float bead = (1.0 - smoothstep(0.65, 1.05, length(q))) * fineBeads * seed.y;
    float glint = 1.0 - smoothstep(0.1, 0.65, length(q - vec2(-0.25, 0.3)));
    totalEmissiveRadiance *= 1.0 - 0.30 * bead;
    totalEmissiveRadiance += bead * glint * (0.04 + 0.18 * uSky);
  }`;

/**
 * The glass of a window: by day the light of the sky beyond it (`sky.uSky`) times each pane's own tone (its vertex colour:
 * crown glass is never even), brighter seen edge on; by night a deep blue-black with a faint sheen (`sky.uNight`, 0 to 1).
 * Nothing is seen through it: old glass shows light, not a view.
 * @param {{ uSky: { value: THREE.Color }, uNight: { value: number } }} sky - The world's uniforms of the sky's colour and the night.
 * @param {object} [options] - `backlight` (sRGB) is steady light behind the panes. `condensation` beads their surface at close range. `quarries` sets small uneven pieces in dull lead, with a cloudy mineral film.
 * @returns {THREE.MeshStandardMaterial}
 */
export function windowGlassMaterial(sky, { backlight = 0, condensation = false, quarries = false } = {}) {
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: quarries ? 0.53 : 0.12,
    metalness: 0,
    emissive: backlight,
  });
  material.onBeforeCompile = shader => {
    shader.uniforms.uSky = sky.uSky;
    shader.uniforms.uNight = sky.uNight;
    if (condensation || quarries) {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec2 glassFace;')
        .replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nglassFace = vec2(abs(normal.z) > abs(normal.x) ? position.x : position.z, position.y);',
        );
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 glassFace;');
    }
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uSky; uniform float uNight;')
      .replace(
        '#include <color_fragment>',
        '#include <color_fragment>\nvec3 paneTone = diffuseColor.rgb; diffuseColor.rgb *= 0.06; totalEmissiveRadiance *= paneTone;',
      )
      .replace(
        '#include <emissivemap_fragment>',
        `/* glsl */
#include <emissivemap_fragment>
        float edgeOn = pow(1.0 - abs(dot(normalize(vViewPosition), nonPerturbedNormal)), 3.0);
        totalEmissiveRadiance += paneTone * (uSky * (2.6 + 1.2 * edgeOn) * (1.0 - 0.85 * uNight) + vec3(0.006, 0.009, 0.018) * uNight);
        ${quarries ? quarryGlass : ''}
        ${condensation ? CONDENSATION : ''}`,
      );
  };
  material.customProgramCacheKey = () => (condensation ? 'room-window-damp' : 'room-window') + (quarries ? '-quarries' : '');
  return material;
}

/**
 * Makes the materials of a world's rooms, shared by every room: make them once.
 * @param {object} [options]
 * @param {{ stone?: THREE.Material, rock?: THREE.Material, wood?: THREE.Material, cloth?: THREE.Material, plain?: THREE.Material }} [options.shared] -
 * The world's own materials for these surfaces, copied before the room's light is added to them: `rock` the living rock a
 * passage is cut through (its dressed `stone` where the world gives none).
 * @param {{ plaster?: () => THREE.Material, polished?: () => THREE.Material }} [options.own] - Makers of materials for rooms alone
 * (a limewash, polished stone), which the room's light is added to in place; each is made in its turn, after the copies.
 * @param {{ uSky: { value: THREE.Color }, uNight: { value: number } }} [options.sky] - The world's uniforms of the sky's colour
 * and of the night, which the windows' glass reads.
 * @returns {object} `{ uniforms, stone, rock, wood, cloth, plain, plaster, polished, metal, glass, flame }`: `uniforms` what every one
 * of them reads of the room's light (`createInteriorLightUniforms`), written each frame by `updateRoomLight`.
 */
export function createRoomMaterials({
  shared = {},
  own = {},
  sky = { uSky: { value: new THREE.Color(0.7, 0.78, 0.86) }, uNight: { value: 0 } },
} = {}) {
  const uniforms = createInteriorLightUniforms(),
    copied = name =>
      shared[name] ? patchInteriorMaterial(shared[name], uniforms, { clone: true }) : patchInteriorMaterial(plainSurface(0.85), uniforms),
    made = (name, roughness) => patchInteriorMaterial(own[name] ? own[name]() : plainSurface(roughness), uniforms);
  const materials = { uniforms };
  materials.stone = copied('stone');
  materials.rock = shared.rock ? copied('rock') : materials.stone;
  materials.wood = copied('wood');
  materials.cloth = copied('cloth');
  materials.plain = copied('plain');
  materials.plaster = made('plaster', 0.9);
  materials.polished = made('polished', 0.3);
  materials.metal = patchInteriorMaterial(
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.45 }),
    uniforms,
  );
  materials.glass = windowGlassMaterial(sky);
  materials.flame = new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(FLAME_GAIN, FLAME_GAIN, FLAME_GAIN) }); // its hue in its vertex colour
  // Mark shared across rooms (in a WeakSet, not on userData) so releasing one room's meshes leaves compiled programs warm.
  for (const key of ['stone', 'rock', 'wood', 'cloth', 'plain', 'plaster', 'polished', 'metal', 'glass', 'flame']) {
    markSharedMaterial(materials[key]);
  }
  return materials;
}

/**
 * The materials of a world's rooms, made the first time a room asks for them.
 *
 * @param {() => object} told Gives what `createRoomMaterials` takes; called once, when the world has its own materials.
 * @returns {() => object} Gives the materials.
 */
export function roomMaterialsWhenAsked(told) {
  let made = null;
  return () => (made ??= createRoomMaterials(told()));
}
