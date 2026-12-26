/**
 * The props a scene brings with it: a thing built once each time it is asked for, a thing that changes by itself while it is on
 * stage, and a light that stands or is carried without a body of its own. Each is a group with what a stage reads of it in its
 * `userData`: `tick(dt)` called every frame it is seen, `light` the light it sheds, and whatever a hand wants to know of it.
 *
 * ```js
 * import { createStageProps } from 'roamwright/geometry/props/stage-props.js';
 * import { createUnlitMaterial } from 'roamwright/rendering/materials/bright-materials.js';
 * import { MeshStandardMaterial } from 'three';
 *
 * const plain = new MeshStandardMaterial({ vertexColors: true }),
 *   unlit = createUnlitMaterial(),
 *   { solid } = createStageProps({ material: () => plain, glow: () => unlit }),
 *   // rows of things and tools, as `buildGroup` takes them; what burns in them shines by itself
 *   supper = solid('Bread and a light', [{ thing: 'loaf' }, { thing: 'lantern', at: [0.3, 0, 0] }]);
 * scene.add(supper());
 * ```
 *
 * @level whole
 * @need a prop of a film or a play from rows of data, one that changes while it is seen, or a light with no body
 * @module
 */

import * as THREE from 'three';
import { GB } from '../builder/builder.js';
import { buildGroup } from './thing-group.js';

// Builds a prop's shapes into a group: a function writes into builders, rows are stood as things and tools, with what shines by itself and what is of
// clear glass apart.
function shaped(group, build, { material, glow, clear, shadow, houses }) {
  if (build.isBufferGeometry) {
    const mesh = new THREE.Mesh(build, material());
    mesh.castShadow = mesh.receiveShadow = shadow;
    group.add(mesh);
    return;
  }
  const builder = new GB(),
    flame = glow ? new GB() : builder,
    glass = clear ? new GB() : builder,
    stuffs = { wood: builder, metal: builder, cloth: builder, stone: builder, flame, clear: glass };
  if (typeof build === 'function') build(builder, stuffs);
  else buildGroup(stuffs, build, { houses });
  if (glow && flame.count) flame.mesh(glow(), group, false);
  if (builder.count) builder.mesh(material(), group, shadow);
  if (clear && glass.count) {
    const pane =
      typeof clear === 'function'
        ? clear()
        : new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: clear, depthWrite: false });
    glass.mesh(pane, group, false);
  }
}

/**
 * Two leaves of a gate or a door that swing by themselves: each hangs on its own hinge, and `swing` turns them.
 *
 * ```js
 * const { group, swing } = hingedLeaves({ leaf: side => builtLeaf(side), apart: 4.4 });
 * swing(Math.PI / 2); // both flat against the walls behind; `swing(0.3, 0)` one of them ajar
 * ```
 *
 * @param {object} options
 * @param {(side: -1 | 1) => THREE.Object3D} options.leaf Gives the leaf of that side, its hinge at its origin, reaching towards the other's.
 * @param {number} options.apart Metres from hinge to hinge, along x.
 * @param {number} [options.up=0] How high they hang.
 * @returns {{ group: THREE.Group, swing: (left: number, right?: number) => void }} `swing` is told how far each stands open, radians, away from +z.
 */
export function hingedLeaves({ leaf, apart, up = 0 }) {
  const group = new THREE.Group(),
    hinges = [-1, 1].map(side => {
      const hinge = new THREE.Group();
      hinge.add(leaf(side));
      hinge.position.set((side * apart) / 2, up, 0);
      group.add(hinge);
      return hinge;
    });
  return {
    group,
    swing(left, right = left) {
      hinges[0].rotation.y = left;
      hinges[1].rotation.y = -right;
    },
  };
}

/**
 * Makes a stage's prop makers.
 *
 * @param {object} options
 * @param {() => THREE.Material} options.material What a solid prop is drawn with, asked for when the prop is built (a page's
 * materials may not be made yet when its modules load).
 * @param {() => THREE.Material} [options.glow] What is drawn with that shines by itself in a prop told as rows: a lantern's panes, a flame. Without it they
 * take the light as the rest does.
 * @param {{ buildInto: Function }} [options.houses] The world's house kit (`createHouseKit`), for rows that name a kind of house: a leaning wall, a roof.
 * @param {number | (() => THREE.Material)} [options.clear] How much of the light clear glass stops, 0 to 1, or what it is drawn with: `createShinyMaterial('glass',
 * { opacity: 0.86 })` catches the light. Without it glass is drawn as the rest is.
 * @param {(again: () => void) => void} [options.onEnd] Told of each prop that changes, with what starts it over: call `again`
 * when a scene ends, so that the next one finds the prop as new. Without it a prop runs on.
 * @param {boolean} [options.shadow=true] Whether solid props cast a shadow.
 * @param {boolean} [options.atOnce=true] Whether a prop that changes is set as at 0 seconds straight away and at each new start,
 * rather than first when it is ticked.
 * @param {(name: string, run: () => void) => void} [options.onCue] Has `run` called when a scene gives the cue of that name, for `sinceCue`.
 * @returns {{ solid: Function, since: Function, shed: Function, moving: Function, sinceCue: Function }}
 *
 * `solid(name, build, meta)`: a maker of a prop in one piece.
 *
 * `since(group, step)`: a prop that changes with the seconds it has been shown.
 *
 * `shed(name, light)`: a maker of a light with no body.
 *
 * `moving(name, make, how)`: a maker of a prop that has an `update` of its own.
 *
 * `sinceCue(name)`: how long ago a scene cued something.
 */
export function createStageProps({ material, glow, clear, houses, onEnd = () => {}, onCue = () => {}, shadow = true, atOnce = true }) {
  /**
   * A prop drawn in one piece.
   * @param {string} name What it is, for whoever inspects the scene.
   * @param {object[] | THREE.BufferGeometry | ((builder: GB, stuffs: Object<string, GB>) => void)} build Its things and tools as rows (`buildGroup`), or what adds its shapes to a
   *   builder; in metres about the place it is held or stands. Give `stuffs` to the makers of things where a part of one shines or is of clear glass. A
   *   geometry made already, by a worker, is shared by all that are made of it.
   * @param {object} [meta] What goes into its `userData`, such as `grip`, the radius a hand closes on.
   * @returns {() => THREE.Group} Makes one.
   */
  function solid(name, build, meta) {
    return () => {
      const group = new THREE.Group();
      shaped(group, build, { material, glow, clear, shadow, houses });
      group.name = name;
      Object.assign(group.userData, meta);
      return group;
    };
  }

  /**
   * Gives a prop its own seconds: they run while it is ticked and start over when the scene ends.
   * @param {THREE.Group} group The prop.
   * @param {(seconds: number, dt: number) => void} step Sets it as it is after so many seconds, `dt` of them in this frame.
   * @returns {THREE.Group} The same group.
   */
  function since(group, step) {
    let seconds = 0;
    const restart = () => {
      seconds = 0;
      if (atOnce) step(0, 0);
    };
    restart();
    group.userData.tick = dt => {
      seconds += dt;
      step(seconds, dt);
    };
    onEnd(restart);
    return group;
  }

  /**
   * A light with no body: the glow of something that is not drawn.
   * @param {string} name What sheds it.
   * @param {object} light As the stage reads it; its `offset` from the group is [0, 0, 0] unless given.
   * @returns {() => THREE.Group} Makes one.
   */
  function shed(name, light) {
    return () => {
      const group = new THREE.Group();
      group.name = name;
      group.userData.light = { offset: [0, 0, 0], ...light };
      return group;
    };
  }

  /**
   * A prop made of something that has an `update` of its own: fire, loose cloth, pages that turn, a patch of light.
   * @param {string} name What it is, for whoever inspects the scene.
   * @param {() => { group?: THREE.Object3D, mesh?: THREE.Object3D, update?: (seconds: number, dt: number) => void, light?: object }} make Makes it, and
   *   says what light it sheds.
   * @param {object} [how] What it is told besides; the rest goes into its `userData`, as `solid`'s `meta` does.
   * @param {number} [how.turn=0] How far it is turned in the prop, radians.
   * @param {() => THREE.Object3D} [how.with] Makes what stands still beside it.
   * @param {boolean} [how.steps=false] Whether its `update` is told only the seconds since it was last called, as `createHeldFlames`' is.
   * @returns {() => THREE.Group} Makes one.
   */
  function moving(name, make, { turn = 0, with: still, steps = false, ...meta } = {}) {
    return () => {
      const { group, mesh, update, light } = make(),
        prop = new THREE.Group();
      prop.add(...[group, mesh, still?.()].filter(Boolean));
      prop.children[0].rotation.y = turn;
      prop.name = name;
      Object.assign(prop.userData, meta, light && { light });
      return update ? since(prop, steps ? (_, dt) => update(dt) : update) : prop;
    };
  }

  /**
   * The seconds since something was cued: a thread cut, a door told to open.
   * @param {string} name As the cue names it (`onCue`).
   * @returns {(dt: number) => number} Asked each frame, with that frame's seconds: under 0 before the cue, and again once the scene has ended.
   */
  function sinceCue(name) {
    let gone = -1;
    onCue(name, () => {
      gone = 0;
    });
    onEnd(() => {
      gone = -1;
    });
    return dt => (gone < 0 ? gone : (gone += dt));
  }

  return { solid, since, shed, moving, sinceCue };
}
