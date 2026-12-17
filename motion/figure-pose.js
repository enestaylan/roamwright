/**
 * The pose pipeline of a world's people: one call makes everything that moves a person's figure (motion/figure-bones.js,
 * built by geometry/figure-body.js and rendering/figure-skeleton.js) frame by frame: the pose it eases into
 * (figure-pose-table.js), the gestures of its hands (figure-gestures.js), what it does once (figure-acts.js), a seat, a knee,
 * a slope under a body on the ground (figure-seat.js), its arms and what they hold (figure-arms.js), a blade drawn along its
 * sheath (figure-blade-slide.js), a bow (figure-bow-draw.js), its legs and stride (figure-legs.js, figure-locomotion.js), its
 * face, head and breath (figure-head.js) turned to whoever holds the stage (figure-gaze.js), a horse ridden, mounted and left
 * (figure-mount.js, figure-mount-up.js), its whole figure placed and its cloak swung (figure-body-place.js), what hangs from it
 * swung (figure-sway.js), and two people linked (figure-links.js): one carried, one riding pillion, one held back, a small
 * creature up an arm.
 *
 * **The actor.** Each person is a plain record the world keeps (its cast), which the pipeline reads and writes: the figure's
 * parts as the assembler made them (`group`, `root`, `pelvis`, `chest`, `head`, `armL`/`armR`, `foreL`/`foreR`, `handL`/`handR`,
 * `legL`/`legR`, `shinL`/`shinR`, `footL`/`footR`, `toesL`/`toesR`, `cloak`, `cloakLow`, `capeL`/`capeR`, `worn`, `sheath`,
 * `itemR`/`itemL`, `openR`/`openL`, `gripR`/`gripL`, `hairBone`, `lid`, `jaw`, `face`, `bow`, `shield`, `hi`, `mount`: { y: the
 * saddle's height, H: the horse }, `hold`, `sheaths`, `robe`, `armClear`, `gearSwings`, `itemSize`, `headSize` (a child's head is larger), `lidA`, `lx`, `height`,
 * `kind`); who it is (`id`, `def.look`); where it is and how it goes (`x`, `y`, `z`, `yaw`, `fixY`: a height a scene holds it at,
 * or null on the ground; `sinkIn`: metres its feet go down into soft ground, snow or mud, under the ground's height (0); `move`, `turn`, `spin`, `speed`, `fwd`, `side`, `slope`, `px`, `pz`); its pose (`pose`, `cur` and
 * `poseSpeed`: nine numbers each, `act`, `seat`, `mood`, `watch`, `lookAt`, `recoil`, `forward`, `awake`, `drawn`, `fx_`: a
 * blow of a fight's, { w, lw, ra, la, outR, outL, tw, lean, foreR, foreL, wrist, across, turn, nod, sink, shift, cover, busy });
 * where it plays (`active`, `inScene`, `space`, `built`, `primary`); and what the pipeline keeps on it from frame to frame, made
 * with these starting values: `phase`, `seed` and `breath` (its own draws), `weightRate`, `blinkIn`, `joints` (eight 0s),
 * `expression` (five 0s), `legsOff`, `seated`, `standing`, `armed`, `holding`, `speech`, `wrist`, `couch`, `spearSupport` (false), `shieldUp`, `hip`
 * (NaN), `feet` and `footGround` (null), `cloakAt` (0.05), `act`, `grasp`, `graspLeft`, `ges`, `gesDraw`, `slide` (undefined), `fall` (1, the side a body goes down on),
 * `headYaw`, `headPitch`, `headYawV`, `headPitchV`, `headWait`, `lookYaw`, `lookPitch`, `eyeYaw`, `eyePitch`, `hairX`, `hairXV`,
 * `hairZ`, `hairZV`, `gearX`, `gearXV`, `fwdWas`, `bowPull`, `loosed`, `hooked`, `bowHum`, `mounting`, `beside`, `effort`,
 * `fallSided` (whether that side has been read against the ground for room), `shoulders`, `unconscious`, `link`, `hosting`, `carryingProp`, `gearTaken` (0, false or null unless said). figureActor makes one.
 * @module
 */
import { createArmReach } from './arm-reach.js';
import { createHash } from '../math/random.js';
import { FIGURE_ACTS, defineAct, startAct as startActIn } from './figure-acts.js';
import { createFigureArms } from './figure-arms.js';
import { createBladeSlide } from './figure-blade-slide.js';
import { createFigureBodyPlace } from './figure-body-place.js';
import { createFigureGaze } from './figure-gaze.js';
import { createFigureGestures } from './figure-gestures.js';
import { createFigureHead } from './figure-head.js';
import { createFigureLegs } from './figure-legs.js';
import { createFigureLinks } from './figure-links.js';
import { FIGURE_STRIDE, ROBED_STRIDE, TOP_PACE, createFigureLocomotion } from './figure-locomotion.js';
import { createFigureMount } from './figure-mount.js';
import { getDown, getUp } from './figure-mount-up.js';
import { createFigurePoseFrame } from './figure-pose-frame.js';
import { takePose } from './figure-pose-table.js';
import { createFigureSeat } from './figure-seat.js';
import { createFigureSway } from './figure-sway.js';

/**
 * How a person's figure reaches with an arm (arm-reach.js createArmReach): the elbow goes out and back, between these bends
 * (radians).
 * @type {{elbowDirection: number[], minBend: number, maxBend: number}}
 */
const FIGURE_ARM_REACH = { elbowDirection: [0.55, -1, -0.35], minBend: -2.6, maxBend: -0.02 };
const FLAT = () => 0,
  NEVER = () => false;

/**
 * An actor record for a person's figure as the pipeline takes it (see the module's notes), standing idle at a place: its
 * figure's parts as the assembler made them, and every value the pipeline keeps on it at its start. A world adds what it keeps
 * of its own (a name plate, a home).
 * @param {object} figure - What rendering/figure-skeleton.js createFigureAssembler's assembleFigure returned.
 * @param {object} [options]
 * @param {string} [options.id] - Its name.
 * @param {object} [options.look] - The look it was built from (`def.look`).
 * @param {number} [options.seed=0.5] - Its own draw in [0, 1): which way it falls, how its knees splay, its habits' times.
 * @param {number} [options.phase=0] - Where its idle sway and stride begin, radians.
 * @param {number} [options.breath=0] - Where its breath begins, radians.
 * @param {number} [options.weightRate=0.5] - Radians a second of its weight shifting from leg to leg, standing.
 * @param {number} [options.blinkIn=2] - Seconds to its first blink.
 * @param {number} [options.x=0] - Metres.
 * @param {number} [options.z=0] - Metres.
 * @param {number} [options.yaw=0] - Radians: 0 faces +z.
 * @returns {object} The actor.
 */
function figureActor(
  figure,
  { id = '', look = {}, seed = 0.5, phase = 0, breath = 0, weightRate = 0.5, blinkIn = 2, x = 0, z = 0, yaw = 0 } = {},
) {
  const f = figure;
  return {
    id,
    def: { look },
    group: f.group,
    backSeat: f.backSeat ?? null,
    carrySocket: f.carrySocket ?? null,
    root: f.root || null,
    pelvis: f.pelvis || null,
    chest: f.chest || null,
    head: f.head || null,
    armL: f.armL || null,
    armR: f.armR || null,
    foreL: f.foreL || null,
    foreR: f.foreR || null,
    handL: f.handL || null,
    handR: f.handR || null,
    legL: f.legL || null,
    legR: f.legR || null,
    shinL: f.shinL || null,
    shinR: f.shinR || null,
    footL: f.footL || null,
    footR: f.footR || null,
    toesL: f.toesL || null,
    toesR: f.toesR || null,
    cloak: f.cloak || null,
    cloakLow: f.cloakLow || null,
    capeL: f.capeL || null,
    capeR: f.capeR || null,
    worn: f.worn,
    sheath: f.sheath,
    itemR: f.itemR,
    itemL: f.itemL,
    openR: f.openR || null,
    openL: f.openL || null,
    gripR: f.gripR || null,
    gripL: f.gripL || null,
    hairBone: f.hairBone || null,
    lid: f.lid || null,
    jaw: f.jaw || null,
    face: f.face || null,
    bow: f.bow || null,
    rig: f.rig || null,
    hi: f.hi || null,
    lo: f.lo || null,
    mount: f.mount ? { y: f.mount.seat, H: f.mount } : null,
    hold: f.hold || null,
    sheaths: f.sheaths || null,
    robe: !!f.robe,
    armClear: f.armClear || 0,
    gearSwings: !!f.gearSwings,
    itemSize: f.itemSize ?? 1,
    headSize: f.headSize ?? 1,
    lidA: f.lidA || 0,
    lx: f.lx || 0.1,
    height: f.height,
    kind: f.kind,
    shield: null,
    built: true,
    active: true,
    inScene: false,
    space: 'world',
    primary: null,
    x,
    y: 0,
    z,
    yaw,
    fixY: null,
    sinkIn: 0,
    move: null,
    turn: NaN,
    spin: 0,
    speed: 0,
    fwd: 0,
    side: 0,
    slope: 0,
    px: x,
    pz: z,
    pose: 'idle',
    cur: [0, 0, 0, 0, 0, 0, 0, 0, 0],
    poseSpeed: [0, 0, 0, 0, 0, 0, 0, 0, 0],
    act: null,
    seat: null,
    mood: null,
    warp: 0, // how far a power has wrenched the body out of its shape, and how far it is going (figure-warp.js)
    warpTo: 0,
    watch: null,
    lookAt: null,
    recoil: 0,
    forward: false,
    awake: false,
    drawn: false,
    fx_: null,
    phase,
    seed,
    breath,
    weightRate,
    blinkIn,
    joints: [0, 0, 0, 0, 0, 0, 0, 0],
    expression: [0, 0, 0, 0, 0],
    legsOff: 0,
    seated: 0,
    standing: 0,
    armed: false,
    holding: 0,
    speech: 0,
    wrist: 0,
    couch: 0,
    spearSupport: false,
    shieldUp: 0,
    hip: NaN,
    feet: null,
    footGround: null,
    striding: false,
    cloakAt: 0.05,
    cloakV: 0,
    cloakLowAt: 0,
    cloakLowV: 0,
    grasp: 0,
    graspLeft: false,
    ges: null,
    gesDraw: null,
    slide: undefined,
    fall: 1,
    fallSided: false,
    headYaw: 0,
    headPitch: 0,
    headYawV: 0,
    headPitchV: 0,
    headWait: 0,
    lookYaw: 0,
    lookPitch: 0,
    eyeYaw: 0,
    eyePitch: 0,
    hairX: 0,
    hairXV: 0,
    hairZ: 0,
    hairZV: 0,
    gearX: 0,
    gearXV: 0,
    fwdWas: 0,
    bowPull: 0,
    loosed: false,
    hooked: false,
    bowHum: 0,
    mounting: null,
    beside: null,
    loose: null,
    steed: null,
    effort: 0,
    shoulders: 0,
    unconscious: 0,
    link: null,
    hosting: null,
    carryingProp: false,
    sceneItemStored: false,
    gearTaken: false,
  };
}

/**
 * Everything that moves a world's people, bound to the world's ground, wind, clock and creatures.
 * @param {object} [options]
 * @param {function(number, number): number} [options.ground] - The ground's height (metres) at (x, z) in the place shown;
 *   flat at 0 by default.
 * @param {function(number, number, number): boolean} [options.collide] - Whether a circle of a radius (metres) at (x, z) meets
 *   what a walker may not pass through; nothing, by default.
 * @param {function(): boolean} [options.indoors] - Whether the place shown is indoors, out of the wind; never, by default.
 * @param {{x: number, z: number, speed: number, gust: number}} [options.wind] - The wind (motion/wind.js), read each frame;
 *   still air by default.
 * @param {function(): number} [options.clock] - The page's time in seconds (for a cloak's ripple and a gust's).
 * @param {function(number, number, number=): number} [options.hash] - The world's repeatable hash in [0, 1) (math/random.js
 *   createHash), which draws its people's habits, gestures, glances and eyes. Defaults to createHash(0).
 * @param {function(): number} [options.random] - Random numbers for the time between blinks; Math.random by default.
 * @param {function(): ?string} [options.caption] - The words being spoken in a scene just now, which a speaker shapes the
 *   mouth to; none by default.
 * @param {function(number, number, number, number): void} [options.hoofbeat] - A ridden horse's hoof falls: (x, y, z, speed).
 * @param {function(object): THREE.Object3D} [options.dropInto] - What a dead hand's weapon falls into; the figure's parent
 *   by default.
 * @param {function(object): boolean} [options.seatHere] - Whether an actor's `seat` is in the place shown; always, by default.
 * @param {function(...*): void} [options.reachArm] - The arm solver; createArmReach(FIGURE_ARM_REACH) by default.
 * @param {Object<string, object>} [options.creatures] - A world's creatures, by an actor's `kind` (a person is 'human'): {
 *   flier: true for one that flies (it takes no stride, its forelimbs are wings, and killed in the air it falls faster and
 *   faster); motion(a, w, dt, t): what it does in its pose, in place of a beast's walk or a person's sway; bearing(a, w, dt,
 *   t, lookAt): its body on its own legs, after a rider's step; place(a, w, group): turns its figure's group once it stands at
 *   its place }.
 * @param {function(object): boolean} [options.still] - Whether an actor never fidgets or breathes (beside a look with a
 *   `skull`): none, by default.
 * @param {Object<string, Array>} [options.acts] - A world's own acts beside FIGURE_ACTS, by name, each the arguments of
 *   defineAct.
 * @param {Object<string, number>} [options.topPace] - Metres a second nobody is sent faster than (figure-locomotion.js TOP_PACE).
 * @param {string[]} [options.leggedKinds] - The kinds that walk on legs; people by default.
 * @param {{foot: object, pace: object}} [options.stride] - The stride's tuning (figure-locomotion.js FIGURE_STRIDE).
 * @param {number[]} [options.robed] - How a robe shortens a stride (figure-locomotion.js ROBED_STRIDE).
 * @returns {object} poseActor(a, i, dt, t): moves, poses and animates one visible actor (the i-th of the cast: its index keys
 *   what the pipeline keeps for it) for a frame of dt seconds at the page's time t, after travel(a, dt) has moved it;
 *   applyActorLinks(dt): once a frame after the whole cast is posed. And what a world's scenes ask of its people: newMove,
 *   travel, faceTo, motionOf (figure-locomotion.js); takePose; startAct(a, name, delay) and acts (the table); gaze, heed,
 *   setGaze, lookOf (figure-gaze.js); setAfoot, getUp, getDown (figure-mount.js, figure-mount-up.js);
 *   horseCue(a, kind, options): direct a scene mount. Kinds are 'rear', 'stamp', 'founder', 'bolt', 'lead', 'hold',
 *   'throw' and 'body'. Bolt, throw and body take world x/z and may specify peak speed (metres per second).
 *   Lead takes an actor and optional across offset (metres). Hold releases the lead. Throw and body wait for a lethal strike
 *   unless the rider is already dead or a recovery pose is supplied. Throw and founder take side (-1 or 1) and outcome
 *   (the rider's landing pose). Body may take headless. Link the figures with linkActors, setDown, unlinkActor,
 *   clearActorLinks, and hold a fixed point with both hands with gripAt, releaseGrip (figure-links.js); closeHand, openHand, inHand, takeGear, giveGear (figure-arms.js); reachArm, which leaves an arm a link poses
 *   to the link.
 */
function createFigurePose({
  ground = FLAT,
  collide,
  indoors,
  wind,
  clock,
  hash = createHash(),
  random,
  caption,
  hoofbeat,
  dropInto,
  seatHere,
  reachArm = createArmReach(FIGURE_ARM_REACH),
  creatures = {},
  still = NEVER,
  acts = {},
  topPace = TOP_PACE,
  leggedKinds,
  stride = FIGURE_STRIDE,
  robed = ROBED_STRIDE,
} = {}) {
  const table = { ...FIGURE_ACTS };
  for (const name in acts) table[name] = defineAct(...acts[name]);
  const flier = a => {
    const creature = creatures[a.kind];
    return !!(creature && creature.flier);
  };
  const locomotion = createFigureLocomotion({ ground, collide, topPace, leggedKinds, creatures, stride, robed }),
    { motionOf } = locomotion,
    gaze = createFigureGaze({ hash }),
    gestures = createFigureGestures({ hash }),
    seat = createFigureSeat({ ground, seatHere }),
    blade = createBladeSlide({ reachArm }),
    arms = createFigureArms({ gestureOf: gestures.gestureOf, seat, blade, flier, dropInto }),
    steps = {
      reachArm,
      seat,
      arms,
      blade,
      gaze,
      legs: createFigureLegs({ motionOf, stride: locomotion.stride, seat }),
      head: createFigureHead({ lookOf: gaze.lookOf, hash, caption, random }),
      mount: createFigureMount({ ground, hoofbeat, reachArm, hands: arms }),
      body: createFigureBodyPlace({ motionOf, ground, indoors, wind, clock, creatures }),
      sway: createFigureSway({ motionOf, indoors, wind, clock }),
    },
    links = createFigureLinks({ reachArm, hands: arms, ground });
  return {
    poseActor: createFigurePoseFrame(steps, { creatures, still }),
    applyActorLinks(dt) {
      links.applyActorLinks(dt);
      steps.mount.actions.poseLeads();
    },
    clearActorLinks: links.clearActorLinks,
    gripAt: links.gripAt,
    releaseGrip: links.releaseGrip,
    linkActors: links.linkActors,
    setDown: links.setDown,
    unlinkActor: links.unlinkActor,
    newMove: locomotion.newMove,
    setCarrier: locomotion.setCarrier,
    travel(a, dt) {
      if (a.inScene && (a.mount || a.beside)) steps.mount.actions.travel(a, dt);
      locomotion.travel(a, dt);
    },
    faceTo: locomotion.faceTo,
    motionOf,
    takePose,
    acts: table,
    startAct: (a, name, delay = 0) => startActIn(a, name, delay, table),
    gaze: gaze.gaze,
    heed: gaze.heed,
    setGaze: gaze.setGaze,
    lookOf: gaze.lookOf,
    setAfoot: steps.mount.setAfoot,
    horseCue: steps.mount.actions.cue,
    getUp(a) {
      if (a.beside && !a.mounting) steps.mount.actions.reset(a);
      getUp(a);
    },
    getDown(a) {
      if (a.mount && !a.mounting) steps.mount.actions.reset(a);
      getDown(a);
    },
    closeHand: arms.closeHand,
    openHand: arms.openHand,
    takeGear: arms.takeGear,
    giveGear: arms.giveGear,
    inHand: arms.inHand,
    // A world's own reach (from a set's frame step, after the links) leaves alone an arm a link poses: a carried body hangs limp.
    reachArm(arm, fore, hand, rest, grip, target, side, weight) {
      if (!links.holdsArm(arm)) reachArm(arm, fore, hand, rest, grip, target, side, weight);
    },
  };
}

export { FIGURE_ARM_REACH, createFigurePose, figureActor };
