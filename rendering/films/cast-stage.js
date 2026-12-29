/**
 * Three.js and GPU staging layer for a world's cast: placeholder groups, smooth-shaded
 * shader warm-up, worker body ordering, lazy figure and near-body raising/dropping, and
 * paced zero-drawRange GPU buffer uploads ahead of scene playback.
 *
 * ```js
 * const standIn = createStandIn({ kind: 'human', h: 1.05 }); // an empty group and how tall he will be
 * scene.add(standIn.group);
 * ```
 *
 * @level world
 * @need people of a film who are there from the start and get their bodies only when they come near
 * @module
 */
import * as THREE from 'three';
import { extractFigureParts } from '../../motion/films/cast-actors.js';
import { HABITS } from '../../motion/people/crowd-idle.js';
import { handSizeOf } from '../../geometry/people/figure-limbs.js';
import { figureBody, habitsClear } from '../../motion/crowds/habits-clear.js';
import { growWarpKnobs } from '../../motion/people/figure-warp.js';
import { disposeMeshRoots, drawnGeometry } from '../gpu/dispose-meshes.js';
import { FAR_BODY, NEAR_BODY, pending } from '../../runtime/workers/figure-orders.js';
import { dropNearSkins, giveNearSkins } from '../people/figure-near-skins.js';
import { createCastKinds, statureOf } from '../../motion/bodies/cast-kinds.js';
import { NO_SKIN } from '../people/figure-near-skins.js';

const DEFAULT_CAST_SLICE_MS = 4.5;
// Track uploaded geometries by object identity rather than geometry.userData: Three.js BufferGeometry.clone() copies
// userData by reference, so a flag on userData would cause clones to be treated as already uploaded.
const uploadedGeometries = new WeakSet();

/**
 * Creates a lightweight Three.js stand-in group with the height and scale a figure will
 * occupy once built, so actors can be placed, named, and picked before spending mesh memory.
 * It reports what the built figure will report (rendering/people/figure-skeleton.js): a stand-in and its
 * figure agree to the centimetre, so nothing that trusts an actor's height moves when its body comes.
 *
 * @param {object} look - Actor appearance descriptor (`{ kind?, h?, horse? }`).
 * @param {(kind: string) => import('../../motion/bodies/cast-kinds.js').CastKind} [castKind] - Reads a kind's row, which says how high it stands
 *   and how much larger it is drawn (`createCastKinds`); the page's own list by default.
 * @returns {{ group: THREE.Group, kind: string, height: number }}
 */
export function createStandIn(look, castKind = createCastKinds()) {
  const { kind, height, scale } = statureOf(look, castKind),
    group = new THREE.Group();
  group.scale.setScalar(scale);
  group.visible = false;
  return { group, kind, height };
}

/**
 * Compiles the common skinned and rigid figure shader programs (including shadow casters)
 * using a zero-vertex geometry carrying `position` and `normal` attributes, matching
 * Three.js smooth-shaded program keys without building a full actor first. Either material may be
 * left out, so a cast that is never skinned (or never rigid) links no program it will not draw.
 *
 * @param {(root: THREE.Object3D) => Promise<void>|void} warmShaders - Shader warmer callback.
 * @param {?THREE.Material} skinnedMaterial - Shared skinned figure material, or null to compile no skinned program.
 * @param {THREE.Material} [plainMaterial] - Optional rigid twin material for unskinned props/parts.
 * @param {THREE.Material[]} [headMaterials] - What known people's near heads are drawn with (figure-near-skins.js), skinned too.
 * @returns {Promise<void>|void}
 */
export function warmFigureShaders(warmShaders, skinnedMaterial, plainMaterial = null, headMaterials = []) {
  const skinned = [skinnedMaterial, ...headMaterials].filter(Boolean);
  if (!skinned.length && !plainMaterial) return;
  const warmGeo = new THREE.BufferGeometry();
  warmGeo.setAttribute('position', new THREE.Float32BufferAttribute(0, 3));
  warmGeo.setAttribute('normal', new THREE.Float32BufferAttribute(0, 3));
  const programs = new THREE.Group();
  for (const material of skinned) {
    const body = new THREE.SkinnedMesh(warmGeo, material);
    body.castShadow = true;
    programs.add(body);
  }
  if (plainMaterial) {
    const plain = new THREE.Mesh(warmGeo, plainMaterial);
    plain.castShadow = true;
    programs.add(plain);
  }
  return warmShaders(programs);
}

/**
 * Stages newly built cast meshes onto the GPU across frames at zero `drawRange` while
 * keeping them invisible on screen, preventing VBO/skin upload stalls on scene start or
 * mid-scene `show` entrances.
 *
 * @param {Array<[object, boolean]>} fresh - Pairs of `[actor, wasVisible]` newly raised for a scene.
 * @param {object} handOver - Frame byte-budget coordinator (`anyFrameDrawn`, `heldBytes`, `countHanded`, `frameFull`).
 * @param {object} [options]
 * @param {() => Promise<void>} [options.painted] - Resolves after the browser paints one frame.
 * @param {THREE.BufferGeometry} [options.emptyGeometry=NO_SKIN] - Placeholder geometry skipped during upload.
 * @returns {Promise<void>}
 */
export async function uploadCastMeshes(fresh, handOver, { painted = () => Promise.resolve(), emptyGeometry = NO_SKIN } = {}) {
  if (!handOver || !handOver.anyFrameDrawn()) return;
  const savedActors = [],
    meshes = [];
  for (const [a, wasVisible] of fresh) {
    a.preparing = true;
    const hidden = [],
      subGroups = [];
    a.group.traverse(object => {
      if (object !== a.group && !object.isMesh && !object.visible) {
        subGroups.push(object);
        object.visible = true;
      }
      if (!object.isMesh || object.geometry === emptyGeometry) return;
      hidden.push([object, object.visible]);
      object.visible = false;
      if (!uploadedGeometries.has(object.geometry) && handOver.heldBytes(object.geometry) > 0) meshes.push(object);
    });
    a.group.visible = true;
    savedActors.push([a, wasVisible, hidden, subGroups]);
  }
  const batch = [];
  const restoreBatch = () => {
    for (const [mesh, range, culled, shadow] of batch) {
      mesh.geometry.setDrawRange(range.start, range.count);
      mesh.visible = false;
      mesh.frustumCulled = culled;
      mesh.castShadow = shadow;
      uploadedGeometries.add(mesh.geometry);
    }
    batch.length = 0;
  };
  try {
    const seenGeo = new Set();
    for (const mesh of meshes) {
      if (seenGeo.has(mesh.geometry)) continue;
      seenGeo.add(mesh.geometry);
      const bytes = handOver.heldBytes(mesh.geometry);
      // Avoid packing a large skinned mesh onto a frame that already holds pending cast uploads.
      if (batch.length && handOver.shareLeft && handOver.shareLeft() < bytes) {
        await painted();
        restoreBatch();
      }
      const range = { ...mesh.geometry.drawRange };
      batch.push([mesh, range, mesh.frustumCulled, mesh.castShadow]);
      mesh.geometry.setDrawRange(0, 0);
      mesh.visible = true;
      mesh.frustumCulled = false;
      mesh.castShadow = false;
      handOver.countHanded(bytes);
      if (handOver.frameFull()) {
        await painted();
        restoreBatch();
      }
    }
    if (batch.length) {
      await painted();
      restoreBatch();
    }
  } finally {
    if (batch.length) restoreBatch();
    for (const [a, wasVisible, hidden, subGroups] of savedActors) {
      for (const g of subGroups) g.visible = false;
      for (const [o, vis] of hidden) o.visible = vis;
      a.group.visible = wasVisible;
      a.preparing = false;
    }
  }
}

/**
 * Creates the Three.js and GPU staging controller used by `createCastManager`:
 * manages stand-in creation, worker body prefetching, scene attachment, near-LOD geometry
 * lifecycle, shader warm-up, and paced scene-cast pre-uploading.
 *
 * @param {object} config
 * @param {THREE.Object3D} config.scene - Scene receiving raised actor groups.
 * @param {(look: object, seed: number, near: boolean, bodies: ?Array<object>) => object} [config.buildFigure] - Builds an actor's rigged Three.js figure:
 *   a person's, and any other's where no `creatures` are given. A film of creatures alone needs none.
 * @param {ReturnType<import('../animals/cast-creatures.js').createCastCreatures>} [config.creatures] - What builds the creatures among the cast, fetched when
 *   one of a kind is first wanted; until it has come its actor waits as one does whose body is still with the workers.
 * @param {(look: object, seed: number, built?: object) => THREE.BufferGeometry} [config.buildNearBody] - The near body's geometry when a figure
 *   is promoted from far-only (figure-near-skins.js, nearGeometry), from what the workers `built` or built here.
 * @param {(actor: object, bodies: ?Array<object>) => void} [config.onFigureRaised] - Optional hook called immediately after a figure is attached
 *   (e.g. strapping shields), with the bodies its order brought (the far one first, then any `farLods` asked for after it).
 * @param {(look: object, seed: number, lods: number[]) => ?object} [config.orderBodies] - Optional worker body orderer (`createBodyOrders().orderBodies`).
 * @param {() => void} [config.readyBodies] - Optional worker preloader (`createBodyOrders().readyBodies`).
 * @param {import('../../runtime/kinds/kinds.js').KindList} [config.kinds] - The world's own list of kinds, where a page has more than one world: a
 *   creature's row says how high it stands and whether workers make its bodies (motion/bodies/cast-kinds.js).
 * @param {string} [config.nearOrderKind='human'] - Figure kind that orders its near LOD separately.
 * @param {(actor: object) => number[] | null} [config.farLods] - The bodies an actor's first order asks for, the far one (lod 1)
 *   first: a lighter one after it (lod 2) for a figure drawn lighter when farther (`onFigureRaised` is handed them). Null: the far one.
 * @param {(roots: THREE.Object3D | THREE.Object3D[]) => Promise<void>|void} [config.warmShaders] - Shader warm-up hook.
 * @param {(active: object[]) => { skinned?: ?THREE.Material, plain?: ?THREE.Material, heads?: THREE.Material[] } | null} [config.getWarmMaterials] - Supplies
 *   materials for {@link warmFigureShaders}, handed the actors active at the start-up (each with its `kind`), so a world compiles
 *   only the variants its figures are drawn with; null warms nothing.
 * @param {object} [config.handOver] - Frame byte-budget coordinator (`createHandOver`).
 * @param {() => Promise<void>} [config.painted] - Resolves after the next browser paint.
 * @param {() => Promise<void>} [config.nextFrame] - Resolves on the next animation frame.
 * @param {{ task: <T extends Function>(fn: T) => T }} [config.detailBudget] - Optional frame-time task budgeter (`createFrameBudget`).
 * @param {number} [config.castSliceMs=4.5] - Per-frame millisecond budget when building scene cast members in `prepareCast`.
 * @param {THREE.BufferGeometry} [config.emptyGeometry=NO_SKIN] - Empty geometry bound when dropping a near body.
 */
export function createCastStage({
  scene,
  buildFigure,
  creatures = null,
  buildNearBody = null,
  onFigureRaised = null,
  orderBodies = null,
  readyBodies = null,
  kinds,
  nearOrderKind = 'human',
  farLods = null,
  warmShaders = null,
  getWarmMaterials = null,
  handOver = null,
  painted = () => Promise.resolve(),
  nextFrame = () => Promise.resolve(),
  detailBudget = null,
  castSliceMs = DEFAULT_CAST_SLICE_MS,
  emptyGeometry = NO_SKIN,
}) {
  const castKind = createCastKinds(kinds),
    standIn = look => createStandIn(look, castKind);

  function raiseNear(actor) {
    if (actor.nearBuilt || !buildNearBody) return;
    actor.nearBuilt = true;
    const built = actor.nearOrder?.bodies?.[0];
    actor.nearOrder = null;
    const near = buildNearBody(actor.def.look, actor.figureSeed, built);
    giveNearSkins(actor.hi, near);
    // (a near body is a little fuller than the far one its hands were kept clear of)
    if (actor.habits) actor.habits = habitsClear(HABITS, figureBody(near), Math.abs(actor.armR.position.x), handSizeOf(actor.def.look));
  }

  function dropNear(actor) {
    actor.nearOrder = null;
    actor.nearBuilt = false;
    actor.hi.visible = false;
    actor.lo.visible = true;
    dropNearSkins(actor.hi, emptyGeometry);
  }

  function raiseActor(actor, near = true) {
    if (actor.built) {
      if (near) raiseNear(actor);
      return;
    }
    const fetched = !!creatures && actor.kind !== nearOrderKind;
    if (fetched && !creatures.canBuild(actor.kind, actor.order)) {
      // it stays a stand-in, and is raised by whoever asks for it again once what makes it is here
      if (!actor.order) orderActor(actor, near);
      else if (actor.order.failed && performance.now() > actor.order.again) actor.order = null;
      return;
    }
    const bodies = actor.order?.bodies ?? null,
      far = bodies?.[0],
      nearOne = actor.nearOrder?.bodies?.[0];
    const made = far || nearOne ? [far, nearOne] : null,
      { look } = actor.def;
    const figure = fetched ? creatures.build(look, actor.figureSeed, made) : buildFigure(look, actor.figureSeed, near, made);
    actor.built = true; // only now: one whose body could not be made is asked for again, not posed without it
    actor.order = null;
    if (nearOne) actor.nearOrder = null;
    figure.group.visible = actor.group.visible;
    scene.add(figure.group);
    Object.assign(actor, extractFigureParts(figure));
    if (onFigureRaised) onFigureRaised(actor, bodies);
  }

  // Lets figures go with the homes that raised them (createCastManager's onSpaceReleased). Each leaves the scene, and the
  // geometry and instance buffers its meshes hold are disposed, unless another mesh of the scene still draws them: a figure's
  // materials are every figure's, and stay. Each actor takes its stand-in's parts again, an order still with the workers is
  // dropped, and the actor is built afresh when it is next seen or called for. Returns how many figures went.
  function dropActors(actors) {
    const groups = [];
    for (const actor of actors) {
      actor.order = actor.nearOrder = null;
      if (!actor.built) continue;
      actor.built = false;
      groups.push(actor.group);
      Object.assign(actor, extractFigureParts(standIn(actor.def.look)));
    }
    if (!groups.length) return 0;
    for (const group of groups) group.removeFromParent();
    const drawn = drawnGeometry(scene);
    drawn.add(emptyGeometry);
    disposeMeshRoots(groups, drawn);
    return groups.length;
  }

  const orderFar = actor => orderBodies(actor.def.look, actor.figureSeed, farLods?.(actor) ?? FAR_BODY);

  function orderActor(actor, near) {
    const inWorker = !!orderBodies && castKind(actor.kind).inWorker;
    if (creatures && actor.kind !== nearOrderKind) {
      if (!actor.built && !actor.order)
        actor.order = creatures.order(actor.def.look, actor.figureSeed, inWorker ? () => orderFar(actor) : null);
      return;
    }
    if (!inWorker) return;
    if (!actor.built && !actor.order) actor.order = orderFar(actor);
    if (actor.kind !== nearOrderKind) return;
    if (near && (!actor.built || !actor.nearBuilt) && !actor.nearOrder) {
      actor.nearOrder = orderBodies(actor.def.look, actor.figureSeed, NEAR_BODY);
    }
  }

  function orderCast(actorsById, ids) {
    const out = [];
    for (const id of ids) {
      const a = actorsById[id];
      orderActor(a, true);
      if (a.nearOrder) a.nearOrder.cast = true;
      for (const order of [a.order, a.nearOrder]) if (pending(order)) out.push(order.done);
    }
    return out.length ? Promise.all(out) : null;
  }

  function releaseCast(actorsById, ids) {
    for (const id of ids) if (actorsById[id]?.nearOrder) actorsById[id].nearOrder.cast = false;
  }

  async function prepareCast(actorsById, ids, { warm = true } = {}) {
    const ordered = orderCast(actorsById, ids);
    if (ordered) await ordered;
    const fresh = [];
    let sliceStart = performance.now();
    for (let i = 0; i < ids.length; i++) {
      const a = actorsById[ids[i]];
      if (!a || (a.built && (!a.nearLater || a.nearBuilt))) continue;
      if (performance.now() - sliceStart > castSliceMs) {
        await nextFrame();
        sliceStart = performance.now();
      }
      const wasVisible = a.group.visible;
      raiseActor(a, true);
      if (!a.built) continue; // what makes it could not be fetched
      growWarpKnobs(a); // hidden, so the warm below uploads them and builds their pipeline
      a.group.visible = false;
      fresh.push([a, wasVisible]);
    }
    if (!fresh.length || !warm) return;
    const groups = fresh.map(([a]) => a.group);
    if (warmShaders) await warmShaders(groups);
    await uploadCastMeshes(fresh, handOver, { painted, emptyGeometry });
  }

  function warmDefaultPrograms(active = []) {
    if (!warmShaders || !getWarmMaterials) return;
    const mats = getWarmMaterials(active);
    if (!mats) return;
    warmFigureShaders(warmShaders, mats.skinned || null, mats.plain || null, mats.heads);
  }

  function readyWorkerBodies() {
    if (readyBodies) readyBodies();
  }

  // A figure raised as it comes into sight goes to the card at its first draw: it waits for a frame whose upload share is not
  // spent (a land's blocks or a set handed over on an arrival take whole frames), and counts its bodies against the share, so
  // the cast is not piled onto the heaviest frames and a crowd of figures seen at once spreads over several.
  function raiseInSight(actor, near = true) {
    if (!actor.built && handOver?.anyFrameDrawn?.() && handOver.frameFull?.()) return;
    const was = actor.built;
    raiseActor(actor, near);
    if (was || !actor.built || !handOver?.countHanded || !handOver.heldBytes) return;
    const seen = new Set();
    actor.group.traverse(object => {
      if (object.isMesh && object.geometry && !seen.has(object.geometry)) {
        seen.add(object.geometry);
        handOver.countHanded(handOver.heldBytes(object.geometry));
      }
    });
  }

  // One actor's figure made on the workers and raised, near body and all: someone the viewer is about to be set down before.
  async function raiseAhead(actor) {
    orderActor(actor, true);
    await Promise.all([actor.order?.done, actor.nearOrder?.done]);
    raiseActor(actor, true);
  }

  const buildVisibleActor = detailBudget ? detailBudget.task(raiseInSight) : raiseInSight;
  const buildNearBodyTask = detailBudget ? detailBudget.task(raiseNear) : raiseNear;

  return {
    standIn,
    orderActor,
    orderCast,
    releaseCast,
    raiseActor,
    raiseAhead,
    raiseNear,
    dropNear,
    dropActors,
    prepareCast,
    warmDefaultPrograms,
    readyWorkerBodies,
    buildVisibleActor,
    buildNearBody: buildNearBodyTask,
  };
}
