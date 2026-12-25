/**
 * What stands in the air of a place that is not of this world: a sky of strange stars, a ring of storm or fire on every horizon, a heavy bank
 * of cloud, the veil of mist in a gateway. Each is the engine's own (`star-sphere`, `storm-wall`, `cloud-bank`, `portal-veil`), bound once to a
 * world's camera, clock and light, so that a place says only what is its own.
 *
 * ```js
 * import { PerspectiveCamera } from 'three';
 * import { createRealmAir } from 'roamwright/rendering/world/realm-air.js';
 *
 * const air = createRealmAir({ camera: new PerspectiveCamera(), clock: () => seconds, day: () => 1, light: () => 1 }),
 *   stars = air.strangeSky(worldGroup, { stars: 400 }),
 *   veil = air.gatewayVeil(worldGroup, { x: 0, y: 0, z: -8, yaw: 0 });
 * stars();
 * veil();
 * ```
 *
 * @level place
 * @need a sky, a storm on the horizon, a bank of cloud or a gateway of a realm unlike the land
 * @module
 */

import * as THREE from 'three';
import { createCloudBank } from '../sky/cloud-bank.js';
import { createPortalVeil } from '../effects/portal-veil.js';
import { createStarSphere } from '../sky/star-sphere.js';
import { createStormWall } from '../sky/storm-wall.js';

const SKY_REACH = 0.8, // of the camera's far plane: how far off a sphere of stars stands
  VEIL_BY_NIGHT = 0.35, // how bright a gateway's veil is with no light in the sky, of its full brightness
  ENDS_FADE = 0.12; // the share of a stretch of storm that thins out at either end; a whole ring has no ends

/**
 * The ground `ground(x, z)` as read from a frame that is turned by `turn` round (`x`, `z`).
 */
function turnedGround(ground, { x, z, turn }) {
  const c = Math.cos(turn),
    s = Math.sin(turn);
  return (lx, lz) => ground(x + lx * c + lz * s, z - lx * s + lz * c);
}

/**
 * Binds them to a world. Each of the four sets its thing up in a `group` and returns its tick, to be called every frame while the place is
 * shown:
 *
 * - `strangeSky(group, { holdDepth, ...look })`: stars of another sky round the viewer; `look` is `createStarSphere`'s. A world's own sky
 *   that is drawn last wherever no depth was written would be painted over it: `holdDepth` writes the sphere's depth, and all of the place must
 *   then lie inside it.
 * - `stormRing(group, { x, z, radius, turn, glow, ...look })`: a wall of storm all the way round (`x`, `z`), or `sweep` radians either side
 *   of the bearing `turn` (0 is along x, and it turns as a Three group does); the rest is `createStormWall`'s. At `glow` 1 it shines whatever
 *   the sky's light, as a firestorm; at 0 it takes the sky's as a sandstorm does. A small ring wants a small `wind` (the crest leans 70 m
 *   downwind at full wind) and `billow`, or its crest leans in over what it surrounds. Its tick carries `setStrength(share)`, which raises or drops it
 *   at once and holds it there, and `setRise(share)`, which stands it to that share of its `height`.
 * - `cloudBank(group, look)`: billows turned to the eye, lit by the sky; `look` is `createCloudBank`'s.
 * - `gatewayVeil(group, { x, y, z, yaw }, look)`: turning mist that fills a round-headed gateway, its threshold there and facing `yaw`,
 *   brighter by day; `look` is `createPortalVeil`'s.
 *
 * @param {object} world
 * @param {THREE.PerspectiveCamera} world.camera
 * @param {() => number} world.clock - Seconds, for what drifts and twinkles.
 * @param {() => number} world.day - How far it is day, 0 to 1.
 * @param {() => number} world.light - The sky's light, as a share of noon's.
 * @param {THREE.Color} [world.nightTint] - The colour of the sky's light by night.
 * @param {Function} [world.tfbm] - Tiling fractal Brownian motion, noise in octaves that repeats (`createNoise`), for the storm's curtains.
 * @param {number | null} [world.layer=null] - The layer storms and clouds are drawn on, if it is not every camera that sees them.
 */
export function createRealmAir({ camera, clock, day, light, nightTint, tfbm, layer = null }) {
  function strangeSky(group, { holdDepth = false, ...look } = {}) {
    const sky = createStarSphere({ radius: camera.far * SKY_REACH, parent: group, ...look });
    sky.material.depthWrite = holdDepth;
    return () => sky.update(clock());
  }

  function stormRing(group, { x = 0, z = 0, turn = 0, glow = 0, sweep = Math.PI, ground = () => 0, ...look }) {
    const where = { parent: group, x, z, ground };
    if (turn) {
      const parent = new THREE.Group();
      parent.position.set(x, 0, z);
      parent.rotation.y = turn;
      group.add(parent);
      Object.assign(where, { parent, x: 0, z: 0, ground: turnedGround(ground, { x, z, turn }) });
    }
    const { update, setStrength, setRise } = createStormWall({
      sweep,
      tfbm,
      camera,
      layer,
      nightTintColor: nightTint,
      ambientRatio: () => Math.max(glow, light()),
      endFade: sweep < Math.PI ? ENDS_FADE : 0,
      ...where,
      ...look,
    });
    let strength = 1;
    return Object.assign(() => update(clock(), day(), strength), {
      setStrength(share) {
        strength = share;
        setStrength(share);
      },
      setRise,
    });
  }

  function cloudBank(group, look) {
    const { update } = createCloudBank({ parent: group, nightTintColor: nightTint, ambientRatio: light, layer, ...look });
    return () => update(clock(), day());
  }

  function gatewayVeil(group, { x, y, z, yaw }, look) {
    const { mesh, update } = createPortalVeil(look);
    mesh.position.set(x, y, z);
    mesh.rotation.y = yaw;
    mesh.renderOrder = 6;
    group.add(mesh);
    return () => update(clock(), Math.min(1, VEIL_BY_NIGHT + light()));
  }

  return { strangeSky, stormRing, cloudBank, gatewayVeil };
}
