/**
 * All that is heard and thrown up under the people of a film: their footfalls and hooves, the scuff of a lunge, the air past one who falls
 * and the ground that meets them, the sound of each step of the script, and a battle a long way off. Made of `createStrideFoley`,
 * `createScriptFoley` and `createSurfaceClassifier` (`runtime/sound/`), which can each be had alone.
 *
 * ```js
 * import { createSceneFoley } from 'roamwright/motion/films/scene-foley.js';
 * import { createSoundscape } from 'roamwright/runtime/sound/soundscape.js';
 *
 * const sound = createSoundscape({ host: globalThis }),
 *   foley = createSceneFoley({ sound, actors: { smith: actor }, groundAt, listenerAt: () => camera.position, underfoot: { isSand: () => true } });
 * foley.step([0, 'act', 'smith', 'draw'], { x: 0, y: 0, z: 0 }); // the blade is heard
 * foley.update(1 / 60, { cast: { smith: {} } }); // each frame: the steps of a film's cast
 * ```
 * @level world
 * @need the sound and the dust of a film's people without placing any
 * @module
 */
import { FIGURE_HEIGHT } from '../../geometry/bodies/figure-bones.js';
import { clamp } from '../../math/numbers/scalar.js';
import { createScriptFoley } from '../../runtime/sound/foley-script.js';
import { createStrideFoley } from '../../runtime/sound/foley-strides.js';
import { createSurfaceClassifier } from '../../runtime/sound/foley-surface.js';
import { addBattleWear } from '../fights/melee-combat.js';
import { strikesHeavily } from '../fights/melee-reach.js';

const CHEST = 1.33, // metres up a body of full size where a person's sounds come from,
  CHEST_UNKNOWN = 1.19; // and of one that does not say how tall it is
const FALL = { least: 0.45, heard: 220, woman: 1.6 }; // seconds under which only a fall's end is heard, metres, and how much higher a woman cries
const HALF_GRAVITY = 4.9; // metres a second, each second, of a fall's mean speed
const SPLASH_HEARD = 160, // metres
  SWISH = { most: 0.75, heard: 120 }, // seconds a white beam may last to be the swish of a blade
  BEAM_HEARD = 220,
  BURST_HEARD = 240;
const HOST = { heard: 260, clash: 170, volley: 240, wide: 14, every: 0.55, din: 1.15 }; // a distant battle: metres, and seconds between two blows

/** The bursts that are sorcery's or a blast's, and have a sound of their own. */
export const SOUNDING_BURSTS = Object.freeze(['fire', 'ice', 'dark', 'shadow', 'teal', 'violet', 'gold', 'earth', 'white']);
/** Those of the cast that leave no footfall of their own. */
export const FOOTLESS_KINDS = Object.freeze(['dragon', 'raven']);
const METAL = new Set(['armour', 'armor', 'plate', 'mail']);

/**
 * Whether somebody's clothes or gear clink as they move: mail or plate, a shield, a blade in its sheath.
 * @param {object} actor One of the actor table.
 * @returns {boolean}
 */
export const isArmoured = actor => METAL.has(actor.def?.look?.garb) || !!actor.shield || !!actor.hold?.stow;

/**
 * @param {object} options
 * @param {object} options.sound A soundscape (`createSoundscape`).
 * @param {Record<string, object>} options.actors Actor table by id.
 * @param {(x: number, z: number) => number} options.groundAt Metres.
 * @param {() => { x: number, y: number, z: number }} options.listenerAt Where it is heard from.
 * @param {(kind: string, x: number, y: number, z: number, count: number, size: number, speed: number) => void} [options.burst] Throws up
 *   dust, mud, ash, spray or grit (`createParticleBursts`).
 * @param {(kind: 'boot' | 'hoof', x: number, y: number, z: number, yaw: number, scale: number, wet: boolean) => void} [options.print]
 *   Leaves a print (`createGroundMarks`).
 * @param {(x: number, y: number, z: number, strength: number) => void} [options.shake] A gallop close by shakes the camera.
 * @param {Parameters<typeof createSurfaceClassifier>[0]} [options.underfoot] What the ground is made of: `isStone`, `isSand`, `isAsh`, `isWet`,
 *   `waterAt`, `isWood`. The place is on boards too while `aboard`, or where the film says `underfoot: 'wood'`.
 * @param {() => boolean} [options.aboard] Whether the place is a ship, whose timbers creak.
 * @param {() => number} [options.dustStorm] The blown sand of the air, 0 to 1.
 * @param {() => number} [options.gust] The wind's, 0 to 1.
 * @param {(level: number) => void} [options.setDin] The murmur of a battle far off, 0 to 1.
 * @param {Iterable<string>} [options.soundingBursts=SOUNDING_BURSTS] The bursts that are heard as power is (`powerBurst`).
 * @param {Iterable<string>} [options.footless=FOOTLESS_KINDS] Kinds of actor that leave no footfall.
 * @param {() => number} [options.random]
 * @returns {{ step: (step: any[], anchor: object) => void, scuff: Function, bodyFalls: Function, leaves: Function, lands: Function,
 *   update: (dt: number, film: object | null) => void, hostClash: Function, hostVolley: Function, clear: () => void }} `step`: a step of the
 *   script, as it fires. `scuff(x, y, z, hard?)`: a foot planted hard. `bodyFalls(x, y, z)`: what the ground throws up under a body.
 *   `leaves(actor, fall)` and `lands(actor, landing)` as the performer's `onLeft` and `onLanded` tell them. `update` follows the cast of the
 *   film that plays, a new one's from its first frame. `hostClash(x, y, z, 0..1)` and `hostVolley(x, y, z)`: two hosts far off. `clear` as it ends.
 */
export function createSceneFoley({
  sound,
  actors,
  groundAt,
  listenerAt,
  burst = () => {},
  print = () => {},
  shake = () => {},
  underfoot = {},
  aboard = () => false,
  dustStorm = () => 0,
  gust = () => 0,
  setDin = () => {},
  soundingBursts = SOUNDING_BURSTS,
  footless = FOOTLESS_KINDS,
  random = () => Math.random(),
}) {
  const sounding = new Set(soundingBursts),
    noFeet = new Set(footless);
  let film = null,
    clashedAt = 0;
  const surfaceAt = createSurfaceClassifier({
    ...underfoot,
    isWood: (x, y, z) => aboard() || film?.underfoot === 'wood' || !!underfoot.isWood?.(x, y, z),
  });

  const strides = createStrideFoley({
    sound,
    surfaceAt,
    groundAt,
    listenerAt,
    burst,
    print,
    wear: (a, dust, sweat) => addBattleWear(a, dust, sweat, 0, 0),
    shake,
    active: a => a.active,
    tracks: a => !(!a.active || a.pose === 'dead' || a.move?.ride || noFeet.has(a.kind)),
    gait: a => (a.mount ? 'hooves' : a.kind === 'human' ? 'feet' : 'none'),
    bodyScale: a => a.group.scale.y || 1,
    dustStorm,
    aboard,
    gust,
    random,
  });

  // An actor is heard from the chest; a point of the script stands a metre over the anchor where it names its ground
  function pointOf(spec, anchor, out) {
    if (Array.isArray(spec)) {
      out.x = anchor.x + spec[0];
      out.y = anchor.y + (typeof spec[1] === 'number' ? spec[1] : 1);
      out.z = anchor.z + spec[2];
      return true;
    }
    const a = typeof spec === 'string' ? actors[spec] : null;
    if (!a) return false;
    out.x = a.x;
    out.y = a.y + (a.height ? (a.height * CHEST) / FIGURE_HEIGHT : CHEST_UNKNOWN);
    out.z = a.z;
    return true;
  }

  const step = createScriptFoley({
    sound,
    walkerOf: id => actors[id],
    pointOf,
    active: a => a.active,
    heavy: strikesHeavily,
    armoured: isArmoured,
    sheathed: a => a.hold && a.hold.stow && !a.armed,
    onBeam(kind, seconds, x, y, z) {
      if (kind === 'white' && seconds <= SWISH.most) sound.placed(x, y, z, () => sound.swish(), SWISH.heard);
      else sound.placed(x, y, z, () => sound.beamHum(kind, seconds), BEAM_HEARD);
    },
    onBurst(kind, size, x, y, z) {
      if (sounding.has(kind)) sound.placed(x, y, z, () => sound.powerBurst(kind, size), BURST_HEARD);
    },
  });

  return {
    step,
    scuff: strides.scuff,
    bodyFalls: strides.bodyFall,
    leaves(a, { x, y, z, speed, seconds, awake }) {
      if (seconds < FALL.least) return;
      const midway = y - (speed + HALF_GRAVITY * seconds) * seconds * 0.5; // the sound is placed once for the whole fall
      sound.placed(
        x,
        midway,
        z,
        () => {
          sound.fallingAir(seconds, speed);
          if (awake && a.kind === 'human') sound.fallingCry(seconds, speed, a.def?.look?.fem ? FALL.woman : 1);
        },
        FALL.heard,
      );
    },
    lands(_actor, { x, y, z, speed, wet }) {
      if (wet) {
        burst('spray', x, y, z, Math.round(14 + 6 * speed), 0.5 + 0.13 * speed);
        sound.placed(x, y, z, () => sound.splash(Math.min(5, 0.8 + 0.3 * speed)), SPLASH_HEARD);
        return;
      }
      strides.bodyFall(x, y, z);
      sound.placed(x, y, z, () => sound.thud(Math.min(0.9, 0.12 + 0.06 * speed)));
    },
    update(dt, playing) {
      if (!playing) return;
      if (film !== playing) {
        film = playing;
        strides.begin();
        for (const id in playing.cast) if (actors[id]) strides.follow(actors[id]);
      }
      strides.update(dt);
    },
    hostClash(x, y, z, intensity) {
      if (!sound.ready()) return;
      const at = listenerAt(),
        dist = Math.hypot(x - at.x, z - at.z);
      if (dist > HOST.heard) return;
      setDin(clamp(intensity * clamp(1 - dist / HOST.heard, 0, 1) * HOST.din, 0, 1));
      const now = sound.ctx.currentTime;
      if (now - clashedAt <= HOST.every * (1 + random()) || dist >= HOST.clash) return;
      clashedAt = now;
      const beside = () => (random() - 0.5) * HOST.wide;
      sound.placed(x + beside(), y, z + beside(), () => sound.clash(random() < 0.35, false), HOST.clash + 5);
    },
    hostVolley(x, y, z) {
      if (sound.ready()) sound.placed(x, y, z, () => sound.bowLoose(true), HOST.volley);
    },
    clear() {
      film = null;
      strides.clear();
      setDin(0);
    },
  };
}
