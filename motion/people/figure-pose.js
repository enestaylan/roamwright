/**
 * The pose pipeline of a world's people: one call makes everything that moves a person's figure (geometry/bodies/figure-bones.js,
 * built by geometry/people/figure-body.js and rendering/people/figure-skeleton.js) frame by frame: the pose it eases into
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
 * saddle's height, H: the horse }, `hold`, `sheaths`, `robe`, `armClear`, `gearSwings`, `itemSize`, `headSize` (a child's head is larger), `lidA`, `lidRest`, `lx`, `height`,
 * `kind`); who it is (`id`, `def.look`); where it is and how it goes (`x`, `y`, `z`, `yaw`, `fixY`: a height a scene holds it at,
 * or null on the ground; `sinkIn`: metres its feet go down into soft ground, snow or mud, under the ground's height (0); `move`, `turn`, `spin`, `speed`, `fwd`, `side`, `slope`, `px`, `pz`); its pose (`pose`, `cur` and
 * `poseSpeed`: nine numbers each, `act`, `seat`, `mood`, `watch`, `lookAt`, `recoil`, `forward`, `awake`, `drawn`, `fx_`: a
 * blow of a fight's, { w, lw, ra, la, outR, outL, tw, lean, foreR, foreL, wrist, across, turn, nod, sink, shift, cover, busy });
 * where it plays (`active`, `inScene`, `space`, `built`, `primary`); and what the pipeline keeps on it from frame to frame, made
 * with these starting values: `phase`, `seed` and `breath` (its own draws), `blinkIn`, `joints` (eight 0s),
 * `expression` (five 0s), `legsOff`, `low` (null), `wasLow`, `changeT` (NaN), `ahead`, `footing`, `seated`, `standing`, `armed`, `holding`, `speech`, `hears`, `wrist`, `couch`, `spearSupport` (false), `shieldUp`, `hip`
 * (NaN), `feet` and `footGround` (null), `cloakAt` (0.05), `act`, `grasp`, `graspLeft`, `ges`, `gesDraw`, `slide` (undefined), `fall` (1, the side a body goes down on),
 * `headYaw`, `headPitch`, `headYawV`, `headPitchV`, `headWait`, `lookYaw`, `lookPitch`, `eyeYaw`, `eyePitch`, `hairX`, `hairXV`,
 * `hairZ`, `hairZV`, `gearX`, `gearXV`, `fwdWas`, `bowPull`, `loosed`, `hooked`, `bowHum`, `mounting`, `beside`, `effort`,
 * `fallSided` (whether that side has been read against the ground for room), `shoulders`, `unconscious`, `link`, `hosting`, `carryingProp`, `gearTaken` (0, false or null unless said). figureActor makes one.
 *
 * ```js
 * const { poseActor } = createFigurePose({ ground: groundAt });
 * const walker = Object.assign(figureActor(actor, { id: 'walker', look: {} }), { active: true, space: 'world', pose: 'idle', seed: 0.4 });
 * poseActor(walker, 0, dt, seconds);
 * ```
 *
 * @level whole
 * @need a person who walks, sits, talks and looks round, from one call a frame
 * @module
 */
import { createArmReach } from '../bodies/arm-reach.js';
import { BRACE_PARTS } from './biped-posture.js';
import { createHash } from '../../math/numbers/random.js';
import { createActTable } from './act-table.js';
import { createFigureArms } from './figure-arms.js';
import { createFigureAtFurniture } from './figure-at-furniture.js';
import { createBladeSlide } from './figure-blade-slide.js';
import { createLegsOverGround } from './legs-over-ground.js';
import { createFigureBodyPlace } from './figure-body-place.js';
import { createFigureFall } from './figure-fall.js';
import { createFigureGroundChange } from './figure-ground-change.js';
import { createFigureGaze } from './figure-gaze.js';
import { createFigureGestures } from './figure-gestures.js';
import { createFigureHead } from './figure-head.js';
import { createFigureLegs } from './figure-legs.js';
import { createFigureLinks } from './figure-links.js';
import { createFigureLocomotion } from '../walking/figure-locomotion.js';
import { isFlier } from '../walking/walk-sums.js';
import { TOP_PACE } from '../walking/walk-sums.js';
import { FIGURE_STRIDE } from '../walking/figure-stride.js';
import { GAIT_STYLES, GAIT_VARIETY, ROBED_GAIT } from '../walking/gait-styles.js';
import { createBeastFright } from '../animals/beast-fright.js';
import { createFigureMount } from './figure-mount.js';
import { getDown, getUp, mountOnceRound } from './figure-mount-up.js';
import { createBodyAttention } from './body-attention.js';
import { createFigurePoseFrame } from './figure-pose-frame.js';
import { takePose } from '../bodies/figure-pose-table.js';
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
 * @param {object} figure - What rendering/people/figure-skeleton.js createFigureAssembler's assembleFigure returned.
 * @param {object} [options]
 * @param {string} [options.id] - Its name.
 * @param {object} [options.look] - The look it was built from (`def.look`).
 * @param {number} [options.seed=0.5] - Its own draw in [0, 1): which way it falls, how its knees splay, its habits' times.
 * @param {number} [options.phase=0] - Where its idle sway and stride begin, radians.
 * @param {number} [options.breath=0] - Where its breath begins, radians.
 * @param {number} [options.blinkIn=2] - Seconds to its first blink.
 * @param {number} [options.x=0] - Metres.
 * @param {number} [options.z=0] - Metres.
 * @param {number} [options.yaw=0] - Radians: 0 faces +z.
 * @returns {object} The actor.
 */
function figureActor(figure, { id = '', look = {}, seed = 0.5, phase = 0, breath = 0, blinkIn = 2, x = 0, z = 0, yaw = 0 } = {}) {
  const built = figure;
  return {
    id,
    def: { look },
    group: built.group,
    backSeat: built.backSeat ?? null,
    carrySocket: built.carrySocket ?? null,
    carryPoint: built.carryPoint ?? null,
    root: built.root || null,
    pelvis: built.pelvis || null,
    chest: built.chest || null,
    head: built.head || null,
    armL: built.armL || null,
    armR: built.armR || null,
    foreL: built.foreL || null,
    foreR: built.foreR || null,
    handL: built.handL || null,
    handR: built.handR || null,
    legL: built.legL || null,
    legR: built.legR || null,
    shinL: built.shinL || null,
    shinR: built.shinR || null,
    footL: built.footL || null,
    footR: built.footR || null,
    toesL: built.toesL || null,
    toesR: built.toesR || null,
    cloak: built.cloak || null,
    cloakLow: built.cloakLow || null,
    capeL: built.capeL || null,
    capeR: built.capeR || null,
    capeOut: built.capeOut || 0,
    worn: built.worn,
    sheath: built.sheath,
    itemR: built.itemR,
    itemL: built.itemL,
    openR: built.openR || null,
    openL: built.openL || null,
    gripR: built.gripR || null,
    gripL: built.gripL || null,
    hairBone: built.hairBone || null,
    blown: built.blown ?? 1,
    lid: built.lid || null,
    jaw: built.jaw || null,
    face: built.face || null,
    bow: built.bow || null,
    rig: built.rig || null,
    hi: built.hi || null,
    lo: built.lo || null,
    mount: built.mount ? { y: built.mount.seat, H: built.mount } : null,
    hold: built.hold || null,
    sheaths: built.sheaths || null,
    robe: !!built.robe,
    armClear: built.armClear || 0,
    habits: built.habits ?? null,
    gearSwings: !!built.gearSwings,
    itemSize: built.itemSize ?? 1,
    headSize: built.headSize ?? 1,
    lidA: built.lidA || 0,
    lidRest: built.lidRest, // how far the lids are drawn down at rest; undefined: as naturalEyelidClosure has it
    lx: built.lx || 0.1,
    rightHanded: !!built.rightHanded, // its bones hang in a mirrored frame (body-side.js)
    height: built.height,
    kind: built.kind,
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
    jawRelease: null,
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
    support: null,
    cur: [0, 0, 0, 0, 0, 0, 0, 0, 0],
    poseSpeed: [0, 0, 0, 0, 0, 0, 0, 0, 0],
    act: null,
    seat: null,
    mood: null,
    walks: null, // the gait a scene has it walk in (gait-styles.js) in place of its own, and the leg it spares: 'left', 'right'
    lame: null,
    uneven: false, // whether its gait spares or stiffens a leg, or bends its back (figure-locomotion.js tells it)
    warp: 0, // how far a power has wrenched the body out of its shape, and how far it is going (figure-warp.js)
    warpTo: 0,
    watch: null,
    lookAt: null,
    recoil: 0,
    forward: false,
    awake: false,
    curled: false, // lying curled up on the side (`setFigurePose`'s 'curled')
    drawn: false,
    fx_: null,
    phase,
    seed,
    breath,
    ribs: 0,
    blinkIn,
    joints: [0, 0, 0, 0, 0, 0, 0, 0],
    expression: [0, 0, 0, 0, 0],
    legsOff: 0,
    low: null, // the posture its legs are held in, and how it changes (posture-change.js)
    wasLow: null,
    changeT: NaN,
    ahead: 0,
    footing: 0,
    seated: 0,
    standing: 0,
    armed: false,
    holding: 0,
    speech: 0,
    hears: 0, // how far it listens to one who speaks
    wrist: 0,
    couch: 0,
    spearSupport: false,
    shieldUp: 0,
    hip: NaN,
    feet: null,
    footGround: null,
    striding: false,
    near: null, // the furniture about it (figure-at-furniture.js)
    afoot: false, // whether its feet have their places on the ground, standing or walking
    cloakAt: 0.05,
    cloakV: 0,
    cloakLowAt: 0,
    cloakLowV: 0,
    grasp: 0,
    graspLeft: false,
    gesturing: false, // whether a gesture has its arms
    ges: null,
    gesDraw: null,
    strikeTime: 0,
    works: 0,
    chestTwist: 0,
    heedLean: 0,
    drifts: 0,
    brace: new Array(BRACE_PARTS).fill(0), // the hand and trunk that help it up or down (biped-posture.js)
    skirtPitch: 0,
    reinL: false, // whether each hand has closed on the reins (figure-mount.js)
    reinR: false,
    wasTalking: 0,
    talkOrigin: 0,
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
    rounding: null, // on its way round the horse that stands beside it (figure-round-horse.js)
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
    atRest: NaN, // how far the legs of a body lying down have relaxed, 0 to 1; unknown before it is first posed
    curl: NaN, // how far someone lying has curled up, 0 to 1; unknown before it is first posed
    onHands: NaN, // how far a crawler lies along the slope under hands and knees, 0 to 1; unknown before it is first posed
    stood: true, // whether it stood on its feet before it went down, which then keep their place
    falls: null, // a fall or a leap under way, or the pose the ground gave it (figure-fall.js)
    rising: false, // whether it is on its way up from a seat, a knee or the ground, its legs not yet under it
    settled: false, // whether its height is the one it had a frame ago, and not one it was just set down at
    away: null, // where what it carries is while it is out of the hand (figure-put-away.js)
  };
}

/**
 * Everything that moves a world's people, bound to the world's ground, wind, clock and creatures.
 * @param {object} [options]
 * @param {function(number, number): number} [options.ground] - The ground's height (metres) at (x, z) in the place shown;
 *   flat at 0 by default.
 * @param {function(number, number, number): boolean} [options.collide] - Whether a circle of a radius (metres) at (x, z) meets
 *   what a walker may not pass through; nothing, by default.
 * @param {function(number, number, number): ?{x: number, z: number}} [options.pushOut] - Where such a circle is free of it, or null:
 *   a falling body slides down walls by it (fall-obstacles.js). Without it, it passes them.
 * @param {function(): object[]} [options.others] - The people of the place, whom nobody falls through.
 * @param {function(): import('../../geometry/props/furniture-tops.js').FurnitureTop[]} [options.tops] - Where the place's tables, benches, beds and rails have
 *   their tops, which people keep out of and lay their arms on (figure-at-furniture.js); none by default.
 * @param {function(): boolean} [options.indoors] - Whether the place shown is indoors, out of the wind; never, by default.
 * @param {{x: number, z: number, speed: number, gust: number}} [options.wind] - The wind (motion/weather/wind.js), read each frame;
 *   still air by default.
 * @param {function(): number} [options.clock] - The page's time in seconds (for a cloak's ripple and a gust's).
 * @param {function(number, number, number=): number} [options.hash] - The world's repeatable hash in [0, 1) (math/numbers/random.js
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
 *   its place; flees(a): how many metres it runs from a blast or a scream in a scene, 0 for one that stands its ground }.
 * @param {function(object): boolean} [options.still] - Whether an actor never fidgets or breathes (beside a look with a
 *   `skull`): none, by default.
 * @param {Object<string, number>} [options.topPace] - Metres a second nobody is sent faster than (figure-locomotion.js TOP_PACE).
 * @param {import('../../runtime/kinds/kinds.js').KindList} [options.kinds] - The world's own list of kinds, where a page has more than one world: a
 *   creature's row says whether it walks on legs and how fast it goes (cast-kinds.js), and a movement's row with an `act` (motion/people/movement.js) is an act its people do
 *   beside FIGURE_ACTS.
 * @param {{foot: object, pace: object}} [options.stride] - The stride's tuning (figure-stride.js FIGURE_STRIDE).
 * @param {Object<string, object>} [options.gaits] - The ways people walk, by name (gait-styles.js GAIT_STYLES, or a world's own).
 * @param {function(object): string} [options.gaitOf] - The name of the gait an actor walks in, read once for it (a soldier
 *   marches, a priest keeps a measured pace); 'plain' for everyone by default. gaitChanged(a) reads it again.
 * @param {object} [options.gaitVariety] - How far each person's walk strays from its gait (gait-styles.js GAIT_VARIETY).
 * @param {object} [options.robed] - How a robe holds a stride in (gait-styles.js ROBED_GAIT).
 * @returns {object} poseActor(a, i, dt, t): moves, poses and animates one visible actor (the i-th of the cast: its index keys
 *   what the pipeline keeps for it) for a frame of dt seconds at the page's time t, after travel(a, dt) has moved it;
 *   applyActorLinks(dt): once a frame after the whole cast is posed; keepClear(a, dt): for each last of all, its arms kept out of the furniture. And what a world's scenes ask of its people: newMove,
 *   travel, faceTo, gaitChanged, motionOf (figure-locomotion.js); takePose; startAct(a, name, delay) and acts (the table); gaze, heed,
 *   setGaze, lookOf, blast (figure-gaze.js); setAfoot, getUp, getDown (figure-mount.js, figure-mount-up.js);
 *   horseCue(a, kind, options): direct a scene mount. Kinds are 'rear', 'buck', 'toss', 'stamp', 'shy', 'founder', 'bolt', 'lead', 'hold',
 *   'throw' and 'body'. Bolt, throw and body take world x/z and may specify peak speed (metres per second).
 *   Lead takes an actor and optional across offset (metres). Hold releases the lead. Throw and body wait for a lethal strike
 *   unless the rider is already dead or a recovery pose is supplied. Throw and founder take side (-1 or 1) and outcome
 *   (the rider's landing pose, or the one they get up into). A founder also takes `killed` (the horse lies dead: when the rider dies, by
 *   default) and `fallen` (it lies from the start), and both may take `landed`, as a fall does. Body may take headless. Link the figures with linkActors, setDown, unlinkActor,
 *   clearActorLinks, and hold a fixed point with both hands with gripAt, releaseGrip (figure-links.js); closeHand, openHand, inHand, takeGear, giveGear (figure-arms.js); reachArm, which leaves an arm a link poses
 *   to the link. fall(a, how): someone falls, or leaps down (figure-fall.js createFigureFall).
 */
function createFigurePose({
  ground = FLAT,
  collide,
  pushOut,
  others,
  tops,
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
  topPace = TOP_PACE,
  kinds,
  stride = FIGURE_STRIDE,
  gaits = GAIT_STYLES,
  gaitOf,
  gaitVariety = GAIT_VARIETY,
  robed = ROBED_GAIT,
} = {}) {
  const acts = createActTable(kinds);
  const flier = actor => isFlier(creatures, actor);
  const locomotion = createFigureLocomotion({
      ground,
      collide,
      topPace,
      kinds,
      creatures,
      stride,
      gaits,
      gaitOf,
      gaitVariety,
      robed,
    }),
    { motionOf } = locomotion,
    gaze = createFigureGaze({ hash }),
    gestures = createFigureGestures({ hash, caption }),
    seat = createFigureSeat({ ground, seatHere, tableAt: (a, on) => furniture.tableAt(a, on) }),
    furniture = createFigureAtFurniture({
      tops,
      ground,
      placedSeat: seat.placedSeat,
      onTable: seat.onTable,
      holdsArm: arm => links.holdsArm(arm),
    }),
    blade = createBladeSlide({ reachArm }),
    arms = createFigureArms({ ...gestures, seat, blade, flier, dropInto, ground }),
    steps = {
      reachArm,
      seat,
      furniture,
      ground,
      motionOf,
      arms,
      blade,
      gaze,
      legs: createFigureLegs({ motionOf, stride: locomotion.stride, gaitOf: locomotion.gaitOf, seat }),
      head: createFigureHead({ lookOf: gaze.lookOf, hash, caption, random }),
      mount: createFigureMount({ ground, hoofbeat, reachArm, hands: arms, collide, fall: (a, how) => falling.fall(a, how) }),
      keepLegsOverGround: createLegsOverGround({ ground }),
      body: createFigureBodyPlace({ motionOf, ground, indoors, wind, clock, tops, creatures }),
      sway: createFigureSway({ motionOf, indoors, wind, clock }),
    },
    links = createFigureLinks({ reachArm, hands: arms, ground }),
    groundChange = createFigureGroundChange({ ground, takePose }),
    falling = createFigureFall({
      ground,
      takePose,
      letGo: links.unlinkActor,
      leaveSaddle: steps.mount.actions.leaveSaddle,
      getUp: groundChange.rise,
      pushOut,
      others,
    });
  steps.falling = falling;
  steps.takeFright = createBeastFright({
    noticed: gaze.noticed,
    mounts: steps.mount.actions,
    creatures,
    newMove: locomotion.newMove,
    collide,
    hash,
  });
  steps.turnBody = createBodyAttention({
    gaze: gaze.gaze,
    hash,
    holdsFast: a => links.holdsArm(a.armL) || links.holdsArm(a.armR),
  });
  return {
    poseActor: createFigurePoseFrame(steps, { creatures, still }),
    applyActorLinks(dt) {
      links.applyActorLinks(dt);
      steps.mount.actions.poseLeads(dt);
    },
    keepClear: furniture.keepClear,
    clearActorLinks: links.clearActorLinks,
    gripAt: links.gripAt,
    releaseGrip: links.releaseGrip,
    linkActors: links.linkActors,
    setDown: links.setDown,
    unlinkActor: links.unlinkActor,
    newMove: locomotion.newMove,
    setCarrier: locomotion.setCarrier,
    carriedAhead: locomotion.carriedAhead,
    fall: falling.fall,
    travel(a, dt) {
      if (a.inScene && (a.mount || a.beside || a.loose)) steps.mount.actions.travel(a, dt); // the horse goes its own way
      if (!a.falls) groundChange.watch(a, dt);
      if (a.falls && falling.travel(a, dt)) return;
      if (a.rounding) mountOnceRound(a, dt);
      locomotion.travel(a, dt);
    },
    faceTo: locomotion.faceTo,
    gaitChanged: locomotion.gaitChanged,
    motionOf,
    takePose(a) {
      takePose(a);
      motionOf(a).crawl = 0;
    },
    acts: acts.table,
    startAct: acts.startAct,
    gaze: gaze.gaze,
    heed: gaze.heed,
    setGaze: gaze.setGaze,
    blast: gaze.blast,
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
