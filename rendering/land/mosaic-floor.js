/**
 * A floor of mosaic that runs to the horizon: square panels of small coloured stones, each with a picture of its own inside a border, set in dark grout. The
 * panels are drawn once on a sheet, and the card picks one of them for each place of the floor, so none repeats beside itself. One panel can be a picture
 * of your own, laid in the same stones; and holes can open in the floor, which is an inch thick over nothing.
 *
 * ```js
 * import { Scene } from 'three';
 * import { createNoise } from 'roamwright/math/numbers/noise.js';
 * import { createHash, mulberry32 } from 'roamwright/math/numbers/random.js';
 * import { createFloorHole, createMosaicFloor } from 'roamwright/rendering/land/mosaic-floor.js';
 *
 * const random = mulberry32(7),
 *   { fbm } = createNoise(createHash(7)),
 *   sheet = { random, noise: fbm, palettes: [['#8a3a2a', '#c8a060', '#2a3a5a', '#d8d0b8']], panels: 2 };
 * new Scene().add(createMosaicFloor({ ...sheet, panel: 8, reach: 400 }), createFloorHole(random));
 * ```
 *
 * @level part
 * @need a floor of mosaic in panels, each with its own picture, without end or for a hall; a picture of my own laid in small stones; a hole broken in a floor
 * @module
 */
import * as THREE from 'three';
import { TAU } from '../../math/numbers/scalar.js';
import { canvasTexture } from '../gpu/textures.js';
import { panelAtlasGLSL } from './landscape-grain.js';

const GROUT = '#2a2622',
  ROUGH = 0.55; // polished by feet

const canvasOf = side => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = side;
  const context = canvas.getContext('2d');
  context.fillStyle = GROUT;
  context.fillRect(0, 0, side, side);
  return { canvas, context };
};

// One stone: its colour a little off the panel's, and set a hair apart from its neighbours.
function lay(context, random, x, y, size, colour) {
  const light = 0.82 + random() * 0.3;
  for (const [style, alpha] of [
    [colour, 1],
    [light > 1 ? '#fff' : '#000', Math.abs(light - 1) * 0.8],
  ]) {
    context.fillStyle = style;
    context.globalAlpha = alpha;
    context.fillRect(x + size * 0.1, y + size * 0.1, size * 0.8, size * 0.8);
  }
  context.globalAlpha = 1;
}

// The picture a panel carries, as a colour for each place from (u, v) in 0 to 1 across it.
function pictureOf(random, noise, palette) {
  const kind = (random() * 4) | 0,
    way = random() * TAU,
    count = 2 + ((random() * 5) | 0),
    seed = (random() * 1e4) | 0,
    pick = at => palette[Math.floor(at) % palette.length];
  return [
    (u, v) => pick(Math.hypot(u - 0.5, v - 0.5) * count * 2), // rings
    (u, v) => pick((Math.cos(way) * u + Math.sin(way) * v) * count * 2 + palette.length * 4), // bands
    (u, v) => pick((Math.atan2(v - 0.5, u - 0.5) / TAU + 0.5) * count * 2), // a wheel
    (u, v) => pick(noise(u * 3, v * 3, 3, seed) * palette.length * 1.3), // a field, like a land seen from high up
  ][kind];
}

/**
 * A picture of your own in stones.
 *
 * @param {(u: number, v: number) => string} colourAt The colour, as CSS has it, at a place across it, 0 to 1 each way.
 * @param {{ random: () => number, pixels?: number, stone?: number }} options How large the picture and a stone of it are, in pixels.
 * @returns {HTMLCanvasElement}
 */
export function drawInStones(colourAt, { random, pixels = 512, stone = 4.5 }) {
  const { canvas, context } = canvasOf(pixels);
  for (let x = stone; x < pixels - stone; x += stone)
    for (let y = stone; y < pixels - stone; y += stone) lay(context, random, x, y, stone, colourAt(x / pixels, y / pixels));
  return canvas;
}

// The sheet of panels the whole floor picks from: each its own picture inside a border, with dark grout between panels.
function drawSheet({ random, noise, palettes, panels, pixels, stone }) {
  const { canvas, context } = canvasOf(panels * pixels),
    one = list => list[Math.floor(random() * list.length)];
  for (let i = 0; i < panels * panels; i++) {
    const palette = one(palettes),
      picture = pictureOf(random, noise, palette),
      border = one(palette),
      [left, top] = [(i % panels) * pixels, Math.floor(i / panels) * pixels],
      inside = at => at >= stone * 3 && at < pixels - stone * 4;
    for (let x = stone; x < pixels - stone; x += stone)
      for (let y = stone; y < pixels - stone; y += stone)
        lay(context, random, left + x, top + y, stone, inside(x) && inside(y) ? picture(x / pixels, y / pixels) : border);
  }
  return canvas;
}

const flat = (side, material) => {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(side, side).rotateX(-Math.PI / 2), material);
  mesh.receiveShadow = true;
  return mesh;
};

/**
 * The floor, its middle panel's middle at its origin.
 *
 * @param {object} options
 * @param {() => number} options.random
 * @param {(x: number, y: number, octaves: number, salt: number) => number} options.noise 0 to 1.
 * @param {string[][]} options.palettes The colours that lie together, as CSS has them.
 * @param {number} [options.panel=8] Metres across a panel.
 * @param {number} [options.reach=400] Metres it runs each way, a whole number of panels.
 * @param {number} [options.panels=8] Panels to a side of the drawn sheet.
 * @param {number} [options.pixels=256] Pixels to a panel, and
 * @param {number} [options.stone=6] to a stone.
 * @param {(u: number, v: number) => string} [options.picture] What the middle panel shows, laid in stones three quarters as large.
 * @returns {THREE.Group}
 */
export function createMosaicFloor({ random, noise, palettes, panel = 8, reach = 400, panels = 8, pixels = 256, stone = 6, picture }) {
  const group = new THREE.Group(),
    map = canvasTexture(drawSheet({ random, noise, palettes, panels, pixels, stone }), { aniso: 8 }),
    material = new THREE.MeshStandardMaterial({ map, roughness: ROUGH });
  map.repeat.setScalar((2 * reach) / (panel * panels));
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', panelAtlasGLSL(panels));
  };
  material.customProgramCacheKey = () => `mosaic-panels-${panels}`;
  const floor = flat(2 * reach, material);
  floor.position.set(panel / 2, 0, panel / 2); // panels' edges fall half a panel to each side of the origin
  group.add(floor);
  if (picture) {
    const drawn = canvasTexture(drawInStones(picture, { random, pixels: pixels * 2, stone: stone * 0.75 }), { aniso: 8 }),
      own = flat(panel, new THREE.MeshStandardMaterial({ map: drawn, roughness: ROUGH }));
    own.position.y = 0.004;
    group.add(own);
  }
  return group;
}

/**
 * A hole broken in such a floor, about a metre across: the dark beneath it, and the inch of floor seen edge-on round its ragged rim. Scale it to its size.
 *
 * @param {() => number} random
 * @param {{ thick?: number, edge?: number }} [options] How thick the floor is, metres, and the colour of its edge.
 * @returns {THREE.Group} Its middle on the floor.
 */
export function createFloorHole(random, { thick = 0.025, edge = 0x6a5a48 } = {}) {
  const rim = Array.from({ length: 22 }, (_, k) => {
      const angle = (k / 22) * TAU,
        far = 0.5 * (0.8 + 0.35 * random());
      return new THREE.Vector2(Math.cos(angle) * far, Math.sin(angle) * far);
    }),
    shape = new THREE.Shape(rim),
    group = new THREE.Group(),
    dark = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x000000 })),
    side = new THREE.Mesh(
      new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, -thick, 0),
      new THREE.MeshStandardMaterial({ color: edge, roughness: 0.8, side: THREE.BackSide }),
    );
  dark.position.y = 0.006;
  group.add(dark, side);
  return group;
}
