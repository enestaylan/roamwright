/**
 * The stand-ins scene-forecast.js walks a scene through with, in place of its cast: numbers with the fields the locomotion, the fights
 * and the spacing read of an actor, and a log of what each is doing.
 * Metres, radians and seconds.
 *
 * @level world
 * @module
 */
import { groundWayOf } from './ground-forecast.js';
import { poseUnderWay, postureOf } from '../people/posture-change.js';

const WALKED_OFF = 0.7; // metres on from a seat from which nothing is left of the step before it
const LIES = new Set(['dead', 'lie', 'prone']);

/**
 * The first index of a log past a time.
 * @param {Array<[number, object]>} log - Entries `[seconds, ...]` in time order.
 * @param {number} t - The scene's second.
 * @returns {number} The log's length when nothing in it comes later.
 */
export function past(log, t) {
  let i = 0;
  while (i < log.length && log[i][0] <= t) i++;
  return i;
}

// The way between lying and another pose that somebody goes by their own strength, or null: the dead fall.
function onTheGround(was, now) {
  if (Boolean(was.laid) === Boolean(now.laid) || now.pose === 'dead') return null;
  return was.laid ? groundWayOf(was.laid, now.pose, { hastes: now.hastes }) : groundWayOf(now.laid, was.pose, { sinks: true });
}

/**
 * What somebody who has just got up, sat down or knelt was in before, and how far the change has got.
 * @param {object} a - The stand-in.
 * @param {number} t - The scene's second.
 * @param {(since: number) => number} walked - Metres they have gone since a second of the scene.
 * @returns {object | null} `from`: the pose they had; the rest is `poseUnderWay`'s, or, of one who gets up from the ground or lies down on
 *   it, `ground` (`groundWayOf`) and `t`, seconds since they began. Null for one whose change is over, with nothing left of it.
 */
export function changeOf(a, t, walked) {
  const last = Math.max(0, past(a.log, t) - 1);
  // the change of posture is the longer one: one of pose alone counts when that is over
  for (const same of [(p, q) => postureOf(p) === postureOf(q), (p, q) => p === q]) {
    let i = last;
    while (i > 0 && same(a.log[i - 1][1].pose, a.log[i][1].pose)) i--;
    if (i === 0 || a.log[i][1].mounted || a.log[i - 1][1].mounted) continue;
    const [since, now] = a.log[i],
      was = a.log[i - 1][1],
      ground = onTheGround(was, now);
    if (ground) {
      if (t - since < ground.seconds) return { from: was.laid ?? was.pose, ground, t: t - since };
      continue;
    }
    const change = poseUnderWay(was.pose, now.pose, t - since, now.seat?.table > 0);
    change.ahead *= Math.max(0, 1 - walked(since) / WALKED_OFF);
    if (change.share < 0.99 || change.ahead >= 0.01) return { from: was.laid ?? was.pose, ...change };
  }
  return null;
}

/**
 * A stand-in for one of the cast, with the fields the locomotion and the spacing read.
 * @param {string} id - The actor's id.
 * @param {object} [live] - The actor it stands for: its `kind`, `height`, `seed`, `robe`, `mount` and figure's scale are read.
 * @returns {object}
 */
export function standInFor(id, live) {
  const scale = live?.group?.scale?.y ?? 1;
  return {
    id,
    kind: live?.kind ?? 'human',
    height: live?.height || 1.75,
    seed: live?.seed ?? 0.5,
    robe: live?.robe,
    breadth: Math.abs(live?.armR?.position?.x || 0.2), // from the neck to a shoulder, metres at full size
    headSize: live?.headSize ?? 1, // how large its head is for its body, as its look has it
    def: { look: live?.def?.look },
    shield: live?.shield ?? null,
    hold: live?.hold ?? null,
    item: live?.def?.look?.item ?? null, // what they carry of their own
    fx_: null,
    mount: null,
    mounting: null,
    beside: null, // their horse, where it stands while they are on foot, and their way round it
    rounding: null,
    wasIn: null, // the pose they were in a step ago, whether they are getting up from one, and until when
    rising: false,
    risenAt: -Infinity,
    x: 0,
    y: 0,
    z: 0,
    px: 0,
    pz: 0,
    yaw: 0,
    fixY: null,
    sinkIn: 0,
    move: null,
    turn: NaN,
    spin: 0,
    speed: 0,
    fwd: 0,
    side: 0,
    slope: 0,
    hip: NaN,
    feet: null,
    settled: false,
    laid: null,
    lay: null, // `laid`, a step ago
    pose: 'idle',
    support: null,
    seat: null,
    awake: false,
    forward: false,
    active: true,
    inScene: true,
    built: true,
    space: null,
    cur: null,
    act: null,
    doing: null, // the parts of their act now
    link: null,
    heldBy: null, // who holds them back, and since when
    hosting: null,
    watch: null,
    coupled: [],
    sentAt: -Infinity, // when the script last sent them somewhere
    group: { visible: true, scale: { y: scale } },
    log: [], // [seconds, what it is then], one entry each time that changes
    places: null,
    humanSized: Boolean(live?.head) || (live?.height || 1.75) >= 0.7,
  };
}

/**
 * What someone is, apart from where they are: kept each time a step of the script changes it.
 * @param {object} a - The stand-in.
 * @returns {object} The fields of one of the forecast's cast that do not change from step to step.
 */
export const whatOf = a => ({
  pose: a.support ?? a.pose,
  laid: LIES.has(a.support ?? a.pose) ? (a.laid ?? (a.forward || a.pose === 'prone' ? 'prone' : 'lie')) : null, // the way they went down, kept until they are up
  task: a.pose,
  awake: a.awake,
  seat: a.seat,
  active: a.active,
  mounted: Boolean(a.mount),
  hastes: Boolean(a.move), // whether they have somewhere to go
  watch: a.watch,
  horse: a.beside,
  coupled: [...a.coupled],
  sentAt: a.sentAt,
});
