/**
 * The water a town of today lies by, a river, a harbour or a lake: one level sheet with the sky and the town mirrored in it, that carries the wakes of
 * the boats on it. The mirror is a second drawing of the town, so it is drawn only for one who stands near the water or high over it.
 *
 * ```js
 * // a harbour before a town: water wherever `isWater` says so, down to the horizon
 * const uniforms = cityUniforms(),
 *   air = createCityAir({ sky, uniforms: cityGlassUniforms(uniforms, null) }),
 *   water = createCityWater({
 *     renderer, scene, camera, group: scene,
 *     rect: { x0: -3000, z0: 0, x1: 3000, z1: 6000 },
 *     isWater: (x, z) => z > 40 + x * 0.1,
 *     reach: { near: 150, over: 60 },
 *   });
 * createCityFerry({ group: scene, uniforms, water, route: { from: { x: 0, z: 60 }, to: { x: 900, z: 900 }, stream: [1, 0], level: 0 } });
 * water.light(air.water); // each frame: the hour, as `createCityAir` keeps it
 * water.draw(seconds);
 * ```
 *
 * @level world
 * @need a harbour, a lake or a river before a town of today, with the town mirrored in it and wakes behind its boats
 * @module
 */

import * as THREE from 'three';
import { createPlanarReflection } from '../mirrors/planar-reflection.js';
import { squaresOver } from '../mirrors/planar-reflection-options.js';
import { seaParameters } from '../water/sea-shaders.js';
import { createWakes } from '../water/wakes.js';
import { createWaterMaterials, REFLECTION_SMEAR, reflectionBendAt, sheetDepths, waterPlane } from '../water/water-material.js';
import { landWater } from '../water/water-variants.js';

const FADES = 1.3; // times its reach, where the mirror has faded out and is drawn no more

/**
 * Lays the water.
 *
 * @param {object} options
 * @param {THREE.WebGLRenderer} options.renderer The renderer.
 * @param {THREE.Scene} options.scene The scene the water mirrors.
 * @param {THREE.Camera} options.camera The viewer's.
 * @param {THREE.Object3D} options.group Where it is added.
 * @param {{ x0: number, z0: number, x1: number, z1: number }} options.rect Its edges, metres; it lies under whatever land there is.
 * @param {number} [options.level=0] How high it stands, metres.
 * @param {number} [options.depth=7] How deep it is, metres: shallow water is clear.
 * @param {number[]} [options.colour=[0.012, 0.022, 0.02]] What light comes back out of it, linear.
 * @param {(x: number, z: number) => boolean} [options.isWater] Whether it lies open at a place, for the mirror to know what can be seen of it; all of it if not given.
 * @param {number} [options.cell=48] The side of the squares the mirror asks that of, metres.
 * @param {{ near: number, over: number }} [options.reach] Who is nearer to open water than `near` metres, or more than `over` over it, sees the town in it; all do if
 *   not given.
 * @param {number} [options.wakes=1] How many boats leave a wake at once, the nearest; each costs every point of water.
 * @param {THREE.WebGLRenderTarget | (() => THREE.WebGLRenderTarget | null)} [options.matchTarget] What the scene itself is drawn into, so that the card need not build its programs
 *   anew for the mirror.
 * @returns {{ mesh: THREE.Mesh, level: number, wakes: ReturnType<typeof createWakes>, light: (hour: { sun: THREE.Vector3, colour: THREE.Color, horizon: number[], zenith:
 *   number[], rain: number }) => void, draw: (seconds: number) => void }} `light` gives the water the hour's sky, `draw` moves it and
 *   draws what it mirrors, once a frame before the scene.
 */
export function createCityWater({
  renderer,
  scene,
  camera,
  group,
  rect: { x0, z0, x1, z1 },
  level = 0,
  depth = 7,
  colour: deepColour = [0.012, 0.022, 0.02],
  isWater = () => true,
  cell = 48,
  reach = null,
  wakes: slots = 1,
  matchTarget = null,
}) {
  const wakes = createWakes({ slots }),
    nowhere = new THREE.Vector4(0.5, 0.5, 0.001, 0.001),
    deep = new THREE.DataTexture(new Uint8Array([255, 0, 0, 255]), 1, 1),
    { waterMat } = createWaterMaterials({
      depthRect: nowhere,
      level,
      seaParameters: seaParameters({ moleCount: 1, quayCount: 1, moleReach: 1, moleWidth: 1 }),
      wakes,
    }),
    { open } = landWater(waterMat, deep, nowhere, level),
    mesh = new THREE.Mesh(
      sheetDepths(waterPlane(x1 - x0, z1 - z0), () => depth),
      open,
    ),
    { uniforms } = open,
    size = new THREE.Vector2();
  // the least corners of the squares where it lies open; one is asked at its middle and its corners, for a shore runs across it
  const all = squaresOver({ x0, x1, z0, z1 }, cell),
    isOpen = (x, z) => isWater(x + cell / 2, z + cell / 2) || [0, 1].some(a => [0, 1].some(b => isWater(x + a * cell, z + b * cell))),
    cells = all.filter((_, i) => isOpen(all[i - (i % 2)], all[i - (i % 2) + 1]));
  const { renderPlane } = createPlanarReflection({
    renderer,
    camera,
    scene,
    drawnSize: () => renderer.getDrawingBufferSize(size).toArray(),
    bendAt: reflectionBendAt,
    smear: REFLECTION_SMEAR,
    // only what the water can show is drawn into its mirror, and nothing while it is out of sight
    waterCells: () => cells,
    cellSize: cell,
    matchTarget,
  });
  deep.needsUpdate = true;
  open.defines = { ...open.defines, FINE_SMEAR: '' };
  uniforms.uDeep.value.setRGB(...deepColour);
  mesh.position.set((x0 + x1) / 2, level, (z0 + z1) / 2);
  mesh.name = 'city-water';
  group.add(mesh);

  // How clearly one sees the town in it from here, 0 to 1.
  function strength() {
    if (!reach) return 1;
    const { x, y, z } = camera.position,
      high = THREE.MathUtils.smoothstep(y - level, reach.over / FADES, reach.over);
    if (high === 1) return 1;
    let nearest = Infinity;
    for (let i = 0; i < cells.length; i += 2)
      nearest = Math.min(nearest, Math.max(Math.abs(cells[i] + cell / 2 - x), Math.abs(cells[i + 1] + cell / 2 - z)));
    return Math.max(high, 1 - THREE.MathUtils.smoothstep(nearest - cell / 2, reach.near, reach.near * FADES));
  }

  let frame = 0,
    last = 0; // seconds
  return {
    mesh,
    level,
    wakes,
    light({ sun, colour, horizon, zenith, rain }) {
      uniforms.uSunDir.value.copy(sun);
      uniforms.uSunCol.value.copy(colour);
      uniforms.uHorizon.value.setRGB(...horizon);
      uniforms.uZenith.value.setRGB(...zenith);
      uniforms.uLum.value = Math.max(0.03, horizon[1]);
      uniforms.uRain.value = rain;
    },
    draw(seconds) {
      uniforms.uTime.value = seconds;
      wakes.updateWakes(seconds - last, camera.position);
      last = seconds;
      mesh.visible = false;
      renderPlane(uniforms, level, strength(), false, frame++);
      mesh.visible = true;
    },
  };
}
