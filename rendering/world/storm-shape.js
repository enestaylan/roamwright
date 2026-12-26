/**
 * A vast shape that comes for a few breaths out of a storm of dust, more felt than seen, while the ground before it splits in cracks that glow as they run and
 * then go dark: a god dragged into the world, a giant behind the weather. The cracks (`rendering/land/ground-cracks.js`), the curtains of dust
 * (`rendering/sky/curtain-sheets.js`) and the air over the shape (`rendering/sky/storm-silhouette.js`) are drawn by their own modules; this one says when each
 * of them shows.
 *
 * ```js
 * import { Color, Scene } from 'three';
 * import { mulberry32 } from 'roamwright/math/numbers/random.js';
 * import { createStormShape } from 'roamwright/rendering/world/storm-shape.js';
 *
 * const shape = createStormShape(new Scene(), {
 *   from: { x: 0, z: 0 },
 *   storm: { x: 140, z: -90 },
 *   ground: () => 0,
 *   random: mulberry32(7),
 *   look: { kind: 'hound', breed: 'boar', h: 1, c1: 0x3f3222, c2: 0x201810 },
 *   options: { rock: null }, // what `stillBeastWork` takes of a game: its shapes, colours and noise
 * });
 * shape.begin();
 * shape.update(1 / 60, new Color(1, 0.84, 0.66));
 * ```
 *
 * @level whole
 * @need a giant shape seen for a moment in a storm of dust, with the ground cracking and glowing before it
 * @module
 */
import { Color, Group, Mesh, Vector2 } from 'three';
import { clamp, sstep } from '../../math/numbers/scalar.js';
import { overFrames } from '../../runtime/frames/in-steps.js';
import { stillBeastWork } from '../animals/still-beast.js';
import { createGroundCrackMaterial, groundCrackGeometry } from '../land/ground-cracks.js';
import { createDustCurtainMaterial, dustCurtainGeometry } from '../sky/curtain-sheets.js';
import { createStormSilhouetteMaterial } from '../sky/storm-silhouette.js';

/** When each of it shows and how large it is: metres, radians and seconds after it begins. */
export const STORM_SHAPE = Object.freeze({
  /** How fast the cracks split outward, and when they begin to cool and are dark. */
  cracks: 9,
  glows: Object.freeze([2.5, 7]),
  /** The shape begins to show, is there, begins to go, is gone; and how far it lunges meanwhile. */
  shows: Object.freeze([0.4, 1.4, 3.6, 5.2]),
  lunge: 14,
  /** How far its way passes to one side of who watches: it is seen from three quarters, not head on. */
  passing: 0.9,
  /** How high it stands at its highest place. */
  tall: 47,
  /** The storm round it rises, stands, sinks, is gone; how thick its near side is, to its far side; its curtains' radii and height. */
  dust: Object.freeze([0, 1.2, 4.2, 6.5]),
  before: 0.3,
  rings: Object.freeze([46, 64]),
  high: 95,
});

const within = ([begins, there, goes, gone], at) => sstep(begins, there, at) * sstep(gone, goes, at);

/**
 * Builds it, hidden, into `parent`; the shape's body is sculpted a little a frame, long before it is asked for.
 *
 * @param {import('three').Object3D} parent
 * @param {object} options
 * @param {{ x: number, z: number }} options.from Where the ground splits and it is watched from.
 * @param {{ x: number, z: number }} options.storm Where the shape stands.
 * @param {(x: number, z: number) => number} options.ground
 * @param {() => number} options.random The cracks' stream.
 * @param {object} options.look The beast it has the shape of, as `stillBeastWork` takes it.
 * @param {object} options.options And what that takes of a game.
 * @param {Partial<typeof STORM_SHAPE>} [options.ways]
 * @returns {{ begin: () => void, end: () => void, update: (dt: number, light: Color) => void }} `light` is the colour the dust holds, linear.
 */
export function createStormShape(parent, { from, storm, ground, random, look, options, ways = {} }) {
  const { cracks: run, glows, shows, lunge, passing, tall, dust: dusty, before, rings, high } = { ...STORM_SHAPE, ...ways },
    u = Object.fromEntries(['front', 'heat', 'show', 'dust', 'time'].map(name => [name, { value: 0 }])),
    ahead = Math.atan2(from.z - storm.z, from.x - storm.x),
    heading = ahead + passing,
    foot = ground(storm.x, storm.z);
  u.light = { value: new Color() };
  u.ahead = { value: new Vector2(Math.cos(ahead), Math.sin(ahead)) };
  const cracks = new Mesh(
      groundCrackGeometry({ centre: from, ground, random }),
      createGroundCrackMaterial({ front: u.front, heat: u.heat }),
    ),
    shape = new Group(),
    air = createStormSilhouetteMaterial({ show: u.show, time: u.time, light: u.light }),
    dust = new Mesh(
      dustCurtainGeometry({ rings, height: high }),
      createDustCurtainMaterial({ show: u.dust, time: u.time, light: u.light, ahead: u.ahead, beforeOpacity: before }),
    );
  overFrames(stillBeastWork({ look, detail: 1 }, options)).then(body => {
    body.computeBoundingBox();
    const size = tall / body.boundingBox.max.y,
      mesh = new Mesh(body.scale(size, size, size).rotateY(Math.PI / 2), air); // +x ahead
    mesh.renderOrder = 7;
    mesh.frustumCulled = false;
    shape.add(mesh);
  });
  cracks.receiveShadow = true;
  shape.rotation.y = -heading;
  dust.position.set(storm.x, foot, storm.z);
  dust.renderOrder = 8;
  dust.frustumCulled = shape.frustumCulled = false;
  for (const mesh of [cracks, shape, dust]) {
    mesh.visible = false;
    parent.add(mesh);
  }
  let time = 0,
    since = -1; // seconds since it began, or -1 while nothing is happening
  return {
    begin: () => void (since = 0),
    end() {
      since = -1;
      for (const mesh of [cracks, shape, dust]) mesh.visible = false;
    },
    update(dt, light) {
      time += dt;
      if (since < 0) return;
      since += dt;
      const shown = within(shows, since),
        gone = lunge * sstep(shows[0], shows[3], since);
      u.front.value = since * run;
      u.heat.value = sstep(glows[1], glows[0], since);
      u.show.value = shown;
      u.dust.value = within(dusty, since);
      u.time.value = time;
      u.light.value.copy(light);
      cracks.visible = true;
      shape.visible = shown > 0.002;
      dust.visible = u.dust.value > 0.002;
      shape.position.set(storm.x + Math.cos(heading) * gone, foot - 2 - 3 * shown, storm.z + Math.sin(heading) * gone);
      shape.rotation.z = -0.05 - 0.07 * clamp(since / shows[3], 0, 1); // its head goes down as it comes on
    },
  };
}
