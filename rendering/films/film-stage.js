/**
 * Films with people who act, from data alone: who is in one, where each stands, what they do and when. It dresses and raises the cast,
 * makes the things they handle, performs every step of the script, films it (by the film's own camera, or by itself where it has none),
 * and lets them be heard. Every part of it is an engine's own that can be had alone; this is all of them bound to one another.
 *
 * ```js
 * import { createFilmStage } from 'roamwright/rendering/films/film-stage.js';
 *
 * const bread = {
 *   name: 'Bread',
 *   cast: { ann: { look: { garb: 'gown' }, p: [-1, 0], face: [1, 0] }, bob: { p: [1, 0], face: [-1, 0] } },
 *   steps: [[1, 'prop', 'loaf', 'hand', 'ann'], [2, 'act', 'ann', 'give', 'bob'], [3, 'prop', 'loaf', 'hand', 'bob']],
 * };
 * const stage = createFilmStage({ films: [bread], parent: worldGroup, camera, groundAt });
 * await stage.open(bread);
 * stage.update(1 / 60); // each frame: the film goes on, and its camera moves
 * ```
 * @level world
 * @need a film with people in it, told as data
 * @module
 */
import * as THREE from 'three';
import { GeometryBuilder } from '../../geometry/builder/builder.js';
import { geometryOf } from '../../geometry/meshes/geometry-view.js';
import { familyFor } from '../../geometry/animals/creature-names.js';
import { riderHorseWork } from '../../geometry/animals/animal-horse-body.js';
import { holdOf } from '../../geometry/props/hold-of.js';
import { buildThing, THINGS } from '../../geometry/props/thing-kinds.js';
import { createHash } from '../../math/numbers/random.js';
import { createCastManager } from '../../motion/films/cast-manager.js';
import { FALL_STARTS } from '../../motion/people/fall-acting.js';
import { FIGURE_MOODS } from '../../motion/people/figure-head.js';
import { createFigurePose } from '../../motion/people/figure-pose.js';
import { createSceneCombat, addBattleWear, resetBattleWear } from '../../motion/fights/melee-combat.js';
import { weaponReach } from '../../motion/fights/melee-reach.js';
import { createSceneFoley } from '../../motion/films/scene-foley.js';
import { sceneImpulse } from '../../motion/physics/scene-impulse.js';
import { createScenePerformer } from '../../motion/films/scene-performer.js';
import { createSceneStage } from '../../motion/films/scene-stage.js';
import { checkFilm, filmLength, filmThings, lineAt } from '../../runtime/films/film-rows.js';
import { resolveScenePos, resolveSceneY } from '../../runtime/films/scene-script.js';
import { toldKind } from '../../runtime/kinds/kinds.js';
import { atOnce } from '../../runtime/frames/in-steps.js';
import { createBodyOrders } from '../../runtime/workers/figure-orders.js';
import { rigHorse } from '../animals/animal-horse-figure.js';
import { createCastCreatures } from '../animals/cast-creatures.js';
import { openMaster } from '../camera/open-master.js';
import { createSceneCoverage } from '../camera/scene-coverage.js';
import { createSceneShots } from '../camera/scene-shots.js';
import { createStageLights } from '../camera/stage-lights.js';
import { createBladeBurn } from '../effects/blade-burn.js';
import { createBladeTrailPool } from '../effects/blade-trails.js';
import { createPeopleMaker, personLook } from '../people/person.js';
import { createCastStage } from './cast-stage.js';
import { createFightEffects } from './fight-effects.js';
import { createFilmEffects } from './film-effects.js';
import { createEnergyBeams } from './scene-beams.js';
import { createSceneFlash } from './scene-flash.js';
import { createSceneLights } from './scene-lights.js';
import { createScenePlayback } from './scene-playback.js';
import { PROJECTILE_KINDS, createProjectilePool } from './scene-projectiles.js';
import { createSceneProps } from './scene-props.js';

const OUTCOMES = ['parry', 'dodge', 'hit', 'kill']; // how a blow ends
const OPENS = 1.6, // seconds on the film's own camera before the first closer shot
  HOLD = 0.5, // the share of a weapon's reach that is blade
  FACE = 1.3; // metres up a person that the film's own camera must see

const NOON_FOG = 0xc8d4dc;

/** The air of a world without a sky: noon, and nothing in it. */
export const FAIR_AIR = Object.freeze({
  ...{ time: 0.5, override: -1, ovTarget: -1, ovPace: 0, day: 1, fogDensity: 0.001, ambIntensity: 1 },
  ...{ wet: 0, rain: 0, damp: 0, gust: 0, dustStorm: 0 },
  ...{ sceneDust: 0, sceneRain: 0, sceneCalm: false, sceneRainComes: 0, sceneOvercast: 0, sceneSnow: 0 },
});
const silent = new Proxy({}, { get: (_all, name) => (name === 'ready' ? () => false : () => {}) }); // a sound that is none
const withAir = () => ({ ...FAIR_AIR, fog: new THREE.Color(NOON_FOG), lightDir: new THREE.Vector3(0.4, 0.8, 0.3).normalize() });

/**
 * @param {object} options
 * @param {ReadonlyArray<object>} options.films The films that will be asked for: `name`; `x`, `z`, the place all in it is measured from (0, 0 unless given);
 *   `cast`, by a name each: `p` ([east, south], metres), `look` (what they are like, as `createPerson` takes it, or a creature's `{ kind }`; told once, it
 *   holds in every film), `face` ([x, z]), `pose`, `mood`, `seat`, `hide` and all else of `createSceneStage`; `steps`, `[second, verb, ...]`
 *   (`createScenePerformer`); `camera`, rows of `cameraKeyAt`, none for one that finds its own; `things`, what a `prop` step names, by its name:
 *   options of `buildThing` with its `thing`, `rolls: true` for one that rolls, whose middle is then where it is said to be, and `worn` ([side, up, before],
 *   metres) for how far from the joint it goes with it sits; or a function that makes an object (told once under a name, it holds in every film); `hour` of the day, `rain`, `dust`, `overcast`; `lines`,
 *   from which second to which and what is said; `length`, seconds.
 * @param {THREE.Object3D} options.parent What it is played in.
 * @param {THREE.PerspectiveCamera} options.camera
 * @param {THREE.WebGLRenderer} [options.renderer] For a flash, which lifts its exposure, and for how the camera steps aside.
 * @param {(x: number, z: number) => number} options.groundAt
 * @param {object} [options.space] The place (`createSpaces().worldSpace`): its `id`, `ground`, and roofs where it has them.
 * @param {(x: number, z: number, radius: number) => boolean} [options.collide] What nobody walks through and no lens stands in.
 * @param {object} [options.air] The day and weather a film sets (`createWorldSky().env`); noon, unless given.
 * @param {{ color: THREE.Color, intensity: number }} [options.sun]
 * @param {{ color: THREE.Color, groundColor: THREE.Color }} [options.hemi]
 * @param {{ x: number, z: number, speed: number, gust: number }} [options.wind]
 * @param {object | null} [options.sound] A soundscape; silent without.
 * @param {object[]} [options.crowds] The land's own people (`createCrowdSystem().crowds`), whom no lens is set behind.
 * @param {THREE.Object3D} [options.fxScene] What particles are drawn in (`createRenderContext`).
 * @param {object} [options.effects] More for `createFilmEffects`: `groundColour`, `share`, `sceneDepth`, `glows` ...
 * @param {object} [options.underfoot] What the ground is made of, as `createSceneFoley` takes it.
 * @param {object} [options.people] More for `createPeopleMaker`: `material`, `head`, `kit`.
 * @param {THREE.Material} [options.material] What the things are drawn with, by the colours of their points.
 * @param {object} [options.performer] More for `createScenePerformer`: `verbs` of the world's own, `crowds`, `onCue` ...
 * @param {object} [options.shots] More for `createSceneShots`: `targets`, `focusOn`, `dropHistory` ...
 * @param {object | null} [options.workers=null] A pool (`createWorldWorkers`) that makes the bodies of the cast; else the page does, a second or so for each.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [options.kinds] The world's own list of kinds, where a page has more than one world.
 * @param {number} [options.seed=0] Decides what is left to chance.
 * @returns {{ open: (film: object) => Promise<void>, update: (dt: number) => boolean, close: () => void, dispose: () => void, actors: Record<string, object>, playback: object }}
 *   `playback.line` is what is said now, whose words shape the mouth of whoever speaks. `open` raises a film's cast and its things and sets its first second; `update` plays it on and answers whether it goes on; `close` puts everybody away and
 *   gives the hour back.
 * @throws {TypeError} In one line, for a film that is wrong.
 */
export function createFilmStage({
  films,
  parent,
  camera,
  renderer = null,
  groundAt,
  space = { id: 'world', ground: groundAt },
  collide = () => false,
  air = withAir(),
  sun,
  hemi,
  wind = { x: 1, z: 0, speed: 0, gust: 0 },
  sound = null,
  crowds = [],
  fxScene = parent,
  effects: moreEffects = {},
  underfoot = {},
  people = {},
  material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }),
  performer: morePerformer = {},
  shots: moreShots = {},
  workers = null,
  kinds,
  seed = 0,
}) {
  const heard = sound ?? silent,
    clock = { elapsed: 0 },
    hash = createHash(seed),
    { playback, cues } = createScenePlayback(),
    getSpace = () => space,
    getElapsed = () => clock.elapsed;
  let frame = 0;

  // ── What is thrown up, and heard ──
  const effects = createFilmEffects({
      parent,
      fxScene,
      camera,
      groundAt,
      air,
      wind,
      spaceId: space.id,
      ...(sun && { sun }),
      ...(hemi && { hemi }),
      ...moreEffects,
    }),
    { burst, darkPuff, scar, shaken } = effects,
    flash = renderer && createSceneFlash({ renderer });
  let shots = null;
  const impulse = (x, y, z, strength) => sceneImpulse(shots.triggerImpulse, x, y, z, strength);

  // ── Its people ──
  const roster = rosterOf(films, kinds),
    make = createPeopleMaker({
      kinds,
      ...people,
      mount: (look, far) =>
        rigHorse(people.material ?? material, {
          hex: look.horse,
          cloth: look.saddle,
          tack: !look.bareback,
          build: look.steed,
          marked: true,
          detail: [2, 0],
          parts: (far.horse ??= atOnce(riderHorseWork(look))),
          options: {},
        }),
    }),
    orderBodies = workers?.pooled() ? createBodyOrders(workers).orderBodies : null,
    creatures = createCastCreatures({ kinds, ground: groundAt }),
    motion = createFigurePose({
      ground: groundAt,
      collide,
      others: () => cast.actorList,
      wind,
      clock: getElapsed,
      hash,
      caption: () => playback.line || null,
      hoofbeat: (...how) => heard.hoofbeat(...how),
      dropInto: () => parent,
      creatures: creatures.motions,
      kinds,
    }),
    cast = createCastManager({
      stage: createCastStage({
        scene: parent,
        creatures,
        buildFigure: (look, own, isNear, made) => make(look, own, isNear, made && { far: made[0], near: made[1] }).figure,
        orderBodies,
      }),
      camera,
      getElapsed,
      getSpaceId: () => space.id,
      getSpace,
      worldSpaceId: space.id,
      worldGround: groundAt,
      hash,
      motion,
      kinds,
    });
  cast.buildActors(roster, { hasGrip: () => true, hasLeftGrip: () => true });
  const { actors, actorList } = cast;

  const position = (spec, out) => resolveScenePos(spec, playback.A, actors, groundAt, undefined, undefined, out),
    height = (spec, x, z) => resolveSceneY(spec, playback.A.y, x, z, groundAt),
    anchorAt = (film, _place, out) => {
      out.x = film.x ?? 0;
      out.z = film.z ?? 0;
      out.y = groundAt(out.x, out.z);
    };
  const foley = createSceneFoley({
      ...{ sound: heard, actors, groundAt, burst, underfoot },
      listenerAt: () => camera.position,
      print: effects.marks.addPrint,
      shake: impulse,
      dustStorm: () => air.sceneDust,
      gust: () => wind.gust,
    }),
    fights = createFightEffects({
      burst,
      scar,
      sound: heard,
      scuff: foley.scuff,
      bodyFalls: foley.bodyFalls,
      impulse,
      shaken,
      motes: effects.motes,
      darkPuff,
    }),
    combat = createSceneCombat({
      ...fights.blows,
      trails: createBladeTrailPool({ scene: parent }),
      ...{ actors, actorList, getElapsed, collide, groundAt, hash },
      getSpaceId: () => space.id,
      reachArm: motion.reachArm,
      fall: motion.fall,
      horseCue: motion.horseCue,
    }),
    shafts = createProjectilePool({ ...fights.shafts, scene: parent, actors, resolvePos: position, groundAt }),
    beams = createEnergyBeams({
      ...fights.beams,
      scene: parent,
      actors,
      resolvePos: position,
      groundAt,
      routeShortBeam: shafts.routeShortBeam,
    }),
    blades = createBladeBurn({ burst, lengthOf: actor => weaponReach(actor, HOLD) });
  cast.guideLimbs(combat.applyMeleeContactIK);

  // ── Its things ──
  const makers = {},
    { closeHand, openHand, inHand, reachArm } = motion,
    props = createSceneProps({ scene: parent, groundAt, makers, closeHand, openHand, inHand, reachArm });
  cast.guideLimbs(props.guideHands);
  for (const film of films) for (const name of filmThings(film)) makers[name] ??= makerOf(film, name, material, kinds);

  // ── Its camera ──
  const coverage = createSceneCoverage({
    ...{ camera, actorList, crowds, getSpace, collide, getElapsed },
    getCombatList: () => combat.combat.list,
    getFrame: () => frame,
    opening: OPENS,
    propInTheWay: props.inTheWay,
    getSunDir: () => air.lightDir,
    getDaylight: () => air.day,
  });
  const lamps = createSceneLights({ parent }),
    wideFov = camera.fov;
  shots = createSceneShots({
    ...{ camera, actorList, actors, wideFov, getSpace, getElapsed },
    getBaseFov: () => wideFov,
    getFrame: () => frame,
    getDay: () => air.day,
    coverShot: coverage.coverShot,
    lensBlocked: coverage.lensBlocked,
    carriedAhead: motion.carriedAhead,
    makeStageLights: () => createStageLights({ ...lamps, sunDirection: () => air.lightDir }),
    setFov(fov) {
      if (camera.fov === fov) return;
      camera.fov = fov;
      camera.updateProjectionMatrix();
    },
    shotSight: {
      scene: parent,
      renderer,
      crowds,
      collide,
      resolveAnchor: anchorAt,
      heightAt: height,
      getPropObject: name => props.props[name]?.obj ?? null,
      combat: { hash },
    },
    ...moreShots,
  });

  // ── Its script ──
  const figures = { ...cast, ...motion, clearLinks: motion.clearActorLinks, resetWear: resetBattleWear },
    performer = createScenePerformer({
      ...{ playback, actors, figures, coverage, combat, air, getSpace },
      points: { position, height, anchorAt },
      props,
      effects: {
        ...{
          burst,
          scar,
          wear: addBattleWear,
          beam: beams.start,
          projectile: shafts.launch,
          blade: blades.start,
          impulse,
          shaken,
          sites: effects.sites,
        },
        flash: (tint, seconds, subject) => flash?.trigger(tint, seconds, subject),
        boom: strength => heard.boom(strength),
        fade: (at, out, held, back) => Object.assign(dark, { at, out, held, back }),
      },
      onOvercast: shots.overcast,
      onStep: foley.step,
      onLeft: foley.leaves,
      onLanded: foley.lands,
      ...morePerformer,
    }),
    stage = createSceneStage({
      ...{ playback, cues, anchorAt, actors, figures, air, clock, getSpace },
      runStep: performer.runStep,
      heightAt: height,
      onOvercast: shots.overcast,
      onPlaced: film =>
        figures.setGaze(
          Object.keys(film.cast).map(id => actors[id]),
          playback.l,
        ),
      onClear: clearAll,
    }),
    dark = { at: Infinity, out: 0, held: 0, back: 0 }; // the film's own fade to black
  const names = {
    act: Object.keys(motion.acts),
    fallStart: [...Object.keys(FALL_STARTS), 'leap'],
    strike: OUTCOMES,
    shaft: [...PROJECTILE_KINDS],
    mood: FIGURE_MOODS,
  };
  for (const film of films) checkFilm('createFilmStage', film, { ...performer, names });

  function clearAll() {
    props.clear();
    combat.clearCombat();
    shafts.clear();
    beams.clear();
    blades.clear();
    coverage.clearCoverage();
    performer.clearColumns();
    effects.clear();
    foley.clear();
    flash?.clear();
    shots.clearImpulse();
    dark.at = Infinity;
    lamps.fill.intensity = lamps.rim.intensity = lamps.bounce.intensity = 0;
  }

  /** The film's own camera, or one found for it, that no wall stands before. */
  function cameraOf(film) {
    if (film.camera) return film.camera;
    const { A } = playback,
      lens = new THREE.Vector3(),
      at = new THREE.Vector3(),
      seen = Object.values(film.cast).filter(one => !one.hide);
    return openMaster(film.cast, film.dur, {
      steps: film.steps,
      isBlocked(x, y, z) {
        lens.set(A.x + x, A.y + y, A.z + z);
        if (coverage.lensBlocked(lens.x, lens.y, lens.z)) return true;
        return seen.some(({ p }) => !coverage.clearSight(lens, at.set(A.x + p[0], groundAt(A.x + p[0], A.z + p[1]) + FACE, A.z + p[1])));
      },
    });
  }

  return {
    actors,
    playback,
    /** How dark the film's own fade has it now, 0 to 1. */
    get darkness() {
      const t = playback.t - dark.at;
      if (!playback.ev || t < 0) return 0;
      if (t < dark.out) return t / dark.out;
      return Math.max(0, 1 - Math.max(0, t - dark.out - dark.held) / (dark.back || 1e-6));
    },
    async open(film) {
      if (playback.ev) this.close();
      const ids = Object.keys(film.cast ?? {});
      await cast.prepareCast(ids);
      await props.prepare(film, space);
      const { cast: called = {}, steps = [], hour } = film;
      // a film tells its hours as a clock does, and the air as shares of a day
      const timed = steps.map(step => (step[1] === 'hour' ? step.with(2, step[2] / 24) : step));
      playback.ev = { ...film, cast: called, steps: timed, n: films.indexOf(film) + 1, space: space.id, dur: filmLength(film) };
      if (hour !== undefined) playback.ev.time = hour / 24;
      Object.assign(playback, { ready: true, ending: false, cut: true, blend: 1, drawn: -1, line: '' });
      anchorAt(film, null, playback.A);
      playback.ev.cam = cameraOf(playback.ev);
      stage.stage(playback.ev, false);
    },
    update(dt) {
      const film = playback.ev;
      if (!film) return false;
      frame++;
      clock.elapsed += dt;
      playback.t += dt;
      playback.line = lineAt(film.lines, playback.t);
      flash?.update(dt);
      cues.advance(film.steps, playback.t, performer.runStep);
      props.advanceCarriers(dt);
      foley.update(dt, film);
      combat.updateCombat(dt);
      cast.updateActors(dt);
      props.update(dt);
      shafts.update(dt);
      beams.update(dt);
      blades.update(dt);
      shots.shoot(playback, film, dt);
      effects.update(dt);
      return playback.t < film.dur;
    },
    close() {
      if (!playback.ev) return;
      stage.clear(playback.ev, false);
      cast.updateActors(0);
      playback.ev = null;
    },
    dispose() {
      this.close();
      beams.dispose();
      for (const light of [lamps.fill, lamps.rim, lamps.bounce]) light.removeFromParent();
    },
  };
}

/** Everybody in the films, once each, with the look that is told of them first. */
function rosterOf(films, kinds) {
  const roster = {};
  for (const { cast = {} } of films)
    for (const [id, { look }] of Object.entries(cast)) {
      if (roster[id]?.isTold || (roster[id] && !look)) continue;
      const isCreature = look?.kind && look.kind !== 'human';
      if (isCreature) familyFor(look.kind, { kinds }); // which refuses one that is not there, and names the nearest
      const own = isCreature ? look : personLook({ garb: 'tunic', ...look }, kinds);
      roster[id] = { id, look: own, isTold: !!look };
    }
  return roster;
}

/** What makes a thing of a film: as the film tells it, or the engine's or the world's own thing of that name. */
function makerOf(film, name, material, kinds) {
  const told = film.things?.[name] ?? { thing: name };
  if (typeof told === 'function') return told;
  const { thing = name, rolls = false, worn = null, ...options } = told;
  if (!Object.hasOwn(THINGS, thing) && !toldKind('thing', thing, kinds))
    throw new TypeError(
      `createFilmStage: the film "${film.name}" has no thing "${name}": tell it as things: { ${name}: { thing: 'jug' } }, or by a function that makes it`,
    );
  return () => {
    const into = new GeometryBuilder();
    buildThing(into, thing, options, kinds);
    const mesh = new THREE.Mesh(geometryOf(into.parts()), material);
    if (rolls) {
      mesh.geometry.center();
      const { min, max } = mesh.geometry.boundingBox;
      mesh.userData.rollRadius = Math.min(max.x - min.x, max.y - min.y, max.z - min.z) / 2;
    }
    Object.assign(mesh.userData, holdOf(mesh.geometry.attributes.position.array, mesh.geometry.index?.array));
    if (worn) mesh.userData.wearOffset = worn;
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  };
}
