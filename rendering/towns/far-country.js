/**
 * The country round a place, seen and never walked: its hills, fields, woods, quarters and lamps out to the horizon and the mountains behind it, as the workers build them from what is told
 * of it (`farCountryJobs`, geometry/towns/far-country.js). It comes after the first picture and out of the haze, the near parts first. What it is made of is drawn by `paintedLand`, `createFarHouses`,
 * `createFarCrowns` and `createLightPoints`, any of which a world may use alone.
 *
 * ```js
 * const country = createFarCountry({ parent: world.worldGroup, workers: world.workers, uniforms: { uNight, uAwake }, renderer: world.renderer, camera: world.camera });
 * world.levels.follow({ houses: true }, country.setLevel);
 * // every frame:
 * country.update(seconds);
 * ```
 *
 * @level world
 * @need a real country round a world, out to the horizon
 * @module
 */
import * as THREE from 'three';
import { perspectivePointScale } from '../gpu/viewport.js';
import { createLightPoints } from '../light/light-points.js';
import { createFarCrowns } from '../plants/far-crowns.js';
import { createFarHouses } from './far-houses.js';
import { horizonHills, paintedLand } from '../land/painted-land.js';

const LAMP = 0xffb877; // sodium lamps and warm LEDs, seen together

/**
 * @param {object} o
 * @param {THREE.Object3D} o.parent
 * @param {{ run: (job: string, input: object) => Promise<object> }} o.workers The world's, whose script has `farCountryJobs` among its jobs.
 * @param {{ uNight: { value: number }, uAwake: { value: THREE.Vector2 } }} o.uniforms Shared with whoever turns the hours: 0 by day to 1 at night, and the share of the homes and of the works whose lamps burn.
 * @param {THREE.WebGLRenderer} o.renderer @param {THREE.PerspectiveCamera} o.camera How large a lamp is drawn follows from them.
 * @param {number} [o.size=2048] Dots of the side of the ground's picture; 1024 for a phone.
 * @param {number} [o.shares=4] In how many parts the workers paint it.
 * @param {number} [o.fade=2.5] Seconds in which it comes out of the haze.
 * @returns {{ group: THREE.Group, ready: Promise<void>, setLevel: (level: { reach?: number }) => void, update: (seconds: number) => void, dispose: () => void }} `ready` is kept when all of it is there. `setLevel`: at a `reach` under 1
 *   the small houses past the last of the country's `tiers` go, under 0.6 the trees there and the lamps too.
 */
export function createFarCountry({ parent, workers, uniforms: { uNight, uAwake }, renderer, camera, size = 2048, shares = 4, fade = 2.5 }) {
  const group = new THREE.Group(),
    uShown = { value: 0 },
    uGlow = { value: 0 },
    pointScale = { value: 0 },
    ask = (part, more) => workers.run('far country', { part, ...more }),
    houses = createFarHouses({ parent: group, uniforms: { uNight, uAwake, uShown } }),
    crowns = createFarCrowns({ parent: group, uniforms: { uShown } }),
    parts = [houses, crowns];
  let reach = 1,
    lamps = null,
    stands = false,
    gone = false;
  group.name = 'far country';
  parent.add(group);

  function drop() {
    for (const [{ group: of }, least] of [
      [houses, 0.8],
      [crowns, 0.6],
    ])
      for (const mesh of of.children) mesh.visible = reach >= least || mesh.name.startsWith('0');
    if (lamps) lamps.visible = reach >= 0.6;
  }

  async function land() {
    const rows = Array.from({ length: shares + 1 }, (_, i) => Math.round((i / shares) * size)),
      [net, hills, ...strips] = await Promise.all([
        ask('land'),
        ask('crests'),
        ...rows.slice(1).map((to, i) => ask('picture', { size, from: rows[i], to })),
      ]);
    if (gone) return;
    const dots = new Uint8Array(size * size * 4);
    strips.forEach((strip, i) => dots.set(strip.dots, rows[i] * size * 4));
    const painted = paintedLand({ ...net, dots, size, uniforms: { uNight, uShown } });
    group.add(painted.mesh);
    parts.push(painted);
    if (!hills.index.length) return;
    const horizon = horizonHills({ ...hills, uniforms: { uShown } });
    group.add(horizon.mesh);
    parts.push(horizon);
  }

  const ready = Promise.all([
    land(),
    ask('houses').then(built => gone || houses.add(built)),
    ask('woods').then(({ files }) => gone || files.forEach(crowns.add)),
    ask('lamps').then(({ positions }) => {
      if (gone || !positions.length) return;
      lamps = createLightPoints({ positions, color: new THREE.Color(LAMP), intensity: uGlow, pointScale, emitterDiameter: 0.5, haloDiameter: 7, minPixels: 1.6, fadeOut: [5000, 10000] }); // prettier-ignore
      group.add(lamps);
    }),
  ]).then(() => {
    drop();
    stands = true;
  });

  return {
    group,
    ready,
    setLevel({ reach: to = 1 }) {
      reach = to;
      drop();
    },
    update(seconds) {
      if (stands && uShown.value < 1) uShown.value = Math.min(1, uShown.value + seconds / fade);
      uGlow.value = uNight.value * uShown.value;
      if (lamps) lamps.visible = uGlow.value > 0.01 && reach >= 0.6;
      pointScale.value = perspectivePointScale(renderer.domElement.height, camera.fov);
      group.visible = stands;
    },
    dispose() {
      gone = true;
      for (const part of parts) part.dispose();
      lamps?.geometry.dispose();
      lamps?.material.dispose();
      group.removeFromParent();
    },
  };
}
