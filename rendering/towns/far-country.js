/**
 * The country round a place, seen and never walked: its hills, fields, woods, quarters, traffic and lamps out to the horizon and the mountains behind it, as the workers build them from what is told
 * of it (`farCountryJobs`, geometry/towns/far-country.js). It comes after the first picture and out of the haze, the near parts first. What it is made of is drawn by `paintedLand`, `createFarHouses`,
 * `createFarCrowns`, `createFarTrees` and `createLightPoints`, any of which a world may use alone.
 *
 * ```js
 * // these jobs belong in the script of the world's workers; here they are done where the page is
 * const jobs = farCountryJobs(() => ({ hole: { x0: -600, z0: -600, x1: 600, z1: 600 }, reach: 5000, heightAt: x => Math.sin(x / 900) * 40 })),
 *   workers = { run: async (job, input) => jobs[job](input) },
 *   uniforms = { uNight: { value: 0 }, uAwake: { value: new THREE.Vector2(0.6, 0.2) } },
 *   country = createFarCountry({ parent: worldGroup, workers, uniforms, renderer, camera, size: 256, localTrees: new Float32Array([3, 0, 5, 1, 0.4]), treeRoom: 2 });
 * world.farLand = country; // for `createWorld`: a lookout and the names beyond it wait until the country stands
 * country.setLevel({ reach: 0.7 }); // `world.followLevel({ houses: true }, country.setLevel)`
 * country.update(1 / 60); // every frame
 * ```
 *
 * @level world
 * @need a real country round a world, out to the horizon
 * @module
 */
import * as THREE from 'three';
import { farGroundOf } from '../../geometry/land/ring-land.js';
import { TREE_NUMBERS } from '../../geometry/maps/map-woods.js';
import { letGo } from '../../math/numbers/array-room.js';
import { overFrames } from '../../runtime/frames/in-steps.js';
import { perspectivePointScale } from '../gpu/viewport.js';
import { createLightPoints } from '../light/light-points.js';
import { createFarCrowns } from '../plants/far-crowns.js';
import { farTreesWork } from '../plants/far-trees.js';
import { createFarHouses } from './far-houses.js';
import { createFarTraffic } from './far-traffic.js';
import { horizonHills, paintedLand } from '../land/painted-land.js';

const LAMP = 0xffb877, // sodium lamps and warm LEDs, seen together
  PLAIN = 0.7; // how far it has come out of the haze when one can tell what stands there

/**
 * @param {object} o
 * @param {THREE.Object3D} o.parent
 * @param {{ run: (job: string, input: object, transfer?: ArrayBuffer[]) => Promise<object>, pooled?: () => boolean }} o.workers The world's, whose script has `farCountryJobs` among its jobs.
 * @param {{ uNight: { value: number }, uAwake: { value: THREE.Vector2 } }} o.uniforms Shared with whoever turns the hours: 0 by day to 1 at night, and the share of the homes and of the works whose lamps burn.
 * @param {THREE.WebGLRenderer} o.renderer @param {THREE.PerspectiveCamera} o.camera How large a lamp is drawn follows from them.
 * @param {{ conifers: string[], leafy: string[], tint?: number[] } | null} [o.trees=null] Kinds of trees (`growKind`), as often in the list as they are common: of those within the first of the country's `tiers` the
 *   workers then take pictures, which hold from nearer than plain crowns. Their script needs `worldJobs` for it.
 * @param {Float32Array} [o.localTrees] The five numbers per tree from `mapTrees`. Only trunk positions travel to the woods worker, after the near land is ready.
 * @param {number} [o.treeRoom=2] Minimum separation from a local trunk, metres. Trees farther away keep their positions and appearance.
 * @param {number} [o.size=2048] Dots of the side of the ground's picture; 1024 for a phone.
 * @param {number} [o.shares=4] In how many parts the workers paint it.
 * @param {Promise<unknown> | null} [o.after=null] What the workers are to finish first: the place itself, which nobody shall wait for longer.
 * @param {number} [o.fade=2.5] Seconds in which it comes out of the haze.
 * @returns {{ group: THREE.Group, ready: Promise<void>, setLevel: (level: { reach?: number }) => void, update: (seconds: number) => void, stands: () => boolean, heightAt: (x: number, z: number) => number | null, beforeView: (opening?: boolean) => Promise<void> | null, dispose: () => void }} `ready` is kept when all of it is there.
 *   `heightAt(x, z)` reads the relief for distant names, null on local ground or before the land arrives.
 *   `beforeView()` waits until the country has faded in, null when already clear. With `true` the title still covers the view and the next frame can show the country in full. `setLevel`: at a `reach` under 1
 *   the small houses past the last of the country's `tiers` go, under 0.6 the trees there, the lamps and the traffic too.
 */
export function createFarCountry({
  parent,
  workers,
  uniforms: { uNight, uAwake },
  renderer,
  camera,
  trees = null,
  localTrees,
  treeRoom = 2,
  size = 2048,
  shares = 4,
  fade = 2.5,
  after = null,
}) {
  const group = new THREE.Group(),
    uShown = { value: 0 },
    uGlow = { value: 0 },
    pointScale = { value: 0 },
    ask = (part, more) => Promise.resolve(after).then(() => workers.run('far country', { part, ...more })),
    houses = createFarHouses({ parent: group, uniforms: { uNight, uAwake, uShown } }),
    crowns = createFarCrowns({ parent: group, uniforms: { uShown } }),
    parts = [houses, crowns],
    crests = ask('crests');
  let reach = 1,
    lamps = null,
    traffic = null,
    farGround = null,
    finishFade = null,
    fadeDone = null,
    stands = false,
    gone = false;
  group.name = 'far country';
  parent.add(group);

  // The names of the files begin with their ring: the last of them goes first.
  function drop() {
    const rings = [houses, crowns].flatMap(({ group: { children } }) => children.map(({ name }) => name.split('/')[0])),
      last = rings.reduce((most, ring) => (ring > most ? ring : most), '1');
    for (const [{ group: of }, least] of [
      [houses, 0.8],
      [crowns, 0.6],
    ])
      for (const mesh of of.children) mesh.visible = reach >= least || mesh.name < last;
    if (lamps) lamps.visible = reach >= 0.6;
    if (traffic) traffic.group.visible = reach >= 0.6;
  }

  // Gives what hangs there the air of the country. What comes late is linked before it is shown, so each part gets it in the turn in which it is hung: later, all would be linked
  // once more, in the draw that first shows them.
  async function giveAir() {
    const { scatter } = (await crests).horizon;
    if (!scatter || gone) return;
    const gain = `vec3(${scatter.map(channel => channel.toFixed(4)).join(',')})`;
    group.traverse(({ material }) => {
      if (material?.fog && !material.defines?.HAZE_SCATTER) material.defines = { ...material.defines, HAZE_SCATTER: gain };
    });
  }

  async function withAir(part, hang) {
    const [built] = await Promise.all([ask(part), crests]);
    await overFrames(
      (function* () {
        if (gone) return;
        hang(built);
        giveAir();
      })(),
    );
  }

  async function land() {
    const rows = Array.from({ length: shares + 1 }, (_, i) => Math.round((i / shares) * size)),
      [net, hills, ...strips] = await Promise.all([
        ask('land'),
        crests,
        ...rows.slice(1).map((to, i) => ask('picture', { size, from: rows[i], to })),
      ]);
    if (gone) return;
    farGround = farGroundOf(net.relief);
    const dots = new Uint8Array(size * size * 4);
    strips.forEach((strip, i) => {
      dots.set(strip.dots, rows[i] * size * 4);
      letGo(strip.dots);
    });
    const painted = paintedLand({ ...net, dots, size, uniforms: { uNight, uShown } });
    group.add(painted.mesh);
    parts.push(painted);
    if (hills.index.length) {
      const horizon = horizonHills({ ...hills, ...hills.horizon, uniforms: { uShown } });
      group.add(horizon.mesh);
      parts.push(horizon);
    }
    giveAir();
    await overFrames(painted.sending(renderer));
  }

  async function distantTrees() {
    await after;
    if (!localTrees?.length) return workers.run('far country', { part: 'woods' });
    // The visitor still needs the original trees for arrivals. Send only their footprint.
    const trunks = new Float32Array((2 * localTrees.length) / TREE_NUMBERS);
    for (let i = 0, j = 0; i < localTrees.length; i += TREE_NUMBERS) {
      trunks[j++] = localTrees[i];
      trunks[j++] = localTrees[i + 2];
    }
    const input = { part: 'woods', trunks, treeRoom };
    if (!workers.pooled?.()) return workers.run('far country', input);
    try {
      return await workers.run('far country', input, [trunks.buffer]);
    } catch (error) {
      // A broken pool can run the job on the page, but its transferred input is detached.
      if (workers.pooled()) throw error;
      return distantTrees();
    }
  }

  async function woods() {
    const names = trees ? [...new Set([...trees.conifers, ...trees.leafy])] : [],
      [{ files }, ...grown] = await Promise.all([
        distantTrees(),
        ...names.map(name => Promise.resolve(after).then(() => workers.run('grown tree', { name }))),
      ]);
    for (const { near, far } of grown) letGo(...Object.values(near), ...Object.values(far)); // only their pictures are drawn
    if (gone) return;
    await crests;
    await overFrames(planting(files, grown, names));
  }
  function* planting(files, grown, names) {
    const rowsOf = kinds => kinds.map(name => grown[names.indexOf(name)].row),
      pictured = trees && (yield* farTreesWork({ workers, parent: group, conifers: rowsOf(trees.conifers), leafy: rowsOf(trees.leafy), tint: trees.tint, uniforms: { uShown } })); // prettier-ignore
    if (gone) return pictured?.dispose();
    if (pictured) parts.push(pictured);
    for (const file of files) {
      yield;
      if (gone) return;
      (pictured && file.file.startsWith('0/') ? pictured : crowns).add(file);
      giveAir();
    }
  }

  const ready = Promise.all([
    land(),
    woods(),
    withAir('houses', built => houses.add(built)),
    withAir('lamps', ({ positions }) => {
      if (!positions.length) return;
      lamps = createLightPoints({ positions, color: new THREE.Color(LAMP), intensity: uGlow, pointScale, emitterDiameter: 0.5, haloDiameter: 7, minPixels: 1.6, fadeOut: [5000, 10000] }); // prettier-ignore
      group.add(lamps);
    }),
    withAir('traffic', plan => {
      if (!plan.count) return;
      traffic = createFarTraffic({ parent: group, ...plan, uniforms: { uNight, uShown }, pointScale });
      parts.push(traffic);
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
    heightAt: (x, z) => farGround?.(x, z) ?? null,
    stands: () => uShown.value > PLAIN,
    beforeView(opening = false) {
      if (uShown.value === 1) return null;
      // Only behind the title can we skip the transition. In flight the old view stays in sight during travel.
      if (opening)
        return ready.then(() => {
          uShown.value = 1;
        });
      return (fadeDone ??= ready.then(() => (uShown.value === 1 ? undefined : new Promise(resolve => (finishFade = resolve)))));
    },
    update(seconds) {
      if (stands && uShown.value < 1) uShown.value = Math.min(1, uShown.value + seconds / fade);
      if (finishFade && uShown.value === 1) {
        finishFade();
        finishFade = null;
      }
      uGlow.value = uNight.value * uShown.value;
      if (lamps) lamps.visible = uGlow.value > 0.01 && reach >= 0.6;
      pointScale.value = perspectivePointScale(renderer.domElement.height, camera.fov);
      traffic?.update(seconds);
      group.visible = stands;
    },
    dispose() {
      gone = true;
      farGround = null;
      for (const part of parts) part.dispose();
      lamps?.geometry.dispose();
      lamps?.material.dispose();
      group.removeFromParent();
    },
  };
}
