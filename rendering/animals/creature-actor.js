/**
 * A creature of any kind as one of a film's cast: what a film asks of its people by a pose and by where it sends them (`strike`, `sit`, `dead`, a height over the ground), told to
 * the creature in its own words. The cast takes it for every kind whose row has no `cast` of its own (cast-creatures.js). A body that a world builds by itself, or that carries
 * somebody in its claw, is moved by the one of motion/acting/ for its build.
 *
 * @level whole
 * @module
 */
import { creatureOf, creatureSkins } from '../../geometry/animals/creature-families.js';
import { sstep } from '../../math/numbers/scalar.js';
import { createPoseWords, strikesNow } from '../../motion/acting/pose-words.js';
import { flightAttitude } from '../../motion/animals/flight-attitude.js';
import { overFrames } from '../../runtime/frames/in-steps.js';
import { createCreature } from './creature-figure.js';

// What a creature does in the poses a film gives its people; in any other it stands, or goes as it is sent.
const DOES = {
    dead: ['dead', 'slump'],
    floored: ['prone', 'supine'],
    rest: ['lie', 'kneel', 'sleep'],
    sit: ['sit', 'sittalk'],
    low: ['crouch', 'prowl', 'cower'],
    graze: ['graze', 'drink', 'eat'],
    guard: ['guard'],
    strike: ['strike'],
    reach: ['reach'],
    carry: ['carry'],
    held: ['restrain'],
    roar: ['roar', 'point'],
  },
  tell = createPoseWords(DOES),
  ALOFT = [0.04, 0.5], // how high over the ground one with wings begins to bear itself on them, and does so wholly, in its own heights
  OFF_ITS_GROUND = 0.05; // metres over the ground from which a height a scene gave is a floor of its own

/** The poses that every creature knows, by the names a film gives them. */
export const CREATURE_POSES = Object.freeze(['fly', ...Object.values(DOES).flat()]);

const winged = ({ family, breed }) => family === 'bird' || !!breed.build?.wings?.length || breed.moves?.arms === 'wings';

/**
 * One kind of creature for a cast.
 *
 * @param {string} kind Its name, one of `CREATURE_NAMES` (geometry/animals/creature-names.js) or told by `defineKind('creature', …)`.
 * @param {object} [options]
 * @param {import('../../runtime/kinds/kinds.js').KindList} [options.kinds] The world's own kinds.
 * @param {(x: number, z: number) => number} [options.ground] The ground's height where the film plays; flat at the feet of each if not given.
 * @param {THREE.Material} [options.material] What they are drawn in; `creatureMaterial` (creature-material.js) if not given.
 * @param {(kind: string, told?: object) => Promise<[object, object] | null>} [options.skins] Has a worker make a far and a near skin (`creatureSkins` of
 *   geometry/animals/creature-families.js); made on the page if not given, a few milliseconds a frame.
 * @returns {Promise<import('./cast-creatures.js').CastCreature>} What the cast raises and moves it by. A look's `h` is its size against its kind's, its `told` what this one is
 *   told otherwise, as `createCreature` takes it.
 */
export async function creatureActor(kind, { kinds, ground = null, material, skins } = {}) {
  const { family, breed } = await creatureOf(kind, undefined, kinds),
    flies = winged({ family, breed }),
    leans = flies && family !== 'bird', // a bird leans into its turns by itself
    make = skins ?? (async (name, told) => overFrames(await creatureSkins(name, told, kinds))),
    making = new Map(), // the skins being made, by what they are told: a pack is made once
    movers = new WeakMap();

  function skinsOf(told) {
    const key = told ?? kind;
    if (!making.has(key))
      making.set(
        key,
        make(kind, told).finally(() => making.delete(key)),
      );
    return making.get(key);
  }

  return {
    flier: flies,
    async prepare({ told, h = 1 }, seed) {
      const prepared = (await skinsOf(told)) ?? undefined;
      return [await createCreature(kind, { told, size: h, seed: (0.618 * seed) % 1, kinds, material, prepared })];
    },
    build(look, seed, [made]) {
      const act = tell({ watch: null }, null);
      movers.set(made.group, { move: made.move, act, dt: 0 });
      return made;
    },
    motion(a, w) {
      w.bob = 0; // its own legs carry it
    },
    bearing(a, w, dt, _t, watch) {
      const own = movers.get(a.group);
      if (!own) return;
      own.dt += dt;
      own.act.watch = watch ?? null;
    },
    place(a, w, group) {
      const own = movers.get(group);
      group.position.set(a.x, a.y, a.z);
      group.rotation.set(0, a.yaw, 0);
      if (!own) return;
      const { act, dt, move } = own,
        over = ground ? a.y - ground(a.x, a.z) : 0;
      tell(act, a.pose);
      act.strike ||= strikesNow(a);
      if (flies) fly(a, act, dt, over);
      if (leans) group.rotation.y = a.ys;
      own.dt = 0;
      move(dt, act, a.fixY != null && over > OFF_ITS_GROUND ? null : ground);
    },
  };

  function fly(a, act, dt, over) {
    act.fly = a.pose === 'fly' ? 1 : sstep(ALOFT[0], ALOFT[1], over / a.height);
    if (!leans) return;
    act.rise = dt > 0 ? (a.y - (a.py ?? a.y)) / dt : 0;
    flightAttitude(a, dt, 0, act.fly);
    act.stoop = a.dive;
    act.talons = act.strike ? act.fly : 0;
    act.pitch = a.pit;
    act.bank = a.bank;
  }
}
