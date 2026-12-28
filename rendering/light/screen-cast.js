/**
 * What screens show of a world itself: its people, beasts and machines, each filmed by a camera of its own, moving, cut out from what is behind them, on one
 * sheet that all screens read. A few of them are filmed anew each frame by turns, so a dozen screens with people on them cost two small pictures a frame.
 *
 * ```js
 * import * as THREE from 'three';
 * import { createPerson } from 'roamwright/rendering/people/person.js';
 * import { createScreenCast } from 'roamwright/rendering/light/screen-cast.js';
 *
 * const dancer = createPerson({ seed: 4 });
 * dancer.move('cheer');
 * const cast = createScreenCast({
 *   faces: [{ object: dancer.group, from: [0.3, 1.66, 1.4], at: [0, 1.6, 0], high: 0.42 }],
 *   figures: [{ object: dancer.group, from: [0, 1.2, 6], at: [0, 0.95, 0], high: 2, update: seconds => dancer.update(seconds % 1.8) }],
 *   things: [{ object: new THREE.Mesh(new THREE.TorusKnotGeometry(0.3, 0.1), new THREE.MeshStandardMaterial()), from: [0, 1, 3], at: [0, 0, 0], high: 1 }],
 * });
 * onFrame(seconds => cast.update(renderer, seconds)); // and `screens.setCast(cast)`
 * ```
 *
 * @level part
 * @need people, beasts or machines of my world on its screens, posters and advertisements, moving
 * @module
 */
import * as THREE from 'three';
import { RENDER_LAYERS } from '../gpu/context.js';
import { CAST_SHEET } from './screen-cast-sheet.js';
import { nextFrame } from '../../runtime/frames/frame-yield.js';
import { disposeFullScreen, fullScreen, quadCamera } from '../picture/post-quad.js';

const ROOM = CAST_SHEET.columns * CAST_SHEET.rows,
  LONG_LENS = 100; // metres it sees at most

/**
 * One thing filmed.
 * @typedef {object} ScreenTake
 * @property {THREE.Object3D} object What is filmed; the same may be filmed by several.
 * @property {number[]} from Where the camera is, metres, and `at` where it looks.
 * @property {number[]} at See `from`.
 * @property {number} high How many metres of height the picture holds there. It is as wide as high.
 * @property {(seconds: number) => void} [update] Moves the object, just before it is filmed.
 */

// A lamp at each side a little behind, that edges them with light, and a large soft one before.
const SOFT = { sky: 0xe8eefc, ground: 0x6a5a52, strength: 0.9 };
const LAMPS = [
  { strength: 1.9, from: [1.3, 0.55, 3], colour: 0xfff0e0 },
  { strength: 0.8, from: [-1.6, 0.2, 3], colour: 0xf4f2ff },
  { strength: 2.4, from: [-3, 1.4, -1.6], colour: 0xcfe0ff },
  { strength: 1.8, from: [3, 1.2, -2], colour: 0xffdcc0 },
];
function studio(scene) {
  scene.add(new THREE.HemisphereLight(SOFT.sky, SOFT.ground, SOFT.strength));
  for (const { strength, from, colour } of LAMPS) {
    const light = new THREE.DirectionalLight(colour, strength);
    light.position.set(...from);
    scene.add(light);
  }
}

/**
 * Makes the sheet.
 *
 * @param {object} takes Up to twelve in all.
 * @param {readonly ScreenTake[]} [takes.faces] Faces, close, for the picture `face`.
 * @param {readonly ScreenTake[]} [takes.figures] Whole figures with their feet at the picture's foot, for `show` and `walk`.
 * @param {readonly ScreenTake[]} [takes.things] Things to be sold or looked at, for `thing`.
 * @param {object} [o]
 * @param {number} [o.pixels=512] The side of each picture; 256 is enough for a phone.
 * @param {number} [o.each=2] How many are filmed anew at each `update`; faces come half as often as the rest.
 * @param {(scene: THREE.Scene) => void} [o.light] Lights the studio; two lamps behind and a soft one before them if not given.
 * @returns {{ texture: THREE.Texture, counts: number[], ready: (renderer: THREE.WebGLRenderer) => Promise<void>,
 *   update: (renderer: THREE.WebGLRenderer, seconds: number) => void, dispose: () => void }} The sheet, how many faces, figures and
 *   things are on it one after the other, what readies the card for them without a halt, and what films them, once a frame. The objects stay their maker's.
 */
export function createScreenCast({ faces = [], figures = [], things = [] }, { pixels = 512, each = 2, light = studio } = {}) {
  const takes = [...faces, ...figures, ...things],
    { columns, rows } = CAST_SHEET;
  if (takes.length > ROOM)
    throw new RangeError(`There is room for ${ROOM} pictures of people and things on screens, not for ${takes.length}`);
  const plain = { type: THREE.HalfFloatType, format: THREE.RGBAFormat },
    film = new THREE.WebGLRenderTarget(pixels, pixels, { ...plain, samples: 4 }),
    sheet = new THREE.WebGLRenderTarget(pixels * columns, pixels * rows, {
      ...plain,
      ...{ depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter },
    }),
    scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(20, 1, 0.1, LONG_LENS),
    copy = new THREE.ShaderMaterial({
      uniforms: { uFilm: { value: film.texture } },
      vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `uniform sampler2D uFilm; varying vec2 vAt;
        void main() {
          vec4 seen = texture2D(uFilm, vAt);
          // a glint of an eye is a hundred times as bright as the face, and one point of no value would darken all smaller copies of the picture
          if (any(isnan(seen)) || any(isinf(seen))) seen = vec4(0.05, 0.04, 0.04, 1.0);
          gl_FragColor = clamp(seen, 0.0, 1.15);
        }`,
      ...{ depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending },
    }),
    quad = fullScreen(copy),
    lens = quadCamera(),
    middle = new THREE.Vector3(),
    was = new THREE.Color();
  camera.layers.enable(RENDER_LAYERS.main);
  light(scene);
  // who moves much is filmed twice as often as a face is
  const many = faces.length,
    others = takes.length - many,
    turns = takes.length + others,
    takeOf = turn => (turn < others ? many + turn : turn < takes.length ? turn - others : many + turn - takes.length);
  let next = 0,
    begun = false;

  function shoot(renderer, i, seconds) {
    const { object, from, at, high, update } = takes[i];
    update?.(seconds);
    camera.position.set(...from);
    middle.set(...at);
    camera.lookAt(middle);
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(high / 2 / camera.position.distanceTo(middle)));
    camera.updateProjectionMatrix();
    const { parent } = object;
    scene.add(object);
    renderer.setRenderTarget(film);
    renderer.clear();
    renderer.render(scene, camera);
    scene.remove(object);
    parent?.add(object);
    const [x, y] = [(i % columns) * pixels, Math.floor(i / columns) * pixels];
    sheet.viewport.set(x, y, pixels, pixels);
    sheet.scissor.set(x, y, pixels, pixels);
    sheet.scissorTest = true;
    renderer.setRenderTarget(sheet);
    renderer.render(quad, lens);
  }
  // The renderer as a film needs it, and again as it was.
  const before = { target: null, alpha: 1, clears: true, inHeadset: false };
  function beginFilming(renderer) {
    before.target = renderer.getRenderTarget();
    before.alpha = renderer.getClearAlpha();
    before.clears = renderer.autoClear;
    before.inHeadset = renderer.xr.enabled;
    renderer.getClearColor(was);
    renderer.xr.enabled = false;
    renderer.autoClear = false;
    renderer.setClearColor(0x000000, 0);
  }
  function endFilming(renderer) {
    renderer.setClearColor(was, before.alpha);
    renderer.autoClear = before.clears;
    renderer.xr.enabled = before.inHeadset;
    renderer.setRenderTarget(before.target);
  }
  return {
    texture: sheet.texture,
    counts: [faces.length, figures.length, things.length],
    async ready(renderer) {
      const homes = [...new Set(takes.map(({ object }) => object))].map(object => [object, object.parent]);
      homes.forEach(([object]) => scene.add(object));
      // a program for a picture of its own is another than one for the page
      const into = (target, root, eye) => {
          renderer.setRenderTarget(target);
          return renderer.compileAsync(root, eye);
        },
        shown = renderer.getRenderTarget(),
        made = [into(film, scene, camera), into(sheet, quad, lens)];
      renderer.setRenderTarget(shown);
      homes.forEach(([object, home]) => (home ? home.add(object) : scene.remove(object)));
      await Promise.all(made);
      // each is filmed once, one a frame: their shapes and pictures go to the card as they are first drawn
      for (let i = 0; i < takes.length; i++) {
        await nextFrame();
        beginFilming(renderer);
        shoot(renderer, i, 0);
        endFilming(renderer);
      }
      begun = true;
    },
    update(renderer, seconds) {
      if (!takes.length) return;
      beginFilming(renderer);
      for (let k = begun ? Math.min(each, takes.length) : takes.length; k > 0; k--) {
        sheet.texture.generateMipmaps = k === 1; // the smaller copies are made once, at the last
        shoot(renderer, takeOf(next), seconds);
        next = (next + 1) % turns;
      }
      endFilming(renderer);
      begun = true;
    },
    dispose() {
      film.dispose();
      sheet.dispose();
      copy.dispose();
      disposeFullScreen(quad);
    },
  };
}
