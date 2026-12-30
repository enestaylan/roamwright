/**
 * A city that goes on to the horizon round the quarter one walks in: its streets on their grid, with cars, crossings and trees that read from the air, its rivers and its
 * park where they lie, and its houses in their thousands. All of it is one ground and a few meshes, for whoever looks from a roof or flies.
 *
 * ```js
 * import { createCityHorizon } from 'roamwright/rendering/towns/city-horizon.js';
 * import { cityGlassUniforms } from 'roamwright/rendering/towns/city-glass.js';
 * import { cityUniforms } from 'roamwright/rendering/towns/city-material.js';
 * import { planSkyline } from 'roamwright/geometry/towns/skyline.js';
 *
 * const grid = { x: 0, z: 0, turn: 0.5, block: [240, 60], streets: [28, 20] },
 *   river = [[-1500, -6000], [-1500, 6000], [-2800, 6000], [-2800, -6000]],
 *   horizon = createCityHorizon({
 *     parent: worldGroup, glassUniforms: cityGlassUniforms(cityUniforms(), null), grid, own: [-268, 268, -300, 320], water: [river],
 *     houses: planSkyline({ ...grid, seed: 3, inner: 900, reach: 3600, isFree: (x, z) => x > -1450 }),
 *   });
 * horizon.update(seconds, camera.position.y); // once a frame
 * ```
 *
 * @level place
 * @need a city to the horizon, seen from the air: streets, cars, rivers, a park and thousands of houses
 * @module
 */
import * as THREE from 'three';
import { CityFaces } from '../../geometry/builder/city-surface.js';
import { buildPlainHouse } from '../../geometry/towns/city-plain.js';
import { insidePolygon } from '../../math/plane/polygon.js';
import { createBreather } from '../../runtime/loading/lazy-sets.js';
import { createCityGlass } from './city-glass.js';
import { horizonColour, horizonDeclarations } from './city-horizon-shader.js';
import { createCityMaterial } from './city-material.js';
import { cityMesh } from './city-mesh.js';
import { layTownShade, sunShadeRead } from './city-sun-shade-read.js';
import { createProjectedMaterial, projectedVaryings } from '../materials/surface-projection.js';
import { onCardOnly } from '../gpu/textures.js';
import { isInReach } from '../../math/numbers/kept-in-reach.js';

const TEXELS = 320, // a side of the map of rivers and parks
  SPAN = 260, // metres from the least to the most that a texel of it tells of the way to a shore
  SECTORS = 8, // the houses are so many meshes about the middle, so that those behind the eye are not drawn
  NEARER = 1700, // metres: farther off a low house is hidden from the street by those before it
  TALL = 110, // metres: a house as high as that is seen over them
  OVER_ROOFS = 22, // metres: the height of an eye that sees the low ones too
  WHOLE = 1e5; // metres: inside, where there is no shore

// How far a place lies inside the nearest of some outlines, metres; below nought outside all.
function depthIn(outlines, x, z) {
  let nearest = Infinity,
    inside = false;
  for (const points of outlines) {
    if (!inside && insidePolygon(points, x, z)) inside = true;
    for (let i = 0; i < points.length; i++) {
      const [ax, az] = points[i],
        [bx, bz] = points[(i + 1) % points.length],
        [dx, dz] = [bx - ax, bz - az],
        t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      nearest = Math.min(nearest, Math.hypot(ax + dx * t - x, az + dz * t - z));
    }
  }
  return inside ? nearest : -nearest;
}

function areaMap(channels, [cx, cz], reach) {
  const data = new Uint8Array(TEXELS * TEXELS * 4);
  for (let j = 0; j < TEXELS; j++)
    for (let i = 0; i < TEXELS; i++) {
      const [x, z] = [cx + ((i + 0.5) / TEXELS - 0.5) * 2 * reach, cz + ((j + 0.5) / TEXELS - 0.5) * 2 * reach];
      channels.forEach((outlines, channel) => {
        const deep = outlines ? depthIn(outlines, x, z) : WHOLE;
        data[(j * TEXELS + i) * 4 + channel] = Math.max(0, Math.min(255, Math.round((deep / SPAN + 0.5) * 255)));
      });
    }
  const map = new THREE.DataTexture(data, TEXELS, TEXELS);
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return onCardOnly(map);
}

/**
 * @param {object} o
 * @param {THREE.Object3D} o.parent What it joins.
 * @param {object} o.glassUniforms What the town's windows share (`cityGlassUniforms`), with its hour, its lamps and its sky.
 * @param {{ x?: number, z?: number, turn?: number, block: number[], streets: number[] }} o.grid The grid of its streets, as `planSkyline` takes it, metres.
 * @param {number[]} [o.own] The stretch of the grid with ground of its own, `[along0, along1, across0, across1]` metres from its crossing: nothing is laid there.
 * @param {number} [o.reach=6400] How far the ground goes out, metres.
 * @param {number} [o.y=0] The height of its streets.
 * @param {number[][][]} [o.water=[]] Rivers, a harbour: outlines `[x, z]`. @param {number[][][]} [o.parks=[]] Woods and lawns.
 * @param {number[][][] | null} [o.city=null] Where the grid of blocks lies; all round if not given. Elsewhere, on the far banks, low houses stand close together.
 * @param {import('../../geometry/towns/city-building.js').HouseSpec[]} [o.houses=[]] Its houses, each a few faces; they are built over the frames after the first picture.
 * @param {() => Promise<void>} [o.breathe] Waited for between two houses, so that the page goes on.
 * @returns {{ ground: THREE.Mesh, ready: Promise<void>, update: (seconds: number, eye?: number) => void, dispose: () => void }} `ready` once all its houses stand; `update` moves its
 *   cars, and told the height of the eye, metres, leaves out by the street what is seen from the roofs alone.
 */
export function createCityHorizon({
  parent,
  glassUniforms,
  grid: { x = 0, z = 0, turn = 0, block, streets },
  own = [0, 0, 0, 0],
  reach = 6400,
  y = 0,
  water = [],
  parks = [],
  city = null,
  houses = [],
  breathe = createBreather(),
}) {
  const uniforms = {
      ...glassUniforms,
      uGrid: { value: new THREE.Vector4(x, z, Math.cos(turn), -Math.sin(turn)) },
      uPitch: { value: new THREE.Vector4(...block, ...streets) },
      uOwn: { value: new THREE.Vector4(...own) },
      uAreas: { value: areaMap([water, parks, city], [x, z], reach) },
      uAreaRect: { value: new THREE.Vector4(x - reach, z - reach, 0.5 / reach, 0.5 / reach) },
      uAreaSpan: { value: SPAN },
      uSeconds: { value: 0 },
    },
    // it lies on whatever ground the land has there
    material = createProjectedMaterial(
      { metalness: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -6 },
      {
        cacheKey: 'city-horizon',
        uniforms,
        vertex: {},
        declarations: projectedVaryings + horizonDeclarations + sunShadeRead,
        color: horizonColour,
        finish(shader) {
          shader.fragmentShader = shader.fragmentShader
            .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = groundRough;')
            .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += groundLight;')
            .replace(
              '#include <lights_fragment_end>',
              '#include <lights_fragment_end>\nreflectedLight.indirectSpecular = vec3(0.0); reflectedLight.indirectDiffuse *= groundOpen; ' +
                layTownShade('vL', 'vec3(0.0, 1.0, 0.0)'),
            );
        },
      },
    ),
    ground = new THREE.Mesh(new THREE.PlaneGeometry(reach * 2, reach * 2, 24, 24).rotateX(-Math.PI / 2).translate(x, y, z), material),
    group = new THREE.Group(),
    lows = [], // the meshes that only show to an eye over the near roofs
    [solid, panes] = [createCityMaterial(uniforms), createCityGlass(uniforms, { over: true })];
  ground.receiveShadow = true;
  // its middle is near the eye, but it lies behind all else: drawn last, only what is seen of it is worked out
  ground.renderOrder = 2;
  group.add(ground);
  parent.add(group);

  // The houses of one sector after another, those of each in one mesh of walls and one of fronts.
  async function build() {
    // of each sector first what a walker may see between the near houses, or over them, then the rest
    const sectors = Array.from({ length: SECTORS * 2 }, () => []);
    for (const house of houses) {
      const isLow = house.height < TALL && Math.hypot(house.x - x, house.z - z) > NEARER;
      sectors[(Math.floor((Math.atan2(house.z - z, house.x - x) / (Math.PI * 2) + 1) * SECTORS) % SECTORS) + (isLow ? SECTORS : 0)].push(
        house,
      );
    }
    for (const [number, sector] of sectors.entries()) {
      const [walls, glass] = [new CityFaces(), new CityFaces({ panes: true })];
      for (const house of sector) {
        buildPlainHouse(house, { walls, glass });
        await breathe();
      }
      for (const [faces, stuff] of [
        [walls, solid],
        [glass, panes],
      ]) {
        if (!faces.faces) continue;
        const mesh = cityMesh(faces, stuff);
        mesh.castShadow = false;
        mesh.renderOrder = 1;
        if (number >= SECTORS) lows.push(mesh);
        group.add(mesh);
        await breathe();
      }
    }
  }
  return {
    ground,
    ready: build(),
    update(seconds, eye = Infinity) {
      uniforms.uSeconds.value = seconds;
      for (const mesh of lows) mesh.visible = !isInReach(!mesh.visible, eye, OVER_ROOFS);
    },
    dispose() {
      for (const mesh of group.children) mesh.geometry.dispose();
      for (const one of [material, solid, panes]) one.dispose();
      uniforms.uAreas.value.dispose();
      group.removeFromParent();
    },
  };
}
