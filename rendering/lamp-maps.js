// Many towns' lamp maps, of which the surfaces read one: that of the town nearest the viewer, within a span of it and in the land
// the viewer is in. Towns lie kilometres apart, so the map changes hands far from both. Each town's points of light in the
// distance are shown by night while the viewer is near enough to see them.
import * as THREE from 'three';
import { lampTexels } from '../math/lamp-texels.js';
import { createLightPoints } from './light-points.js';
import { onCardOnly } from './textures.js';

/**
 * A lamp map's texels as a texture (red, one byte a texel, mipmapped), its bytes let go once on the card.
 * @param {{ data: Uint8Array, width: number, height: number }} texels - The map (`lampTexels`).
 * @returns {import('three').DataTexture} The texture.
 */
export function lampMapTexture({ data, width, height }) {
  const texture = new THREE.DataTexture(data, width, height, THREE.RedFormat, THREE.UnsignedByteType);
  texture.unpackAlignment = 1;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return onCardOnly(texture);
}

/**
 * The towns' lamp maps, the nearest bound to the surfaces.
 * @param {object} o
 * @param {import('three').Camera} o.camera - The viewer.
 * @param {{ value: any }} o.map - The uniform the bound map's texture is set on (null when none is near).
 * @param {{ value: { set: Function } }} o.rect - The uniform of its frame (`[x0, z0, 1 / width, 1 / depth]`; zeros when none).
 * @param {{ value: number }} o.night - How dark it is: the points of light are shown while it is above 0.
 * @param {() => string} o.land - The land the viewer is in.
 * @param {number} [o.span] - Metres from a town's middle within which its map is read (2500).
 * @param {number} [o.lastLight] - Metres beyond a town's points of light at which they are no longer shown (4200).
 * @returns {{ add: Function, bindNearest: () => void, count: () => number }} `add({ land, x, z, texture, rect, points })`: a town of
 * `land` whose middle is (x, z), its map's texture and frame, and its points of light (an object with a bounding sphere);
 * `bindNearest()`, each time the view is fitted.
 */
export function createNearestLampMaps({ camera, map, rect, night, land, span = 2500, lastLight = 4200 }) {
  const maps = [];
  let bound = null;
  function add({ land: of, x, z, texture, rect: frame, points }) {
    const { center, radius } = points.geometry.boundingSphere;
    maps.push({ land: of, x, z, points, reach: radius + Math.hypot(center.x - x, center.z - z), texture, rect: frame });
  }
  function bindNearest() {
    let best = null,
      bestD = span;
    for (let i = 0; i < maps.length; i++) {
      const m = maps[i],
        d = Math.hypot(camera.position.x - m.x, camera.position.z - m.z);
      m.points.visible = night.value > 0 && d < lastLight + m.reach;
      if (m.land === land() && d < bestD) {
        best = m;
        bestD = d;
      }
    }
    if (best === bound) return;
    bound = best;
    map.value = best ? best.texture : null;
    if (best) rect.value.set(...best.rect);
    else rect.value.set(0, 0, 0, 0);
  }
  return { add, bindNearest, count: () => maps.length };
}

/**
 * Registers per-city baked lamp-light texel maps and depth-tested distant point batches, binding the nearest city's map
 * to shared surface uniforms when the viewer approaches.
 * @param {object} options
 * @param {THREE.Camera} options.camera - Viewer camera.
 * @param {{ value: any }} options.map - Surface shader lamp-map texture uniform.
 * @param {{ value: { set: Function } }} options.rect - Surface shader lamp-map bounds uniform.
 * @param {{ value: number }} options.night - Night intensity uniform (`0..1`).
 * @param {() => string} options.land - Active land/space id accessor.
 * @param {{ value: number }} options.pointScale - Pixel scale uniform for `createLightPoints`.
 * @param {{ uniform: { value: THREE.Color }, color: [number, number, number] }} [options.tint] - Optional surface lamp-colour uniform set once on first registration.
 * @param {(fn: () => void) => void} [options.watch] - Optional callback registered once with `bindNearest` when the first city is added.
 * @param {number} [options.texel=1.5] - Metres per texel of each city's lamp map.
 * @param {number} [options.reach=8] - Metres each lamp's wall light reaches.
 * @param {number} [options.strength=1] - Peak lamp-map value at a lamp.
 * @param {number} [options.span=2500] - Metres from a city's centre within which its lamp map is bound.
 * @param {number} [options.lastLight=4200] - Metres beyond which distant city point lights fade out and hide.
 * @param {THREE.Color | [number, number, number] | number} [options.pointColor=0xffd28a] - Distant point light colour.
 * @param {object} [options.pointOptions] - Extra options forwarded to `createLightPoints`.
 * @param {number} [options.renderOrder=8] - Render order of the distant point batch.
 * @param {string} [options.name='Distant city lanterns and windows'] - Object name for the distant point batch.
 * @returns {{
 *   addCity: (space: { id: string, group: THREE.Object3D }, x: number, z: number, data: { lamps: number[], lights: Float32Array }) => THREE.Object3D | null,
 *   bindNearest: () => void,
 *   count: () => number,
 * }} City lamplight registry.
 */
export function createCityLamplight({
  camera,
  map,
  rect,
  night,
  land,
  pointScale,
  tint = null,
  watch = null,
  texel = 1.5,
  reach = 8,
  strength = 1,
  span = 2500,
  lastLight = 4200,
  pointColor = 0xffd28a,
  pointOptions = {},
  renderOrder = 8,
  name = 'Distant city lanterns and windows',
}) {
  const maps = createNearestLampMaps({ camera, map, rect, night, land, span, lastLight });

  function addCity(sp, x, z, { lamps, lights }) {
    if (!lamps.length) return null;
    const texels = lampTexels(lamps, { texel, reach, strength });
    const texture = lampMapTexture(texels);
    if (!maps.count()) {
      if (tint) tint.uniform.value.setRGB(...tint.color);
      if (watch) watch(maps.bindNearest);
    }
    const color =
      pointColor instanceof THREE.Color
        ? pointColor.clone()
        : Array.isArray(pointColor)
          ? new THREE.Color().setRGB(...pointColor)
          : new THREE.Color(pointColor);
    const points = createLightPoints({
      positions: lights,
      color,
      intensity: night,
      pointScale,
      emitterDiameter: 0,
      haloDiameter: 3.8,
      minPixels: 6,
      distantGain: 2.8,
      fadeIn: [48, 160],
      fadeOut: [1600, lastLight],
      ...pointOptions,
    });
    points.name = name;
    points.renderOrder = renderOrder;
    sp.group.add(points);
    maps.add({ land: sp.id, x, z, points, texture, rect: texels.rect });
    return points;
  }

  return { addCity, bindNearest: maps.bindNearest, count: maps.count };
}
