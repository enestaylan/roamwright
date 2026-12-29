/**
 * Performs a scene's script: each step `[seconds, verb, ...]` told to the figures, their hands and horses, the props, the air
 * and the effects that carry it out. A world passes what it has of each, and adds verbs of its own.
 *
 * Places in a step are metres from the scene's anchor; a height or a point is written as `runtime/films/scene-script.js` reads it.
 * An actor, a prop or a place is named by its id.
 *
 * ```js
 * const shown = [],
 *   coverage = { coverArrival() {}, coverCue() {}, coverPose() {}, coverQuiet() {} };
 * const performer = createScenePerformer({
 *   ...{ playback: { t: 0, A: { x: 0, y: 0, z: 0 } }, actors: {}, figures: {}, coverage, combat: {}, effects: {}, air: {}, crowds: {} },
 *   ...{ points: { height: y => y }, props: { show: name => shown.push(name) }, getSpace: () => ({ id: 'world' }) },
 * });
 * ```
 *
 * @level world
 * @need a script's steps carried out: walk there, take the cup, turn round, say this
 * @module
 */
import * as THREE from 'three';
import { cycleDelta } from '../../math/numbers/periodic.js';
import { clamp } from '../../math/numbers/scalar.js';
import { sideToMount } from '../walking/figure-round-horse.js';
import { applyBurstWear, isSceneSeat, sceneSeat, stepMounts, stepWalksOn } from '../../runtime/films/scene-script.js';
import { createFigureContact } from '../people/figure-contact.js';
import { setFigurePose } from '../bodies/figure-support.js';

const COLUMN_SEEN = 1200; // metres from which a scene's column of smoke or fire still rises (a city burning on the skyline)
/** Metres somebody must go for the others to mind it, and for a shot to cut in to it. */
export const WALK_WORTH_SEEING = 1.5;
const RAIN_COMES = 3; // seconds a rain takes to come on, unless its step says
const SHOWN_LATE = 1.5; // seconds into a scene from which someone who appears has come in, and was not there from the start
// Bursts that shake the ground where they strike at BLAST_SIZE and over, and dust where a great deal of it is thrown up.
const BLAST_KINDS = ['fire', 'earth', 'dark', 'violet', 'ice', 'green', 'white'];
const BLAST_SIZE = 0.9,
  DUST_BLAST_SIZE = 3,
  BLAST_NOTICED = [8, 8]; // metres within which people start at one, and how many more for each size
const THROWN = { flies: 0.34, leaves: 0.14 }; // seconds a thrown blade is on its way, and after which it leaves the hand
const FALL_SEEN = 2.5; // seconds in which no closer shot cuts into a fall
/** Moods too quiet to be minded, or to cut to a face for. */
export const PLAIN_MOODS = new Set(['calm', 'focus', 'grim']);

/**
 * Binds the verbs of a scene's script to a world.
 *
 * | Verb | Step after its time |
 * | --- | --- |
 * | `move`, `back` | who, x, z, seconds, height, `'ride'` |
 * | `place`, `face` | who, x, z, (height, toward x, toward z) |
 * | `deck` | who, x, z, seconds: a move in the frame of the prop that carries the scene |
 * | `pose`, `act`, `look`, `mood` | who, pose or act or target or mood, (seat or whom); a knife that is thrown at somebody (`'throw'`) flies |
 * | `gait` | who, the gait they walk in from here (`gait-styles.js`, or null for their own), the leg spared (`'left'`, `'right'`) |
 * | `show`, `hide`, `wash`, `warp` | who, (share of the warp) |
 * | `fall` | who, how it starts (`fall-acting.js` FALL_STARTS, or `'leap'`), { `to` or `way`: [x, z], `from`: whom it goes away from, `y`, `water`, `outcome`, `awake`, `totter`, `turn` } (figure-fall.js) |
 * | `take`, `arm`, `grip` | who, whose gear (or x, height, z, seconds) |
 * | `mount`, `dismount`, `horse` | who, (what the horse does, its options) |
 * | `couple`, `uncouple`, `setdown` | who, host, kind, seconds, partner (or x, height, z, toward x, toward z, seconds) |
 * | `attack`, `spring`, `duel` | who, whom, how it ends (or seconds, how it ends, pace) |
 * | `prop` | name, then `show`, `wear` (who, a joint, or `'horse'`: the beast beside them), `hand`, `lay`, `roll`, `throw`, `tie`, `hide`, `leave` or `to` and its own values |
 * | `burst`, `column`, `beam`, `shoot`, `blade`, `shake`, `flash` | kind, where or who, and the size of it |
 * | `air`, `overcast`, `rain`, `hour` | how much, 0 to 1 (rain: seconds to come on), or the hour (`true`: at once) |
 * | `fade`, `master` | seconds to black, at black and back; seconds the scene's own camera holds |
 * | `state`, `anchor`, `cue` | the space's state, the place the scene moves to, whatever the scene's set listens for |
 *
 * @param {object} options
 * @param {object} options.playback The scene being played, read as it changes: `ev` (its record: `n`, `cast`, `steps`, `space`,
 *   `carriedBy`), `t` (seconds into it), `si` (index of the next step), `A` (its anchor), `l` (where its lens looks from) and
 *   `spaceState` (the space's own state, kept here when a step raises another).
 * @param {Record<string, object>} options.actors Actor table by id.
 * @param {object} options.points `position(spec, out)`, `height(spec, x, z)` and `anchorAt(ev, key, out)`.
 * @param {object} options.figures What moves the cast: `turnActor`, `actorMoveTo`, `actorPlace`, `startAct`, `fall`, `getDown`, `getUp`,
 *   `giveGear`, `takeGear`, `gripAt`, `releaseGrip`, `horseCue`, `linkActors`, `unlinkActor`, `setDown`, `setCarrier`, `heed`, and
 *   `blast(x, y, z, reach)`, which has those near a burst start at it, if they can.
 * @param {object} options.props The scene's props, as `rendering/films/scene-props.js` answers them: `show`, `wear`, `inHand`, `lay`,
 *   `roll`, `throwProp`, `tie`, `hide`, `leave`, `moveTo`, `carrierPosition`.
 * @param {object} options.coverage The closer shots, as `rendering/camera/scene-coverage.js` answers them: `coverArrival`, `coverCue`,
 *   `coverPose`, `coverQuiet`.
 * @param {object} options.combat The blows, as `motion/fights/melee-combat.js` answers them: `combat`, `startAttack`, `startDuel`.
 * @param {object} options.effects `burst`, `scar`, `wear`, `beam`, `projectile`, `blade`, `flash`, `impulse`, `boom`, `fade`,
 *   `shaken` (the record whose `shake`, `shakeT` and `shakeDur` the camera reads) and `sites` (the list its columns join).
 * @param {object} options.air The day and weather a scene sets: `override`, `ovTarget`, `time`, `sceneDust`, `sceneOvercast`,
 *   `sceneRain`, `sceneRainComes`.
 * @param {object} [options.crowds] The land's own people, whom a scene may frighten or have make way: `alarm(x, z, reach, along)`,
 *   `startle(x, z, reach)` and `part(x0, z0, x1, z1, options)` (`crowd-alarms.js`'s, at the crowd's own clock).
 * @param {() => object} options.getSpace The space being shown: `id`, and `stateNow()` and `setState(name)` if it has states.
 * @param {(share: number) => void} [options.onOvercast] The sky clouds over, or clears.
 * @param {(x: number, z: number) => void} [options.onAnchor] The scene has moved to another place.
 * @param {(actor: object, where: { x: number, y: number, z: number, speed: number, seconds: number, awake: boolean }) => void} [options.onLeft]
 *   Someone who falls is held by nothing any more, and has so many seconds to the ground.
 * @param {(actor: object, where: { x: number, y: number, z: number, speed: number, wet: boolean }) => void} [options.onLanded] Someone
 *   who fell has met the ground, or the water (what it throws up, and its sound).
 * @param {(step: any[], anchor: object) => void} [options.onCue] A step for what the scene's set moves itself.
 * @param {(step: any[], anchor: object) => void} [options.onStep] Every step, once done (what it throws up, and its sound).
 * @param {Record<string, (step: any[], anchor: object, actor?: object) => void>} [options.verbs] The world's own verbs, by name.
 * @param {string[]} [options.blastKinds] Bursts that shake the ground where they strike.
 * @returns {{ runStep: (step: any[]) => void, clearColumns: () => void, verbs: string[], propVerbs: string[] }} `runStep` performs
 *   one step; `clearColumns` puts out the columns of smoke and fire the scene raised; `verbs` and `propVerbs` name every verb it
 *   knows, the world's own among them, and all that can be done with a prop.
 */
export function createScenePerformer({
  playback,
  actors,
  points,
  figures,
  props,
  coverage,
  combat,
  effects,
  air,
  crowds,
  getSpace,
  onOvercast,
  onAnchor,
  onLeft,
  onLanded,
  onCue,
  onStep,
  verbs = {},
  blastKinds = BLAST_KINDS,
}) {
  const { turnActor, actorMoveTo, actorPlace, startAct, heed } = figures,
    { coverArrival, coverCue, coverPose, coverQuiet } = coverage,
    blasts = new Set(blastKinds),
    at = new THREE.Vector3(); // where a step's burst, column or throw is
  const perform = createFigureContact({ turnActor, actorMoveTo, startAct });

  // Two of the cast at something together: a shot of the pair, and both of them minded by the rest.
  function pair(a, b) {
    coverCue(playback.t, a, 'pair', b);
    heed(b);
    heed(a);
  }

  // The beast standing by an actor, as the wearer of a load lashed to it.
  const beastBeside = a => ({ x: a.x, y: a.y, z: a.z, group: a.beside?.H.mesh, horse: a.beside?.H.mesh });

  const propVerbs = {
    show: (s, A) => props.show(s[2], A.x + s[4], points.height(s[5], A.x + s[4], A.z + s[6]), A.z + s[6], s[7]),
    // a joint of the wearer's, or 'horse': the beast standing by them, to which a load is lashed
    wear: s => props.wear(s[2], s[5] === 'horse' ? beastBeside(actors[s[4]]) : actors[s[4]], s[5]),
    // optional size, seconds to make contact, and hand or kind of exchange
    hand: s => props.inHand(s[2], actors[s[4]], s[5], s[6], s[7]),
    lay: (s, A) => props.lay(s[2], A.x + s[4], points.height(s[5], A.x + s[4], A.z + s[6]), A.z + s[6], s[7], s[8]),
    roll: (s, A) => props.roll(s[2], A.x + s[4], A.z + s[5], s[6]),
    throw: s => {
      points.position(s[4], at);
      props.throwProp(s[2], at.x, at.y, at.z, s[5], s[6] !== false);
    },
    // [seconds, 'prop', name, 'tie', who, who, ...]: a who may be a point made fast, [x, y, z] from the anchor
    tie: (row, A) =>
      props.tie(
        row[2],
        row.slice(4).map(end => {
          if (!Array.isArray(end)) return actors[end];
          const x = A.x + end[0],
            z = A.z + end[2];
          return new THREE.Vector3(x, points.height(end[1], x, z), z);
        }),
      ),
    hide: s => props.hide(s[2]),
    leave: s => props.leave(s[2]), // left where it is, as it lies
    to: (s, A) => props.moveTo(s[2], A.x + s[4], points.height(s[5], A.x + s[4], A.z + s[6]), A.z + s[6], s[7], s[8]),
  };

  function move(row, A, a) {
    let x = A.x + row[3],
      z = A.z + row[4];
    if (a.beside && stepMounts(playback.ev.steps, playback.si, row)) [x, z] = sideToMount(a.beside, x, z);
    const far = Math.hypot(x - a.x, z - a.z) >= WALK_WORTH_SEEING;
    actorMoveTo(a, x, z, row[5], row[6] === undefined ? undefined : points.height(row[6], x, z), {
      on: stepWalksOn(playback.ev.steps, playback.si, row), // walks on to another place, with no halt between the two
      back: row[1] === 'back',
      // people in a boat that sets off with them and takes as long are carried, not walking
      ride: row[7] === 'ride',
    });
    if (far && !a.move.ride) {
      coverCue(playback.t, a, 'full');
      heed(a);
    }
  }

  function attack(s, _A, a) {
    const b = actors[s[3]];
    combat.startAttack(a, b, s[4] || 'parry', s[5]); // one blow: 'parry' | 'dodge' | 'hit' | 'kill'
    pair(a, b);
  }

  const known = {
    move,
    back: move,
    pose(row, _A, a) {
      setFigurePose(a, row[3], row[4]);
      if (isSceneSeat(row[4])) a.seat = sceneSeat(row[4], playback.ev.space); // [seconds, 'pose', who, 'sit', 0.45 | { y, table }]: what they sit on
      coverPose(playback.t, a, row[3]);
      heed(a);
    },
    // Has someone do something once (figure-acts.js), to another if there is one: they turn to them, who answer a blow or a gift.
    act(row, _A, a) {
      const b = typeof row[4] === 'string' ? actors[row[4]] : null;
      if (!perform(a, row[3], b)) return;
      const thrown = row[3] === 'throw' && b && a.hold?.shoots; // what they hold is thrown for it, and lodges
      if (thrown === 'knife') effects.projectile(thrown, a.id, b.id, THROWN.flies, THROWN.leaves);
      coverCue(playback.t, a, b ? 'pair' : 'close', b);
      if (b) heed(b);
      heed(a);
    },
    // [seconds, 'fall', who, how it starts, { to: [x, z], way: [x, z], from: who, y, water, outcome, awake, totter, turn }]: the
    // body goes by its own weight, and takes as long as its height does (fallSeconds in free-fall.js)
    fall(row, A, a) {
      const how = row[4] ?? {},
        { to, from } = how,
        x = to ? A.x + to[0] : a.x,
        z = to ? A.z + to[1] : a.z,
        by = from && actors[from];
      figures.fall(a, {
        ...how,
        start: row[3],
        to: to && [x, z],
        way: by ? [a.x - by.x, a.z - by.z] : how.way,
        y: how.y === undefined ? undefined : points.height(how.y, x, z),
        water: how.water === undefined ? undefined : points.height(how.water, x, z),
        left: onLeft,
        landed: onLanded,
      });
      coverQuiet(playback.t, FALL_SEEN);
      heed(a);
    },
    master: s => coverQuiet(playback.t, s[2]), // no closer shot meanwhile, the script's own camera holds
    fade: s => effects.fade(s[0], s[2], s[3], s[4]), // seconds to black, at black, and back to the picture
    look(s, _A, a) {
      // a person, a point of the world's or [x, y, z]; or nothing, to look where the scene leads
      a.watch = s[3] ? actors[s[3]] || points.position(s[3], new THREE.Vector3()) : null;
    },
    wash: (_s, _A, a) => effects.wear(a, -1, 1, 0, -1), // the sea or a downpour rinses off dust and soot and leaves the skin wet
    warp(s, _A, a) {
      a.warpTo = s[3]; // 0..1: a power wrenching the body out of its shape, or letting it go (figure-warp.js)
    },
    mood(s, _A, a) {
      a.mood = s[3]; // an expression: smile, anger, fear, wonder, grief, focus, grim, wry, slack, scream, or calm
      if (PLAIN_MOODS.has(s[3])) return;
      coverCue(playback.t, a, 'close');
      heed(a);
    },
    gait(s, _A, a) {
      a.walks = s[3] ?? null;
      a.lame = s[4] ?? null;
    },
    face: (s, A, a) => turnActor(a, Math.atan2(A.x + s[3] - a.x, A.z + s[4] - a.z)),
    // the hour moves on within the scene (dusk falls, night comes): it glides there, or at a cut to another place and day
    // ([seconds, 'hour', hour, true]) it is there at once; [seconds, 'hour', hour, false, taken] glides there slowly, as a
    // dawn comes, over the seconds `taken`
    hour(row) {
      if (air.override < 0 || row[3]) air.override = row[3] ? row[2] : air.time;
      air.ovTarget = row[2];
      air.ovPace = row[4] ? Math.abs(cycleDelta(air.override, row[2])) / row[4] : 0;
    },
    // [seconds, 'take', who, whose]: the weapon a dead hand let fall is taken up and gone from the ground; or what a living
    // hand holds, or wears put away on the back or at the hip, is taken from it
    take(s) {
      const b = actors[s[3]];
      if (b) figures.takeGear(b);
    },
    // [seconds, 'arm', who]: what they carry, put away by a 'take', is theirs again
    arm(_s, _A, a) {
      if (a) figures.giveGear(a);
    },
    // the air thickens with blown dust, or clears: 0..1 (a scene's `dust` is its air from the start)
    air(s) {
      air.sceneDust = s[2];
    },
    // the sky clouds over, or clears: 0..1 (a scene's `overcast` is its sky from the start)
    overcast(s) {
      air.sceneOvercast = s[2];
      onOvercast?.(s[2]);
    },
    // it begins to rain, or stops: 0..1, and seconds to come on (a scene's `rain` falls from the start)
    rain(s) {
      air.sceneRain = s[2];
      air.sceneRainComes = s[3] ?? RAIN_COMES;
    },
    mount: (_s, _A, a) => figures.getUp(a), // a rider on foot gets into the saddle of the horse beside them,
    dismount: (_s, _A, a) => figures.getDown(a), // and one in the saddle gets down and stands by it
    // [seconds, 'horse', owner, action, { to: [x, z], leader, across, speed, side, outcome, headless, killed, fallen }]
    horse(row, A, a) {
      const options = row[4],
        to = options?.to;
      figures.horseCue(a, row[3], {
        x: to ? A.x + to[0] : undefined,
        z: to ? A.z + to[1] : undefined,
        leader: options?.leader ? actors[options.leader] : null,
        across: options?.across,
        speed: options?.speed,
        side: options?.side,
        outcome: options?.outcome,
        headless: options?.headless,
        killed: options?.killed,
        fallen: options?.fallen,
        landed: onLanded,
      });
    },
    show(_s, _A, a) {
      a.active = true;
      if (a.beside) a.beside.H.mesh.visible = true;
      if (playback.t > SHOWN_LATE) coverArrival(playback.t);
    },
    hide(_s, _A, a) {
      a.active = false;
      // a horse a rider got down from stands in the world, not in the rider's figure, so it goes with them by hand
      if (a.beside) a.beside.H.mesh.visible = false;
    },
    // [seconds, 'place', who, x, z, height, toward x, toward z]: with no way to face they keep the one they have
    place(row, A, a) {
      const x = A.x + row[3],
        z = A.z + row[4],
        way = row[6] === undefined ? a.yaw : Math.atan2(row[6] - row[3], row[7] - row[4]);
      actorPlace(a, x, z, way, row[5] == null ? undefined : points.height(row[5], x, z));
      if (playback.ev.carriedBy) figures.setCarrier(a, props.carrierPosition(playback.ev.carriedBy));
      setFigurePose(a, 'idle', 'rise');
    },
    deck(s, _A, a) {
      const position = props.carrierPosition(playback.ev.carriedBy);
      actorMoveTo(a, position.x + s[3], position.z + s[4], s[5]);
    },
    // [seconds, 'burst', kind, where, count, size, speed, 'burns']: a burst that burns (dark sorcery that scorches) says so
    burst(row) {
      coverQuiet(playback.t);
      points.position(row[3], at);
      const kind = row[2],
        size = row[5] || 1,
        burns = row[7] === 'burns';
      effects.burst(kind, at.x, at.y, at.z, row[4], size, row[6]);
      effects.scar(kind, at.x, at.y, at.z, size, burns);
      applyBurstWear(playback.ev?.cast, actors, { kind, target: row[3], x: at.x, z: at.z, size, addWear: effects.wear, burns });
      if ((blasts.has(kind) && size >= BLAST_SIZE) || (kind === 'dust' && size >= DUST_BLAST_SIZE)) {
        effects.impulse(at.x, at.y, at.z, clamp(size * 0.24, 0.22, 0.95));
        const reach = BLAST_NOTICED[0] + BLAST_NOTICED[1] * size;
        figures.blast?.(at.x, at.y, at.z, reach);
        crowds?.startle?.(at.x, at.z, reach);
      }
    },
    // a standing column of smoke or fire for the rest of the scene: [seconds, 'column', 'smoke' | 'fire', where, size, rate,
    // dark, heat] (heat: how much a smoke's root glows with the fire under it)
    column(row) {
      points.position(row[3], at);
      effects.sites.push({
        space: getSpace().id,
        type: row[2],
        x: at.x,
        y: at.y,
        z: at.z,
        size: row[4],
        rate: row[5],
        dark: row[6],
        heat: row[7],
        far: COLUMN_SEEN,
        scene: true,
      });
    },
    beam(s) {
      coverQuiet(playback.t);
      effects.beam(s[2], s[3], s[4], s[5]);
    },
    // [seconds, 'shoot', 'arrow' | 'quarrel' | 'knife', from, to, flight seconds]: a shaft that lodges in an actor it is shot at
    // (in the shield, if they stand guarding with one) and stays there for the rest of the scene
    shoot: s => effects.projectile(s[2], s[3], s[4], s[5]),
    // [seconds, 'blade', who, burst kind, for seconds, bursts a second, size]: the blade in their hand burns
    blade: (s, _A, a) => effects.blade(a, s[3], s[4], { rate: s[5], size: s[6] }),
    // [seconds, 'shake', how hard, seconds]
    shake(row) {
      const { shaken } = effects,
        lens = playback.l;
      coverQuiet(playback.t);
      shaken.shake = row[2];
      shaken.shakeT = shaken.shakeDur = row[3];
      effects.impulse(lens.x, lens.y, lens.z, clamp(row[2] * 1.1, 0.25, 1.0));
      effects.boom(clamp(row[2] * 1.4, 0.2, 1));
    },
    flash: s => effects.flash(s[2], s[3], playback.l),
    // [seconds, 'state', name]: the space raises one of its own states (a wreck after the storm); the scene's end gives back
    // the one it had
    state(row) {
      const space = getSpace();
      if (playback.spaceState === null) playback.spaceState = space.stateNow?.() ?? null;
      space.setState?.(row[2]);
    },
    // [seconds, 'couple', who, host, kind, seconds to take hold, partner]
    couple: (s, _A, a) => figures.linkActors(a, actors[s[3]], s[4], s[5], actors[s[6]]),
    uncouple: (_s, _A, a) => figures.unlinkActor(a),
    // [seconds, 'setdown', who, x, y, z, toward x, toward z, seconds]: a travois's head end rested at a place, its tail behind
    setdown(row, A, a) {
      const x = A.x + row[3],
        z = A.z + row[5];
      figures.setDown(a, x, points.height(row[4], x, z), z, Math.atan2(row[6] - row[3], row[7] - row[5]), row[8]);
    },
    // [seconds, 'grip', who, x, y, z, seconds to take hold]: both hands close on a fixed point (a sword driven into the ground,
    // a stake), the left over the right; [seconds, 'grip', who] lets go
    grip(row, A, a) {
      if (row[3] == null) {
        figures.releaseGrip(a);
        return;
      }
      const x = A.x + row[3],
        z = A.z + row[5];
      figures.gripAt(a, x, points.height(row[4], x, z), z, row[6]);
    },
    // [seconds, 'alarm', [x, z], reach, [dx, dz]]: the crowd within reach runs from there, or up and down the way given
    alarm: (s, A) => crowds?.alarm(A.x + s[2][0], A.z + s[2][1], s[3], s[4]),
    // [seconds, 'part', [x, z], [x, z], { half, reach, pace, hold }]: the crowd makes way along a line as somebody walks it
    part: (s, A) => crowds?.part(A.x + s[2][0], A.z + s[2][1], A.x + s[3][0], A.z + s[3][1], s[4]),
    prop: (s, A) => (Object.hasOwn(propVerbs, s[3]) ? propVerbs[s[3]] : propVerbs.to)(s, A),
    anchor(s, A) {
      points.anchorAt(playback.ev, s[2], A);
      onAnchor?.(A.x, A.z);
    },
    // for what the scene's set keeps moving itself: [seconds, 'cue', who, ...], places as offsets from the anchor
    cue: (s, A) => onCue?.(s, A),
    attack,
    spring: attack,
    // [seconds, 'duel', who, whom, for seconds, how it ends, pace]: a running fight, optionally ended by a 'hit' or 'kill'
    duel(row, _A, a) {
      const actor = actors[row[3]];
      if (!a || !actor) return;
      pair(a, actor);
      setFigurePose(a, 'guard', 'rise');
      setFigurePose(actor, 'guard', 'rise');
      combat.startDuel(a, actor, row[4], row[5], row[6], (playback.ev?.n ?? 1) * 13 + combat.combat.duels.length);
    },
    ...verbs,
  };

  function runStep(row) {
    const A = playback.A,
      a = typeof row[2] === 'string' ? actors[row[2]] : null;
    if (Object.hasOwn(known, row[1])) known[row[1]](row, A, a);
    onStep?.(row, A);
  }

  function clearColumns() {
    const { sites } = effects;
    for (let i = sites.length - 1; i >= 0; i--) if (sites[i].scene) sites.splice(i, 1);
  }

  return { runStep, clearColumns, verbs: Object.keys(known), propVerbs: Object.keys(propVerbs) };
}
