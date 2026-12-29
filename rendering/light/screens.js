/**
 * Walls of moving light: any number of screens of any shape (`geometry/towns/screen-walls.js`), each with pictures of its own that move
 * and are cut one to the next, letters that run along it, and near by the lamps it is made of; all in one draw. The light they throw on
 * what is round them is `screen-light.js`'s. In a grid of panels, give two kinds of picture for neighbours to alternate,
 * three or more for staggered cuts, or one for all of them to play variations on the same theme.
 *
 * ```js
 * import { createScreens } from 'roamwright/rendering/light/screens.js';
 *
 * const screens = createScreens(
 *   [
 *     { line: [[0, 0], [14, 0]], up: [5, 13], show: { shots: ['silk', 'bottle'], words: [0, 1] } },
 *     { line: [[20, -8], [20, 0], [34, 0]], up: [5, 18] }, // folded round a corner, all kinds by turns
 *     { line: [[0, 0.1], [14, 0.1]], up: [3.4, 4.4], show: { run: 3, colours: 6 } }, // letters that run
 *   ],
 *   { words: ['VELOUR', 'Nimbus', 'KITE & CO'], lines: ['Rain by nightfall', 'The harbour line is open again'] },
 * );
 * scene.add(screens.mesh);
 * onFrame(seconds => screens.update(seconds));
 * ```
 *
 * @level part
 * @need screens and advertisements that move, lit walls, letters that run round a building
 * @module
 */

import * as THREE from 'three';
import { buildScreens } from '../../geometry/towns/screen-walls.js';
import { sineHash, sineHashOfThree } from '../../math/numbers/random.js';
import { SCREEN_PALETTES, SCREEN_SHOTS, SCREEN_SIDES, screenPictures } from './screen-pictures.js';
import { createScreenSheet } from './screen-sheet.js';

const BOARD = { color: 0x08090a, roughness: 0.42, metalness: 0, emissive: 0xffffff }; // what shows between the lamps
const PICTURES = 5 + SCREEN_SIDES; // the first texel after the sides of a panel
const NAME_STEP = 5; // from the first name of a panel to that of the next

// Neighbours advance around the same cycle. Cut the panel one picture ahead first, so it never shows the
// one its neighbour is just taking. With two choices they must change together. A whole cycle across would
// put the same picture immediately above itself, so shift that row by one more.
function pictureStart(first, cell, columns, high, count) {
  if (!count) throw new RangeError('A screen needs at least one kind of picture');
  const x = cell % columns,
    y = Math.floor(cell / columns),
    rise = columns % count || 1;
  const across = x + y * rise,
    offset = Math.floor(sineHash(first, 9) * count);
  const turn = count === 2 ? 0 : x + columns * (rise === count - 1 ? high - 1 - y : y);
  const spread = count === 2 ? 1 : columns * high;
  return { index: (offset + across) % count, phase: (turn + sineHash(first, 7)) / spread };
}

const linear = hex => new THREE.Color().setHex(hex);

// The table of what each panel shows, a row of texels to each.
function tableOf(panels, words, palettes) {
  // Pack four choices per texel. A fragment can then go straight to its shot, including when the screen lights the street.
  const longest = panels.reduce((n, { row: { show } }) => Math.max(n, show?.run ? 0 : new Set(show?.shots ?? SCREEN_SHOTS).size), 0),
    widthOfRow = PICTURES + Math.ceil(longest / 4),
    data = new Float32Array(panels.length * widthOfRow * 4);
  panels.forEach(({ row: { show = {}, holes, cells = [1, 1] }, cell, width, height, flat = [0, width], stages, times = 1 }, i) => {
    const [columns, high] = cells,
      seed = sineHashOfThree(show.seed ?? i * 7 + 3, cell, 11),
      kinds = [...new Set(show.shots ?? SCREEN_SHOTS)]
        .map(kind => {
          const at = SCREEN_SHOTS.indexOf(kind);
          if (at < 0) throw new RangeError(`No such picture: ${kind}. There are ${SCREEN_SHOTS.join(', ')}.`);
          return at;
        })
        .sort((a, b) => a - b),
      hold = (show.hold ?? 8) * (0.8 + 0.4 * sineHash(i - cell, 5)),
      start = pictureStart(i - cell, cell, columns, high, show.run ? 1 : kinds.length),
      // each has a name of its own, and all go on to the next one by turns: while there are names enough, none hangs twice
      [first, many] = show.words ?? [(i * NAME_STEP) % words, -words],
      room = show.room ? show.room.map(share => share * width) : flat,
      wide = room[1] - room[0],
      half = (i - cell + (cell % columns) + Math.floor(cell / columns)) % 2, // as on a chessboard
      sides = !show.room && stages ? stages : [{ from: room[0], to: room[1], until: width }],
      colours = show.colours === undefined ? (show.run ? 6 : -1) : show.colours % palettes;
    data.set(
      [
        width, height, seed, kinds.length,
        hold, hold * start.phase, show.bright ?? 1, show.run ?? start.index,
        colours, first, many || 1, show.run ? 1 : 0,
        show.pitch ?? 0.01, holes?.size ?? 0, ...(holes?.apart ?? [1, 1]),
        // the middle and the breadth of what is seen from one place, after how many metres it comes again, and from which half of those filmed it takes
        (room[0] + room[1]) / 2, wide, times > 1 && !show.room ? width / times : 0, half,
        // the same of each of its sides, where that ends, and whether it goes without a name
        ...sides.flatMap(({ from, to, until, bent }) => [until, (from + to) / 2, to - from, bent && sides.length > 1 ? 1 : 0]),
      ],
      i * widthOfRow * 4,
    ); // prettier-ignore
    if (!show.run) data.set(kinds, (i * widthOfRow + PICTURES) * 4);
  });
  const table = new THREE.DataTexture(data, widthOfRow, panels.length, THREE.RGBAFormat, THREE.FloatType);
  table.needsUpdate = true;
  return table;
}

const colour = /* glsl */ `
#include <map_fragment>
  vec3 screenLit;
  {
    int panel = int(vPanel + 0.5); vec4 made = texelFetch(uScreens, ivec2(3, panel), 0), size = texelFetch(uScreens, ivec2(0, panel), 0);
    vec2 metres = vOnScreen * size.xy, dx = dFdx(metres), dy = dFdy(metres); float grain = max(length(dx), length(dy)), pitch = made.x;
    // near by the picture falls into the lamps it is made of, and between them the dark board shows
    float near = smoothstep(0.55, 0.2, grain / pitch), cabinet = smoothstep(0.012 + grain, 0.0, min(abs(fract(metres.x) - 0.5), abs(fract(metres.y) - 0.5))) * smoothstep(0.05, 0.01, grain);
    vec2 lamp = floor(metres / pitch), off = fract(metres / pitch) - 0.5;
    screenLit = screenPicture(panel, mix(vOnScreen, (lamp + 0.5) * pitch / size.xy, step(0.01, near)), max(grain, pitch * near), uScreenSeconds);
    screenLit *= mix(1.0, 2.4 * smoothstep(0.42, 0.22, length(off)) + 0.12, near) * (1.0 - 0.12 * cabinet);
    if (made.y > 0.0) { vec2 hole = abs(mod(metres, made.zw) - made.zw * 0.5) - made.y * 0.5; screenLit *= mix(0.03, 1.0, smoothstep(-grain, grain, max(hole.x, hole.y))); }
    screenLit *= uScreenLevel * texelFetch(uScreens, ivec2(1, panel), 0).z;
  }`;

/**
 * Makes screens.
 *
 * @param {readonly import('../../geometry/towns/screen-walls.js').ScreenRow[]} rows Where they are and what they show.
 * @param {object} o
 * @param {readonly string[]} o.words The names they show.
 * @param {readonly string[]} [o.lines] What the running letters say; the names if not given.
 * @param {readonly (readonly number[])[]} [o.palettes] Sets of three colours, 0xrrggbb: a ground, a second, a bright one; as many as {@link rendering/light/screen-pictures!SCREEN_PALETTES | SCREEN_PALETTES} at most.
 * @param {import('../../geometry/builder/city-surface.js').CityFaces} [o.faces] Takes their rims and frames.
 * @param {number} [o.level=1] How bright white on them is, in the light of the scene.
 * @param {ReturnType<typeof buildScreens>} [o.built] The same rows built already, by a worker.
 * @returns {{ mesh: THREE.Mesh, panels: import('../../geometry/towns/screen-walls.js').ScreenPanel[], lights: object[], uniforms: object, update: (seconds: number) => void,
 *   setLevel: (level: number) => void,
 *   setCast: (cast: ReturnType<typeof import('./screen-cast.js').createScreenCast> | null) => void, dispose: () => void }} `mesh`: all of them; `update` shows them as they
 *   are at a time; `setCast` gives them people and things to show (`screen-cast.js`), without whom the pictures `face`, `show`, `walk` and `thing` are others.
 */
export function createScreens(rows, { words, lines, palettes = SCREEN_PALETTES, faces, level = 1, built = buildScreens(rows, { faces }) }) {
  const { panels, lights, face } = built,
    sets = SCREEN_PALETTES.map((_, i) => palettes[i % palettes.length]);
  const { sheet, breadths } = createScreenSheet({ words, lines }),
    nobody = new THREE.DataTexture(new Uint8Array(4), 1, 1),
    uniforms = {
      uScreens: { value: tableOf(panels, words.length, palettes.length) },
      uScreenWords: { value: sheet },
      uScreenBreadths: { value: breadths },
      uScreenCast: { value: nobody },
      uScreenCastCounts: { value: new THREE.Vector3() },
      uScreenPalettes: { value: sets.flat().map(linear) },
      uScreenSeconds: { value: 0 },
      uScreenLevel: { value: level },
    },
    geometry = new THREE.BufferGeometry(),
    material = new THREE.MeshStandardMaterial(BOARD);
  geometry.setAttribute('position', new THREE.BufferAttribute(face.position, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(face.normal, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(face.uv, 2));
  geometry.setAttribute('aPanel', new THREE.BufferAttribute(face.panel, 1));
  geometry.setIndex(new THREE.BufferAttribute(face.index, 1));
  material.customProgramCacheKey = () => 'screens';
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aPanel; varying vec2 vOnScreen; flat varying float vPanel;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vOnScreen = uv; vPanel = aPanel;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec2 vOnScreen; flat varying float vPanel; uniform float uScreenSeconds, uScreenLevel;\n${screenPictures}`,
      )
      .replace('#include <map_fragment>', colour)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = screenLit;');
  };
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'screens';
  mesh.receiveShadow = true;
  return {
    mesh,
    panels,
    lights,
    uniforms,
    update(seconds) {
      uniforms.uScreenSeconds.value = seconds;
    },
    setCast(cast) {
      uniforms.uScreenCast.value = cast?.texture ?? nobody;
      uniforms.uScreenCastCounts.value.fromArray(cast?.counts ?? [0, 0, 0]);
    },
    setLevel(to) {
      uniforms.uScreenLevel.value = to;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
      uniforms.uScreens.value.dispose();
      uniforms.uScreenWords.value.dispose();
      nobody.dispose();
    },
  };
}
