/**
 * Walls of moving light: any number of screens of any shape (`geometry/towns/screen-walls.js`), each with pictures of its own that move
 * and are cut one to the next, letters that run along it, and near by the lamps it is made of; all in one draw. The light they throw on
 * what is round them is `screen-light.js`'s.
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
 * loop(({ seconds }) => screens.update(seconds));
 * ```
 *
 * @level part
 * @need screens and advertisements that move, lit walls, letters that run round a building
 * @module
 */

import * as THREE from 'three';
import { buildScreens } from '../../geometry/towns/screen-walls.js';
import { sineHash, sineHashOfThree } from '../../math/numbers/random.js';
import { createMatchingRenderTarget } from '../gpu/target-format.js';
import { CAST_SHEET, SCREEN_PALETTES, SCREEN_SHOTS, screenPictures } from './screen-pictures.js';
import { createScreenSheet } from './screen-sheet.js';

const TEXELS = 4; // to a panel in the table the shader reads
const CAST_PIXELS = 512; // a side of one cut-out

const linear = hex => new THREE.Color().setHex(hex);

// The table of what each panel shows, four texels a row.
function tableOf(panels, words, palettes) {
  const data = new Float32Array(panels.length * TEXELS * 4);
  panels.forEach(({ row: { show = {} }, cell, width, height }, i) => {
    const seed = sineHashOfThree(show.seed ?? i * 7 + 3, cell, 11),
      kinds = (show.shots ?? SCREEN_SHOTS).map(kind => {
        const at = SCREEN_SHOTS.indexOf(kind);
        if (at < 0) throw new RangeError(`No such picture: ${kind}. There are ${SCREEN_SHOTS.join(', ')}.`);
        return at;
      }),
      hold = show.hold ?? 8,
      [first, many] = show.words ?? [0, words],
      colours = show.colours === undefined ? (show.run ? 6 : -1) : show.colours % palettes;
    data.set(
      [
        width, height, seed, kinds.reduce((sum, at) => sum | (1 << at), 0),
        // neighbours are out of step, and hold a little longer or shorter
        hold * (0.8 + 0.4 * sineHash(i, 5)), 100 * seed, show.bright ?? 1, show.run ?? 0,
        colours, first, Math.max(1, many), show.run ? 1 : 0,
        show.pitch ?? 0.01, 0, 0, 0,
      ],
      i * TEXELS * 4,
    ); // prettier-ignore
  });
  const table = new THREE.DataTexture(data, TEXELS, panels.length, THREE.RGBAFormat, THREE.FloatType);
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
    screenLit *= uScreenLevel * texelFetch(uScreens, ivec2(1, panel), 0).z;
  }`;

/**
 * Makes screens.
 *
 * @param {readonly import('../../geometry/towns/screen-walls.js').ScreenRow[]} rows Where they are and what they show.
 * @param {object} o
 * @param {readonly string[]} o.words The names they show.
 * @param {readonly string[]} [o.lines] What the running letters say; the names if not given.
 * @param {readonly (readonly number[])[]} [o.palettes] Sets of three colours, 0xrrggbb: a ground, a second, a bright one; as many as {@link SCREEN_PALETTES} at most.
 * @param {import('../../geometry/builder/city-surface.js').CityFaces} [o.faces] Takes their rims and frames.
 * @param {number} [o.level=1] How bright white on them is, in the light of the scene.
 * @param {ReturnType<typeof buildScreens>} [o.built] The same rows built already, by a worker.
 * @returns {{ mesh: THREE.Mesh, panels: import('../../geometry/towns/screen-walls.js').ScreenPanel[], lights: object[], uniforms: object, update: (seconds: number) => void,
 *   setLevel: (level: number) => void, setCast: (sheet: THREE.Texture, many: number) => void, dispose: () => void }} `mesh`: all of them; `update` shows them as they
 *   are at a time; `setCast` gives them people or things to show ({@link drawScreenCast}).
 */
export function createScreens(rows, { words, lines, palettes = SCREEN_PALETTES, faces, level = 1, built = buildScreens(rows, { faces }) }) {
  const { panels, lights, face } = built,
    sets = SCREEN_PALETTES.map((_, i) => palettes[i % palettes.length]),
    empty = new THREE.DataTexture(new Uint8Array(4), 1, 1);
  empty.needsUpdate = true;
  const uniforms = {
      uScreens: { value: tableOf(panels, words.length, palettes.length) },
      uScreenWords: { value: createScreenSheet({ words, lines }) },
      uScreenCast: { value: empty },
      uScreenCastCount: { value: 0 },
      uScreenPalettes: { value: sets.flat().map(linear) },
      uScreenSeconds: { value: 0 },
      uScreenLevel: { value: level },
    },
    geometry = new THREE.BufferGeometry(),
    material = new THREE.MeshStandardMaterial({ color: 0x08090a, roughness: 0.42, metalness: 0, emissive: 0xffffff });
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
  let cast = null;
  return {
    mesh,
    panels,
    lights,
    uniforms,
    update(seconds) {
      uniforms.uScreenSeconds.value = seconds;
    },
    setLevel(to) {
      uniforms.uScreenLevel.value = to;
    },
    setCast(sheet, many) {
      cast = sheet;
      uniforms.uScreenCast.value = sheet;
      uniforms.uScreenCastCount.value = many;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
      empty.dispose();
      uniforms.uScreens.value.dispose();
      uniforms.uScreenWords.value.dispose();
      cast?.dispose();
    },
  };
}

/**
 * Draws people or things once, each cut out by itself, for screens to show in front of a lit wall: whatever stands in the world can
 * be on its advertisements too.
 *
 * @param {THREE.WebGLRenderer} renderer
 * @param {readonly { object: THREE.Object3D, from: number[], at: number[], high: number }[]} subjects Up to sixteen: what is drawn, where the eye
 *   is, where it looks, and how many metres high the picture is there.
 * @param {object} [options]
 * @param {(scene: THREE.Scene) => void} [options.light] Lights the studio; two soft lamps and a sky if not given.
 * @returns {{ sheet: THREE.Texture, many: number, dispose: () => void }} For `setCast`.
 */
export function drawScreenCast(renderer, subjects, { light = studio } = {}) {
  const target = createMatchingRenderTarget(CAST_PIXELS * CAST_SHEET, CAST_PIXELS * CAST_SHEET, null, {
      type: THREE.HalfFloatType,
      format: THREE.RGBAFormat,
      depthBuffer: true,
      samples: 4,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
    }),
    scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(20, 1, 0.1, 100),
    before = {
      target: renderer.getRenderTarget(),
      clear: renderer.getClearColor(new THREE.Color()),
      alpha: renderer.getClearAlpha(),
      auto: renderer.autoClear,
    },
    shown = subjects.slice(0, CAST_SHEET * CAST_SHEET);
  light(scene);
  renderer.setRenderTarget(target);
  renderer.setClearColor(0x000000, 0);
  renderer.clear();
  renderer.autoClear = false;
  shown.forEach(({ object, from, at, high }, i) => {
    const parent = object.parent;
    scene.add(object);
    camera.position.set(...from);
    camera.lookAt(...at);
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(high / 2 / camera.position.distanceTo(new THREE.Vector3(...at))));
    camera.updateProjectionMatrix();
    const [x, y] = [(i % CAST_SHEET) * CAST_PIXELS, Math.floor(i / CAST_SHEET) * CAST_PIXELS];
    target.viewport.set(x, y, CAST_PIXELS, CAST_PIXELS);
    target.scissor.set(x, y, CAST_PIXELS, CAST_PIXELS);
    target.scissorTest = true;
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    scene.remove(object);
    parent?.add(object);
  });
  renderer.setRenderTarget(before.target);
  renderer.setClearColor(before.clear, before.alpha);
  renderer.autoClear = before.auto;
  return { sheet: target.texture, many: shown.length, dispose: () => target.dispose() };
}

function studio(scene) {
  const key = new THREE.DirectionalLight(0xfff2e2, 3.2),
    rim = new THREE.DirectionalLight(0xbfd8ff, 2.4);
  key.position.set(-2, 3, 4);
  rim.position.set(3, 2, -3);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x9a8f86, 1.1), key, rim);
}
