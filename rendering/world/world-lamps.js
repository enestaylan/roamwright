/**
 * The street lamps of a small world: posts along its roads, or where its author wants them, that are lit at dusk and light the ground, the
 * houses and the people about them. Their light lies in one small picture of the ground that all these read, so ten lamps cost what one does.
 *
 * ```js
 * const lamps = standWorldLamps({ parent: worldGroup, camera, renderer, roads, groundAt, homes });
 * lamps.shineOn(worldGroup); // once all stands there, before it is first drawn
 * lamps.update(1 / 60, 1 - sky.env.day); // each frame
 * // the light alone, for lanterns that hang on the houses (`planDoorLanterns`)
 * standWorldLamps({ parent: worldGroup, camera, renderer, groundAt, list: [{ x: 4, z: 2, up: 2 }], posts: false, reach: 8, light: 2.5 });
 * ```
 *
 * @level place
 * @need street lamps at night, whose light falls on what is about them
 * @cost three draws and the points of light, however many lamps; one read of a texture for each point of a lit surface
 * @module
 */
import * as THREE from 'three';
import { createUnitShapes } from '../../geometry/builder/primitives.js';
import { nearestOnRoads } from '../../geometry/towns/home-rows.js';
import { spacedCurve } from '../../math/plane/curve.js';
import { lampTexels } from '../../math/light/lamp-texels.js';
import { checkWholeRows } from '../../runtime/kinds/check-rows.js';
import { ANY_WORLD, lampsAt, putUnderLamps } from '../light/lamp-light.js';
import { lampMapTexture } from '../light/lamp-maps.js';
import { createLightPoints } from '../light/light-points.js';
import { createStreetLamps } from '../towns/street-lamps.js';
import { ROAD_WIDTH } from './world-land.js';

/** What a lamp's row holds. */
export const LAMP_FIELDS = Object.freeze({
  x: 'number', // where its post stands, metres
  z: 'number', // north is -z
  'up?': 'number', // how high over the ground its flame is, metres; as high as the posts are unless told
  'yaw?': 'number', // for one that hangs on a wall (`planDoorLanterns`): the way that looks, radians from +z towards +x,
  'out?': 'number', // and how far before it the flame is, metres
  'reach?': 'number', // metres its light goes, where that is not as far as the others'
});

const HANGS = 3.5, // metres over the foot of its post: the flame of `createStreetLamps`
  BESIDE = 0.7, // metres from a road's edge
  CLEAR = 1, // and from a house
  POST = 0.15, // half as wide as the post is solid
  TEXEL = 0.75, // metres
  EVENING = 0x223344; // what the panes mirror

// Along each road in turn on its one side and its other, off the other roads and the houses.
function alongRoads({ roads, homes, every }) {
  const lamps = [];
  for (const { line, width = ROAD_WIDTH } of roads) {
    const way = spacedCurve(line, 1),
      out = width / 2 + BESIDE,
      count = Math.max(1, Math.round(way.length / every));
    for (let i = 0; i < count; i++) {
      const at = Math.min(way.length - 2, Math.round(((i + 0.5) * way.length) / count)),
        [ax, az] = way[at],
        [bx, bz] = way[at + 1],
        long = Math.hypot(bx - ax, bz - az) || 1,
        side = i % 2 ? out : -out,
        x = ax - ((bz - az) / long) * side,
        z = az + ((bx - ax) / long) * side,
        isInRoad = roads.some(road => nearestOnRoads([road], x, z).away < (road.width ?? ROAD_WIDTH) / 2 + BESIDE / 2);
      if (!isInRoad && !homes.some(home => Math.hypot(home.x - x, home.z - z) < Math.min(home.w, home.d) / 2 + CLEAR)) lamps.push({ x, z });
    }
  }
  return lamps;
}

/**
 * @param {object} options
 * @param {THREE.Object3D} options.parent What the posts join.
 * @param {THREE.PerspectiveCamera} options.camera
 * @param {THREE.WebGLRenderer} options.renderer
 * @param {(x: number, z: number) => number} options.groundAt The ground's height, metres.
 * @param {{ x: number, z: number }[]} [options.list] Where they stand: rows of {@link LAMP_FIELDS}. Along the roads unless given.
 * @param {{ line: number[][], width?: number }[]} [options.roads=[]]
 * @param {{ x: number, z: number, w: number, d: number }[]} [options.homes=[]] Houses (`planHomes`) none stands in.
 * @param {number} [options.every=22] Metres of road from one to the next, on its two sides in turn.
 * @param {number} [options.color=0xffb469] Of their light, sRGB hex.
 * @param {number} [options.light=5] How brightly the ground is lit under one.
 * @param {number} [options.reach=15] Metres its light goes.
 * @param {boolean} [options.posts=true] Whether a lamp on a post stands there; else its light alone, for a lantern or a torch of its own that hangs there.
 * @param {number} [options.halo=2.4] How broad the glow about such a light is, metres.
 * @param {{ post: number, burner: number }} [options.iron] The colors of the posts and the burners.
 * @returns {{ lamps: { x: number, y: number, z: number }[], outlines: { points: number[][], y0: number, y1: number }[], under: (material:
 *   THREE.Material) => THREE.Material, shineOn: (root: THREE.Object3D) => void, update: (seconds: number, darkness: number) => void, dispose: () => void }}
 *   `lamps`: where the flames are; `outlines`: the posts, for `addHouses`; `under` lets a material take their light before it is first drawn,
 *   and `shineOn` all lit materials below an object; `update` is told how dark it is, 0 by day to 1.
 * @throws {TypeError} In one line, for a row that is wrong and for lamps along roads that are not there.
 */
export function standWorldLamps({
  parent,
  camera,
  renderer,
  groundAt,
  list,
  roads = [],
  homes = [],
  every = 22,
  color = 0xffb469,
  light = 5,
  reach = 15,
  posts = true,
  halo = 2.4,
  iron,
}) {
  if (!list && !roads.length)
    throw new TypeError('standWorldLamps: lamps stand along roads, and there are none: give roads, or a list of x and z');
  const places = list ? checkWholeRows('standWorldLamps', 'lamps', list, LAMP_FIELDS) : alongRoads({ roads, homes, every }),
    lamps = places.map(({ x, z, up = HANGS }) => ({ x, y: groundAt(x, z) + up, z })),
    flame = new THREE.Color(color),
    night = { value: 0 },
    time = { value: 0 },
    pointScale = { value: 600 },
    done = new WeakSet();
  if (!lamps.length) return { lamps, outlines: [], under: material => material, shineOn() {}, update() {}, dispose() {} };

  const { rect, rise, ...texels } = lampTexels(
      lamps.flatMap(({ x, z }) => [x, z]),
      { texel: TEXEL, heights: lamps.map(({ y }) => y), reaches: places.map(place => place.reach ?? reach) },
    ),
    uniforms = {
      uNight: night,
      uLampMap: { value: lampMapTexture(texels) },
      uLampRect: { value: new THREE.Vector4(...rect) },
      uLampColour: { value: new THREE.Vector3(flame.r, flame.g, flame.b).multiplyScalar(light) },
      uLampRise: { value: new THREE.Vector2(...rise) },
    },
    drawn = !posts
      ? flamesAlone()
      : createStreetLamps({
          lamps,
          color: flame,
          uniforms: { night, time, sky: { value: new THREE.Color(EVENING) } },
          pointScale,
          shapes: createUnitShapes(),
          postMaterial: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }),
          ...(iron && { iron }),
        });
  parent.add(...Object.values(drawn));

  function flamesAlone() {
    const points = createLightPoints({
      positions: new Float32Array(lamps.flatMap(({ x, y, z }) => [x, y, z])),
      seeds: Float32Array.from(lamps, (_, i) => (i * 0.618034) % 1),
      ...{ color: flame, intensity: night, time, pointScale, emitterDiameter: 0.1, haloDiameter: halo, variation: 0.12, distantGain: 3 },
    });
    points.renderOrder = 8;
    return { points };
  }

  function under(material) {
    if (material.isMeshStandardMaterial && !done.has(material)) {
      done.add(material);
      putUnderLamps(material, uniforms, ANY_WORLD);
    }
    return material;
  }
  return {
    lamps,
    outlines: (posts ? lamps : []).map(({ x, y, z }) => ({
      points: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([across, out]) => [x + across * POST, z + out * POST]), // prettier-ignore
      y0: y - HANGS,
      y1: y,
    })),
    under,
    shineOn(root) {
      root.traverse(({ material }) => {
        if (Array.isArray(material)) material.forEach(under);
        else if (material) under(material);
      });
    },
    update(seconds, darkness) {
      time.value += seconds;
      night.value = lampsAt(darkness);
      pointScale.value = renderer.domElement.height / (2 * Math.tan((camera.fov * Math.PI) / 360));
    },
    dispose() {
      uniforms.uLampMap.value.dispose();
    },
  };
}
