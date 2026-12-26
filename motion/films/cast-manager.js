/**
 * Cast manager for a procedural world: enlists actors and multi-home echoes, manages home
 * placement across ground anchors, interior spaces and moving frames, coordinates worker
 * prefetching and LOD switching, emits contact shadows, and drives the per-frame actor loop.
 * @module
 */
import { createHash } from '../../math/numbers/random.js';
import { withinDetailRange } from '../../runtime/frames/detail-range.js';
import { pending } from '../../runtime/workers/figure-orders.js';
import { createBodySpacing } from '../crowds/body-spacing.js';
import { createCastKinds } from '../bodies/cast-kinds.js';
import { createPoseSpare } from './cast-pose-spare.js';
import { COUPLINGS } from '../people/figure-couplings.js';
import { createHeadlessStage } from './cast-stage-headless.js';
import { createLimbEase } from '../bodies/limb-ease.js';
import {
  actorNameSeed,
  createCastActor,
  homeOnFrame,
  homesOf,
  isActorInPlay,
  placeActorAtHome,
  placeCastActor,
  settleCastPose,
} from './cast-actors.js';

const DEFAULT_HASH = createHash(0);
const DEFAULT_ORDER_AHEAD = 40; // metres beyond sight distance to order worker bodies
const DEFAULT_SEEN_WITHIN = 230; // metres within which an outdoor actor is visible
const DEFAULT_SEEN_IN_SCENE = 420; // metres within which a scene cast member stays visible
const DEFAULT_BODY_RANGE = Object.freeze([18.8, 21.2]); // near-mesh enter/leave hysteresis (metres at unit lens)
const DEFAULT_NEAR_RAISE = 32; // metres at unit lens within which a near body is ordered/built
const DEFAULT_NEAR_DROP = 90; // metres at unit lens beyond which an idle near body is disposed
const DEFAULT_ORBIT_RISE = 9; // metres a circling flier rises and falls
const NEAR_SLACK = 0.75; // metres an actor already drawn near may stand beyond the cut of the nearest allowed (nearMost)
const SCENE_BODY_LEAVE = 1.125; // a single-number scene body range is left this much further out than it is entered
const STILL_AFTER = 3; // frames an actor rests, posed, before its far body is stilled with its gathering
// At rest where it lives: at home, in no scene, going nowhere and holding no one; a rider too, sat still in the saddle (its
// horse is baked with it), but not one getting up or down or leading a second horse.
const atRest = a => !!a.home && !a.inScene && !a.move && !a.link && !a.mounting && !a.loose && !a.beside && !a.falls && !a.preparing;

const withGrip = (def, leftGrip) => ({
  ...def,
  look: { ...def.look, grip: true, ...(leftGrip ? { leftGrip: true } : {}) },
});

/**
 * Creates a world-scoped cast manager holding the actor dictionary (`actors`), dense array
 * (`actorList`), and moving reference frames, with zero per-frame allocations in `updateActors`.
 *
 * @param {object} config
 * @param {object} [config.stage] - Rendering/GPU staging controller (`createCastStage`), or a headless default.
 * @param {{ position: { x: number, y: number, z: number } }} config.camera - Active world camera.
 * @param {() => number} config.getElapsed - Returns elapsed world time (seconds).
 * @param {() => number} [config.getDetailLens] - Returns current perspective magnification relative to the reference FOV.
 * @param {() => string} [config.getSpaceId] - Returns the active space identifier.
 * @param {(spaceId: string) => object} [config.getSpace] - Looks up a space descriptor by identifier.
 * @param {(spaceId: string) => boolean} [config.isSpaceBuilt] - Reports whether a space has been built.
 * @param {string} [config.worldSpaceId='world'] - Space identifier for outdoor ground homes.
 * @param {(key: string) => any} [config.resolvePlace] - Resolves named place anchors referenced by homes; a home `at` a point `{ x, z }` needs none.
 * @param {(x: number, z: number) => number} [config.worldGround] - Samples ground elevation (metres) in `worldSpaceId`.
 * @param {(x: number, y: number, salt?: number) => number} [config.hash] - Seeded 2D hash in `[0, 1)`.
 * @param {number} [config.defaultRange=8] - Default nameplate reading distance (metres).
 * @param {object} config.motion - Pose/locomotion callbacks from `createFigurePose` (`applyActorLinks`, `clearActorLinks`, `faceTo`, `newMove`, `poseActor`, `setAfoot`, `takePose`, `travel`, and `keepClear`, without which arms go through furniture).
 * @param {((x: number, y: number, z: number, size: number, d2: number, intensityScale?: number) => void)|null} [config.onFootShade=null] - Contact shadow callback for visible grounded actors.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [config.kinds] - The world's own list of kinds, where a page has more than one world: a
 *   creature's row says from how far it is seen, how it rests and what shade it throws (cast-kinds.js).
 * @param {object} [config.sight] - Distance and LOD thresholds (all in metres).
 * @param {number} [config.sight.orderAhead=40] - Margin beyond visibility at which worker bodies are requested.
 * @param {number} [config.sight.seenWithin=230] - Visibility radius for idle actors at home; a kind's row and a look may each have a `sight` of their own.
 * @param {number} [config.sight.seenInScene=420] - Visibility radius for actors participating in a scene.
 * @param {number} [config.sight.seenLeast=0] - The least visibility radius of anybody, whatever a kind or a look says.
 * @param {readonly [number, number]} [config.sight.bodyRange=[18.8, 21.2]] - Near-mesh enter/leave hysteresis (metres at unit lens).
 * @param {number} [config.sight.nearRaise=32] - Reach (metres at unit lens) within which near geometry is ordered/raised.
 * @param {number} [config.sight.nearDrop=90] - Reach (metres at unit lens) beyond which idle near geometry is disposed.
 * @param {number} [config.sight.orbitRise=9] - Vertical oscillation amplitude (metres) for orbiting frame homes.
 * @param {number | (() => number)} [config.sight.nearMost=Infinity] - How many actors out of a scene are drawn with near
 *   bodies at once, the nearest (a preset's own, read each frame when a function); the rest are drawn far.
 * @param {number | readonly [number, number] | null | ((actor: object) => number | readonly [number, number] | null)} [config.sight.sceneBodyRange=null]
 *   - Where an actor in a scene is drawn with its near body: within this enter/leave hysteresis (metres at unit lens, widened
 *   by a zoomed camera as `bodyRange` is; a single number enters there and leaves an eighth further), its far body beyond (a
 *   preset's own, read each frame when a function). `null` or `Infinity`, the default, draws a scene's whole cast near at any
 *   distance; a phone's preset gives the far ranks of a scene's cast their far bodies, which show the same there.
 * @param {number | (() => number)} [config.sight.castWithin=Infinity] - Metres (at unit lens, widened by a zoomed camera) within
 *   which an actor's figure casts a sun shadow; beyond it its meshes draw into no shadow map (a preset's own, read each frame
 *   when a function). A phone's preset keeps the shadow pass to the people near enough for their shadow to show.
 * @param {number | (() => number)} [config.sight.offScreenPoseEvery=1] - An actor wholly outside the camera's view is posed one
 *   frame in this many (`createPoseSpare`, cast-pose-spare.js); 1 poses every seen actor every frame.
 * @param {{ still: (actor: object) => boolean, wake: (actor: object) => void, drop: (actor: object) => void, settle?: () => void,
 *   track?: (actor: object) => void, hide?: (actor: object) => void } | null} [config.still=null]
 *   - Draws gathered far bodies as one (`createStillCast`, rendering/people/cast-still.js): an actor resting at home beyond the near ring
 *   is stilled there and neither posed nor drawn as itself until it is wanted near, moves or is called into a scene.
 *   Out of sight or out of play it is hidden (`hide`), its figure kept out of the scene, and stilled anew when seen again.
 * @param {{ space: (actors: object[], dt: number) => number } | null} [config.spacing] - Eases apart a scene's bodies that come
 *   too close each frame (`createBodySpacing`, body-spacing.js, by default); null leaves them where they are put.
 * @param {ReturnType<typeof createLimbEase> | null} [config.limbs] - Eases a limb that a pose, a grip or a link would put
 *   somewhere else at once (`createLimbEase`, limb-ease.js, by default); null leaves every joint as it is posed.
 */
export function createCastManager({
  kinds,
  stage = createHeadlessStage({ kinds }),
  camera,
  getElapsed,
  getDetailLens = () => 1,
  getSpaceId = () => 'world',
  getSpace = () => null,
  isSpaceBuilt = () => true,
  worldSpaceId = 'world',
  resolvePlace = () => null,
  worldGround = () => 0,
  hash = DEFAULT_HASH,
  defaultRange = 8,
  motion,
  onFootShade = null,
  sight = {},
  still = null,
  spacing = createBodySpacing(),
  limbs = createLimbEase({ camera }),
}) {
  const guides = [],
    actors = {},
    actorList = [],
    unopenedHomes = new Map(),
    frames = {};
  const orderAhead = sight.orderAhead ?? DEFAULT_ORDER_AHEAD,
    seenWithin = sight.seenWithin ?? DEFAULT_SEEN_WITHIN,
    seenInScene = sight.seenInScene ?? DEFAULT_SEEN_IN_SCENE,
    seenLeast = sight.seenLeast ?? 0,
    bodyRange = sight.bodyRange ?? DEFAULT_BODY_RANGE,
    nearRaise = sight.nearRaise ?? DEFAULT_NEAR_RAISE,
    nearDrop = sight.nearDrop ?? DEFAULT_NEAR_DROP,
    orbitRise = sight.orbitRise ?? DEFAULT_ORBIT_RISE,
    nearMost = sight.nearMost ?? Infinity,
    sceneBodyRange = sight.sceneBodyRange ?? null,
    castWithin = sight.castWithin ?? Infinity,
    spare = createPoseSpare(sight.offScreenPoseEvery ?? 1),
    castKind = createCastKinds(kinds);
  const sceneEdges = [0, 0]; // a single-number range's two edges, kept here so a frame allocates none
  function sceneRange(a) {
    let range = typeof sceneBodyRange === 'function' ? sceneBodyRange(a) : sceneBodyRange;
    const { nearIn } = castKind(a.kind);
    if (nearIn !== undefined && !Array.isArray(range)) range = Math.min(range ?? Infinity, nearIn);
    if (typeof range !== 'number') return range;
    if (range === Infinity) return null;
    sceneEdges[0] = range;
    sceneEdges[1] = range * SCENE_BODY_LEAVE;
    return sceneEdges;
  }
  // How far the farthest actor allowed a near body stands, as the last frame found it (nearMost), and their distances
  let nearCut = Infinity;
  const seenAt = [],
    shown = []; // the figures a frame poses
  // Wanted near: in a scene (within its own range where a preset gives one), or within the near ring and among the nearest
  // allowed (a little slack for one already near, so two at about the same distance do not trade bodies frame by frame).
  function wantsNear(a, d2, scale) {
    if (a.inScene) {
      const range = sceneRange(a);
      return !range || withinDetailRange(d2, a.hi.visible, scale, range);
    }
    return withinDetailRange(d2, a.hi.visible, scale, bodyRange) && a.dist <= nearCut + (a.hi.visible ? NEAR_SLACK : 0);
  }

  const homeOptions = {
    isSpaceBuilt,
    getSpace,
    resolvePlace: at => (typeof at === 'object' ? at : resolvePlace(at)), // a home may be at a point, too
    worldGround,
    defaultRange,
    worldSpaceId,
    setAfoot: motion.setAfoot,
    idlePoseOf: actor => castKind(actor.kind).rest ?? 'idle',
    takePose: motion.takePose,
  };

  const sightDistance = actor =>
    Math.max(seenLeast, actor.def.look?.sight ?? castKind(actor.kind).sight ?? (actor.inScene ? seenInScene : seenWithin));

  function setHomeFrame(name, frame) {
    frames[name] = frame;
  }

  // A directory can test whether a body stands in the world without enlisting it to answer.
  function enlistedActor(id) {
    return Object.prototype.propertyIsEnumerable.call(actors, id) ? actors[id] : null;
  }

  function actorHome(actor) {
    placeActorAtHome(actor, homeOptions);
  }

  // Puts one at home on something that moves where it is at time `t`, for whoever asks before a frame has carried them there.
  const settleOnFrame = (actor, t) => homeOnFrame(actor, frames, t, orbitRise);

  function onSpaceBuilt(spaceId) {
    for (let i = 0; i < actorList.length; i++) {
      const a = actorList[i];
      if (a.home?.in === spaceId && !a.inScene) actorHome(a);
    }
    const waiting = unopenedHomes.get(spaceId);
    if (waiting) {
      for (const openHome of waiting) openHome();
      unopenedHomes.delete(spaceId);
    }
  }

  // A space let go (a place the viewer has left) takes the figures raised for it: an actor at home there and in no scene
  // stands down, and its figure is built afresh when it is next seen or called for. Each actor record has one home and one
  // figure of its own (a person with several homes has an echo record for each), so nothing elsewhere is left without one.
  function onSpaceReleased(spaceId) {
    const dropped = [];
    for (let i = 0; i < actorList.length; i++) {
      const a = actorList[i];
      if (a.home?.in !== spaceId || a.inScene || a.preparing) continue;
      a.active = false;
      a.group.visible = false;
      a.move = null;
      if (still) still.drop(a);
      dropped.push(a);
    }
    if (dropped.length) stage.dropActors(dropped);
  }

  // Deferred single-home and scene-only entries keep direct ID lookup available. Enumeration,
  // frame updates and picking cover the enlisted bodies. Multi-home actors keep their ordered echoes.
  function buildActors(definitions, { hasGrip = () => false, hasLeftGrip = () => false, defer = () => false } = {}) {
    let n = 0;
    const echoes = [];
    const enlist = (id, def, seed, home, index) => {
      const a = createCastActor(id, def, stage.standIn(def.look), index, { hash, defaultRange, defaultSpace: worldSpaceId });
      a.figureSeed = seed;
      a.home = home;
      actorList.push(a);
      return a;
    };
    for (const id in definitions) {
      const own = definitions[id],
        leftGrip = hasLeftGrip(id, own),
        def = leftGrip || hasGrip(id, own) ? withGrip(own, leftGrip) : own,
        homes = homesOf(def),
        home = homes[0] ?? null,
        index = n++;
      if (defer(id, def) && homes.length < 2 && (!home || (home.in && !isSpaceBuilt(home.in)))) {
        let actor;
        const enlistOnce = () => {
          if (!actor) {
            actor = enlist(id, def, actorNameSeed(id), home, index);
            Object.defineProperty(actors, id, { value: actor, configurable: true, enumerable: true, writable: true });
            actorHome(actor);
          }
          return actor;
        };
        Object.defineProperty(actors, id, { configurable: true, get: enlistOnce });
        if (home) {
          if (!unopenedHomes.has(home.in)) unopenedHomes.set(home.in, []);
          unopenedHomes.get(home.in).push(enlistOnce);
        }
        continue;
      }
      const a = enlist(id, def, actorNameSeed(id), home, index);
      actors[id] = a;
      actorHome(a);
      for (let k = 1; k < homes.length; k++) echoes.push([a, homes[k], k]);
    }
    const active = actorList.filter(a => a.active);
    if (active.length) stage.warmDefaultPrograms(active);
    stage.readyWorkerBodies();
    for (const [person, home, k] of echoes) {
      const e = enlist(person.id + '@' + k, person.def, person.figureSeed, home, n++);
      e.primary = person;
      actorHome(e);
    }
  }

  function actorPlace(actor, x, z, yaw, y) {
    placeCastActor(actor, x, z, yaw, y);
  }

  function actorMoveTo(actor, x, z, dur, y, how) {
    actor.move = motion.newMove(actor, x, z, dur, y, how);
  }

  const turnActor = motion.faceTo;

  function settlePose(actor) {
    settleCastPose(actor, motion.takePose);
  }

  const raiseActor = (actor, near = true) => stage.raiseActor(actor, near);
  const orderCast = ids => stage.orderCast(actors, ids);
  const prepareCast = ids => stage.prepareCast(actors, ids);
  const releaseCast = ids => stage.releaseCast(actors, ids);

  // A portrait may need a close body that has never stood in this land. Prepare it through the
  // ordinary worker and upload path, then release its private meshes as soon as the picture is taken.
  async function withPreviewActor(id, capture) {
    const actor = actors[id];
    if (!actor) return '';
    if (actor.built && (!actor.nearLater || actor.nearBuilt)) return capture(actor);
    const preview = createCastActor(id, actor.def, stage.standIn(actor.def.look), actor.castIndex, {
      hash,
      defaultRange,
      defaultSpace: worldSpaceId,
    });
    preview.figureSeed = actor.figureSeed;
    try {
      await stage.prepareCast({ [id]: preview }, [id], { warm: false });
      return await capture(preview);
    } finally {
      // Private previews never join the cast's shared bone atlas. The two LODs can share a
      // skeleton, whose texture survives disposal of their geometries unless released here.
      preview.group.traverse?.(part => {
        if (part.skeleton?.boneTexture) part.skeleton.dispose();
      });
      stage.dropActors([preview]);
    }
  }

  async function raiseInSight() {
    const lens = getDetailLens(),
      due = actorList.filter(a => !a.built && a.dist < sightDistance(a)),
      near = a => a.dist < nearRaise * lens * a.group.scale.y;
    for (const a of due) stage.orderActor(a, near(a));
    await Promise.all(due.flatMap(a => [a.order?.done, a.nearOrder?.done]));
    for (const a of due) stage.raiseActor(a, near(a));
  }

  function orderSeenFrom(land, x, y, z) {
    const t = getElapsed();
    for (let i = 0; i < actorList.length; i++) {
      const a = actorList[i];
      if (a.built || !isActorInPlay(a, t, land, frames, orbitRise)) continue;
      const reach = Math.hypot(a.x - x, a.y - y, a.z - z);
      if (reach < sightDistance(a)) stage.orderActor(a, reach / a.group.scale.y < nearRaise);
    }
  }

  function nearBodyFor(a, reach) {
    if (reach < nearRaise) stage.orderActor(a, true);
    if (a.nearBuilt) {
      if (reach > nearDrop && !a.inScene) stage.dropNear(a);
    } else if (a.nearOrder?.bodies) {
      if (reach > nearDrop) a.nearOrder = a.nearOrder.cast ? a.nearOrder : null;
      else stage.buildNearBody(a);
    } else if (reach < nearRaise && !pending(a.nearOrder) && (a.inScene || a.dist <= nearCut)) stage.buildNearBody(a);
  }

  // An actor's meshes draw into the shadow maps or not; a mesh made to cast none (`castShadow` false when first switched) never does.
  function castFrom(a, casts) {
    a.castsShadow = casts;
    a.group.traverse(o => {
      if (!o.isMesh) return;
      o.userData.castsOwn ??= o.castShadow;
      o.castShadow = casts && o.userData.castsOwn;
    });
  }

  function nearOrFar(a, d2, scale) {
    const near = a.nearBuilt && wantsNear(a, d2, scale);
    if (a.hi.visible !== near) {
      a.hi.visible = near;
      a.lo.visible = !near;
    }
  }

  function emitContactShadow(a, squared) {
    const { footShade } = castKind(a.kind);
    if (!onFootShade || a.home?.on || (a.link && !COUPLINGS[a.link.kind].standing) || footShade === 'none') return;
    const sy = a.group.scale.y;
    if (a.mount) {
      const hx = Math.sin(a.yaw) * 0.52,
        hz = Math.cos(a.yaw) * 0.52;
      onFootShade(a.x + hx, a.y, a.z + hz, 1.35, squared, 0.92);
      onFootShade(a.x - hx, a.y, a.z - hz, 1.35, squared, 0.92);
    } else if (a.pose === 'dead' || a.pose === 'lie' || a.pose === 'prone') {
      const dir = (a.fall || 1) * 0.42 * sy,
        bx = Math.sin(a.yaw) * dir,
        bz = Math.cos(a.yaw) * dir;
      onFootShade(a.x - bx * 0.5, a.y, a.z - bz * 0.5, sy * 1.15, squared, 1.05);
      onFootShade(a.x - bx * 1.65, a.y, a.z - bz * 1.65, sy * 1.05, squared, 0.95);
    } else if (footShade === 'wide') {
      onFootShade(a.x, a.y, a.z, sy * 1.45, squared, 0.95);
    } else {
      onFootShade(a.x, a.y, a.z, sy * (a.pose === 'sit' || a.pose === 'sittalk' ? 1.18 : 1), squared);
    }
    const extraMount = a.loose || a.beside;
    if (extraMount?.H?.mesh?.parent) {
      const mp = extraMount.H.mesh.position;
      onFootShade(mp.x, mp.y, mp.z, 1.55, squared, 0.9);
    }
  }

  function updateActors(dt, unseen = false) {
    const t = getElapsed(),
      lens = getDetailLens(),
      currentSpace = getSpaceId(),
      cx = camera.position.x,
      cy = camera.position.y,
      cz = camera.position.z,
      most = typeof nearMost === 'function' ? nearMost() : nearMost,
      capped = most < Infinity,
      castLimit = typeof castWithin === 'function' ? castWithin() : castWithin;
    seenAt.length = shown.length = 0;
    spare.begin(camera);
    limbs?.begin(dt);
    // a scene's bodies that have come too close are eased apart before they walk on (body-spacing.js)
    if (spacing) spacing.space(actorList, dt);
    for (let i = 0; i < actorList.length; i++) {
      const a = actorList[i];
      if (!isActorInPlay(a, t, currentSpace, frames, orbitRise)) {
        // a stilled figure stays out of the scene while it is out of play: not walked each frame for its bones
        if (a.stilled) (still.hide ?? still.wake)(a);
        if (!a.preparing && a.group.visible) a.group.visible = false;
        a.dist = 1e9;
        continue;
      }
      if (a.home && a.home.on && !a.inScene && !a.move) {
        a.px = a.x;
        a.pz = a.z;
      }
      motion.travel(a, dt);
      const dx = a.x - cx,
        dy = a.y - cy,
        dz = a.z - cz,
        squared = dx * dx + dy * dy + dz * dz,
        distance = (a.dist = Math.sqrt(squared)),
        scale = lens * a.group.scale.y,
        reach = distance / scale;
      const limit = sightDistance(a),
        seen = distance < limit;
      if (!a.built) {
        if (distance < limit + orderAhead) stage.orderActor(a, reach < nearRaise);
        if (seen && !pending(a.order)) stage.buildVisibleActor(a, reach < nearRaise && !pending(a.nearOrder));
      }
      if (!a.built) continue;
      if (a.group.visible !== seen) a.group.visible = seen;
      if (!seen) {
        if (a.stilled) (still.hide ?? still.wake)(a); // and out of sight
        continue;
      }
      emitContactShadow(a, squared);
      const casts = distance <= castLimit * scale;
      if (a.castsShadow !== casts) castFrom(a, casts);
      if (capped && a.lo && !a.inScene) seenAt.push(distance);
      if (a.nearLater && !a.stilled) nearBodyFor(a, reach);
      if (still && a.lo) {
        // posed as it rests for a few frames first, so it is baked as it stands and not as it was built
        const resting = atRest(a) && !wantsNear(a, squared, scale);
        a.restFrames = resting ? (a.restFrames ?? 0) + 1 : 0;
        if (resting && a.restFrames > STILL_AFTER && ((a.stilled && !a.stillHidden) || still.still(a))) {
          still.track?.(a); // shown at the level its distance asks for, as a crowd's person is
          // its near body, not drawn while it rests, is let go (and raised again when it is wanted near)
          if (a.nearLater && a.nearBuilt && !a.inScene) stage.dropNear(a);
          if (a.lo.visible) a.lo.visible = false; // a near body let go shows the far one again
          continue;
        }
        if (a.stilled) still.wake(a);
      }
      if (a.lo) nearOrFar(a, squared, scale);
      shown.push(a);
      const owed = spare.owed(a, dt); // off screen, posed one frame in several with the time it was owed (cast-pose-spare.js)
      if (owed >= 0) motion.poseActor(a, a.castIndex, owed, t);
    }
    motion.applyActorLinks(dt);
    if (limbs) for (let i = 0; i < shown.length; i++) limbs.posed(shown[i]);
    for (let i = 0; i < guides.length; i++) guides[i](dt);
    for (let i = 0; i < shown.length; i++) {
      limbs?.ease(shown[i], dt);
      motion.keepClear?.(shown[i], dt);
      limbs?.leave(shown[i]);
    }
    // Without a render pass the next pose would read old world matrices for the reins and the hooves.
    if (unseen) {
      for (let i = 0; i < actorList.length; i++) {
        const a = actorList[i];
        if (!a.inScene || !a.active) continue;
        a.handL?.updateWorldMatrix(true, false);
        a.handR?.updateWorldMatrix(true, false);
        a.steed?.H.mesh.updateWorldMatrix(true, false);
      }
    }
    if (still?.settle) still.settle();
    nearCut = capped && seenAt.length > most ? seenAt.sort((p, q) => p - q)[Math.max(0, most - 1)] : Infinity;
    if (most <= 0) nearCut = -1;
  }

  return {
    rememberPoseTurn: spare.rememberTurn,
    actorHome,
    actorList,
    actorMoveTo,
    actorPlace,
    actors,
    buildActors,
    clearActorLinks: motion.clearActorLinks,
    enlistedActor,
    guideLimbs: by => guides.push(by), // what brings hands and blades where they meet: each is called with the frame's seconds once all are posed and before a limb is eased and kept out of the furniture
    onSpaceBuilt,
    onSpaceReleased,
    orderCast,
    orderSeenFrom,
    prepareCast,
    raiseActor,
    raiseAhead: actor => stage.raiseAhead(actor),
    settleOnFrame,
    raiseInSight,
    releaseCast,
    setHomeFrame,
    settlePose,
    turnActor,
    updateActors,
    withPreviewActor,
  };
}
