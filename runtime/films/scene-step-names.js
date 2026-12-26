/**
 * Which words of a scene's steps are names, and of what: read by tools that check a script against what a world has. Kept
 * beside the performer that carries the steps out (`motion/films/scene-performer.js`), whose verbs a test holds it to.
 *
 * Each verb lists what its words name, from the first after the verb. A word that names nothing (a number, a time) is null.
 * An object names what the fields of an options record name.
 *
 * | Kind | What it names |
 * | --- | --- |
 * | `cast` | one of the scene's cast |
 * | `target` | one of the cast, a point given as numbers, or a point the world knows by a name of its own |
 * | `pose`, `act`, `mood`, `gait`, `fallStart`, `strike`, `coupling`, `mount` | what a body does |
 * | `prop`, `joint` | a thing, and where on a body it is worn |
 * | `burst`, `beam`, `shaft`, `column` | an effect |
 * | `height` | the place whose height it is, as a name or [name, metres over it]; `ground` is the ground there |
 * | `place`, `state`, `cue` | a place of the world, a state of the space, what a set listens for |
 *
 * @level matter
 * @module
 */
const who = 'cast';

/** What the words of each verb's step name, from the first after the verb. */
export const STEP_NAMES = Object.freeze({
  move: [who, null, null, null, 'height'],
  back: [who, null, null, null, 'height'],
  place: [who, null, null, 'height'],
  face: [who],
  deck: [who],
  show: [who],
  hide: [who],
  wash: [who],
  warp: [who],
  arm: [who],
  grip: [who, null, 'height'],
  mount: [who],
  dismount: [who],
  uncouple: [who],
  setdown: [who, null, 'height'],
  pose: [who, 'pose'],
  act: [who, 'act', who],
  look: [who, 'target'],
  mood: [who, 'mood'],
  gait: [who, 'gait'],
  fall: [who, 'fallStart', { from: who, y: 'height', water: 'height' }],
  take: [who, who],
  horse: [who, 'mount', { leader: who }],
  couple: [who, who, 'coupling', null, who],
  attack: [who, who, 'strike'],
  spring: [who, who, 'strike'],
  duel: [who, who, null, 'strike'],
  prop: ['prop'], // then PROP_STEP_NAMES
  burst: ['burst', 'target'],
  column: ['column', 'target'],
  beam: ['beam', 'target', 'target'],
  shoot: ['shaft', 'target', 'target'],
  blade: [who, 'burst'],
  state: ['state'],
  anchor: ['place'],
  cue: ['cue'],
  shake: [],
  flash: [],
  air: [],
  overcast: [],
  rain: [],
  alarm: [],
  part: [],
  hour: [],
  fade: [],
  master: [],
});

/** What the words of a `prop` step name, by what is done with the prop, from the first after that. A `rest` goes on to the end. */
export const PROP_STEP_NAMES = Object.freeze({
  show: [null, 'height'],
  wear: [who, 'joint'],
  hand: [who],
  lay: [null, 'height'],
  roll: [],
  throw: ['target'],
  tie: { rest: 'target' },
  hide: [],
  leave: [],
  to: [null, 'height'],
});

/** What the fields of one of the cast name. */
export const CAST_NAMES = Object.freeze({ pose: 'pose', mood: 'mood', walks: 'gait', couple: [who, 'coupling'] });
/** And what the scene's own fields name. */
export const SCENE_NAMES = Object.freeze({ at: 'place', space: 'space', set: 'set', camOn: who, carriedBy: 'prop' });
