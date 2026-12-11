import * as THREE from 'three';
import { releaseArray } from '../geometry/geometry-view.js';
import { HAIR_NEAR } from '../geometry/hair-tags.js';
import { twinMaterial } from './material-lod.js';

// ════════════════════════════════════════════════════════════════════════
//  A gathered cast's far bodies drawn as one: a muster, a camp's company, the people round a well. Each body that stands at
//  rest beyond the near ring is baked where its bones leave it (its skin worked out once, as rendering/posed-skin.js does) into
//  one plain geometry for its gathering, and drawn with the rest in a single draw of the figure material's plain twin, with no
//  bones to move and no shadow of its own (its foot shade stays). A body that comes near, walks off or is called into a scene
//  is woken: its triangles leave the draw (the draw is cut into runs of the bodies shown, a draw call to a run) and it is drawn
//  and posed as itself again; when it rests far once more it is shown in the draw where it was baked. While stilled its own group is
//  taken out of the scene, so its bones are neither moved nor walked by the frame.
//  A gathering's draw takes the bodies baked in its first moments; once none has joined for a while it is sealed, cut to the
//  size it holds and its arrays let go once on the GPU. One who joins later starts another draw for the gathering. A body
//  baked keeps no copy of its own far body on the page once that has been drawn: only the GPU's.
//  Given a lighter body too (`keep`'s bodies), it is baked as well, into the gathering's lighter draws, and the body is shown
//  in whichever of the two its distance asks for (`levelOf`: as a crowd's person is drawn at that distance); bakes may be
//  spread over frames (`bakeMs`), a body left as itself until its turn.
//  A rider is baked with its horse (`actor.mount.H`: its far skin, kept from the horse's raising until it is baked, then let
//  go with the horse's other skin once the GPU has them), the horse into draws of its own layers beside the rider's.
// ════════════════════════════════════════════════════════════════════════
const SKINNING = new Set(['position', 'normal', 'skinIndex', 'skinWeight']);
const FIRST_ROOM = 2, // bodies the size of the first a draw holds room for at first (it grows by doubling while open)
  SEAL_AFTER = 90; // frames a draw stays open after the last body joined it
const _blend = new THREE.Matrix4(),
  _skin = new THREE.Matrix4(),
  _bone = new THREE.Matrix4(),
  _place = new THREE.Matrix4(),
  _normalMatrix = new THREE.Matrix3(),
  _p = new THREE.Vector3(),
  _n = new THREE.Vector3(),
  _box = new THREE.Box3();

/**
 * The far bodies of gathered actors, drawn as one draw for each gathering. `createCastManager` stills an actor (`still`) when
 * it rests at home beyond the near ring, wakes it (`wake`) when it is wanted as itself, lets it go (`drop`) with its home and
 * calls `settle` once a frame; the world keeps each far body's arrays (`keep`) as its figure is raised, before they leave for
 * the GPU.
 *
 * @param {object} config
 * @param {THREE.Object3D} config.scene - Where each gathering's draw is added.
 * @param {THREE.Material | (() => THREE.Material)} config.material - The figures' skinned material (or what gives it, when it
 *   is made later); its plain twin draws the gatherings unless `drawMaterial` is given.
 * @param {THREE.Material | (() => THREE.Material) | null} [config.drawMaterial] - A plain material to draw the gatherings with
 *   instead (a far crowd's, say: the bodies are far and drawn as a crowd's are), given no wear.
 * @param {number | null} [config.tagSteps] - Given, each point's `aTag` is baked as whole steps of a tag (an Int8, hair's
 *   strand tags clamped to the hair's own), as a crowd's figure carries it (geometry/crowd-weld.js), for a `drawMaterial` that
 *   reads tags so.
 * @param {(actor: object) => string | null} config.gatheringOf - The gathering an actor's far body is drawn with, or null
 *   for one drawn alone as ever.
 * @param {{ value: THREE.Vector4 } | null} [config.wearUniform] - The figures' wear uniform, cleared for the gatherings'
 *   draws (the material's `userData.uActorWear` when not given).
 * @param {number} [config.sealAfter=90] - Frames a gathering's draw takes more bodies after the last that joined it.
 * @param {((actor: object, previous: number) => number) | null} [config.levelOf] - The level a body with a lighter one is
 *   shown at, as a crowd's (rendering/crowd-update.js, crowdLevel): under 2, the lighter; `previous` is the level it had.
 * @param {number} [config.bakeMs=Infinity] - Milliseconds of baking a frame (between `settle` calls) may take: one body at
 *   least; a body that finds them spent is stilled on a later frame.
 * @returns {{ keep: (actor: object, bodies?: Array<object> | null) => boolean, still: (actor: object) => boolean,
 *   wake: (actor: object) => void, drop: (actor: object) => void, track: (actor: object) => void, settle: () => void,
 *   warm: () => THREE.Mesh, gatherings: Map<string, object> }}
 */
export function createStillCast({
  scene,
  material,
  gatheringOf,
  wearUniform = null,
  sealAfter = SEAL_AFTER,
  drawMaterial = null,
  tagSteps = null,
  levelOf = null,
  bakeMs = Infinity,
}) {
  let baking = 0, // milliseconds of baking this frame
    baked = 0, // bodies baked this frame
    warmMesh = null;
  const gatherings = new Map(),
    base = () => (typeof material === 'function' ? material() : material),
    drawn = () => (typeof drawMaterial === 'function' ? drawMaterial() : drawMaterial),
    stepped = name => !!tagSteps && name === 'aTag';

  // Holds the far body's own arrays while they are still here (the GPU takes them at the first draw and they are let go), and
  // the arrays of a lighter body (`bodies[1]`, as the workers built it) until it is baked.
  function keep(actor, bodies = null) {
    const key = actor.lo ? gatheringOf(actor) : null,
      geometry = actor.lo?.geometry,
      at = geometry?.attributes;
    if (!key || !at?.position?.array || !at.normal?.array || !at.skinIndex?.array || !geometry.index?.array) return false;
    const others = [];
    for (const name in at) if (!SKINNING.has(name)) others.push([name, at[name]]);
    if (others.some(([, attribute]) => !attribute.array)) return false;
    const lo = actor.lo,
      before = lo.onBeforeRender;
    // once drawn its arrays are on the GPU, and the page's copies may go when it is baked
    lo.onBeforeRender = function (...args) {
      lo.userData.drawn = true;
      lo.onBeforeRender = before;
      return before.apply(this, args);
    };
    actor.stillSource = {
      key,
      // its own attributes on the same arrays: the GPU's upload lets go of the body's, not of these
      position: detached(at.position),
      normal: detached(at.normal),
      skinIndex: detached(at.skinIndex),
      skinWeight: detached(at.skinWeight),
      index: geometry.index.array,
      others: others.map(([name, attribute]) => ({
        name,
        array: attribute.array,
        size: attribute.itemSize,
        normalized: attribute.normalized,
      })),
      light: lighterOf(bodies?.[1]?.parts, others),
      horse: null,
    };
    const horse = actor.mount?.H;
    if (horse) {
      actor.stillSource.horse = horseOf(horse, others);
      // a rider whose horse cannot be baked with it is drawn as itself, as ever
      if (!actor.stillSource.horse) actor.stillSource = null;
    }
    return !!actor.stillSource;
  }

  // A horse's far skin laid out as its rider's body is (a skin of its own skeleton, its points unindexed), held until baked;
  // which of its skins have been drawn is noted, so their arrays may go once it is baked. Null if it cannot be.
  function horseOf(H, others) {
    const at = H.far?.attributes;
    if (!H.mesh?.skeleton || !at?.position?.array || !at.normal?.array || !at.skinIndex?.array || !at.skinWeight?.array) return null;
    if (others.some(([name, kept]) => at[name]?.array?.constructor !== kept.array.constructor || at[name].itemSize !== kept.itemSize))
      return null;
    const mesh = H.mesh,
      before = mesh.onBeforeRender;
    mesh.userData.drawnSkins ??= new Set();
    mesh.onBeforeRender = function (...args) {
      mesh.userData.drawnSkins.add(mesh.geometry);
      return before.apply(this, args);
    };
    return {
      mesh,
      H,
      position: detached(at.position),
      normal: detached(at.normal),
      skinIndex: detached(at.skinIndex),
      skinWeight: detached(at.skinWeight),
      index: H.far.index?.array ?? null,
      others: others.map(([name, kept]) => ({ name, array: at[name].array, size: kept.itemSize, normalized: kept.normalized })),
    };
  }

  // The horse the actor sits, drawn: what its baked body must have been baked with.
  const ridden = actor => (actor.mount?.H.mesh?.visible ? actor.mount.H : null);

  // Lets go of a baked horse's skins on the page: those the GPU holds at once, the others as it takes them. Its bounds are its
  // mesh's own sphere (rendering/animal-horse-figure.js), so no points need stay.
  function releaseHorse(horse) {
    const drawnSkins = horse.mesh.userData.drawnSkins;
    for (const geometry of new Set([horse.H.near, horse.H.far])) {
      if (!geometry) continue;
      const onCard = drawnSkins?.has(geometry);
      for (const name in geometry.attributes) {
        const attribute = geometry.attributes[name];
        if (!attribute.array) continue;
        if (onCard) releaseArray.call(attribute);
        else attribute.onUpload(releaseArray);
      }
    }
  }

  // A lighter body's arrays laid out as the far one's are (the same skeleton's bones), or null if they cannot be.
  function lighterOf(parts, others) {
    if (!levelOf || !(parts?.position instanceof Float32Array) || !parts.normal || !parts.skinIndex || !parts.skinWeight || !parts.index)
      return null;
    const vertices = parts.position.length / 3,
      attribute = (name, array) =>
        new THREE.BufferAttribute(array, array.length / vertices, name !== 'skinIndex' && !(array instanceof Float32Array));
    if (
      others.some(([name, kept]) => parts[name]?.constructor !== kept.array.constructor || parts[name].length / vertices !== kept.itemSize)
    )
      return null;
    return {
      position: attribute('position', parts.position),
      normal: attribute('normal', parts.normal),
      skinIndex: attribute('skinIndex', parts.skinIndex),
      skinWeight: attribute('skinWeight', parts.skinWeight),
      index: parts.index,
      others: others.map(([name, kept]) => ({ name, array: parts[name], size: kept.itemSize, normalized: kept.normalized })),
    };
  }

  function gatheringFor(key, source, actor) {
    let gathering = gatherings.get(key);
    if (gathering) return gathering;
    gathering = {
      key,
      origin: actor.lo.getWorldPosition(new THREE.Vector3()).round(),
      layout: source.others.map(({ name, array, size, normalized }) =>
        stepped(name) ? { name, type: Int8Array, size: 1, normalized: false } : { name, type: array.constructor, size, normalized },
      ),
      layers: actor.lo.layers.mask,
      parts: [],
      slots: new Map(),
    };
    gatherings.set(key, gathering);
    return gathering;
  }

  // A draw of the gathering's, open to bodies until sealed.
  function newPart(gathering, light, layers = gathering.layers) {
    const own = drawn(),
      skinned = own ? null : base(),
      wear = own ? null : (wearUniform ?? skinned.userData?.uActorWear ?? null),
      // drawn by groups: a run of the bodies shown to each
      mesh = new THREE.Mesh(new THREE.BufferGeometry(), [own ?? twinMaterial(skinned, 'plain')]);
    mesh.name = 'Still cast';
    mesh.position.copy(gathering.origin);
    mesh.layers.mask = layers;
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    mesh.visible = false;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    // the wear of the last figure drawn is the material's; these bodies are drawn clean
    if (wear) mesh.onBeforeRender = () => wear.value.set(0, 0, 0, 0);
    scene.add(mesh);
    const part = {
      gathering,
      light,
      layers,
      mesh,
      slots: [],
      uploading: false,
      points: 0,
      corners: 0,
      shown: 0,
      quiet: 0,
      open: true,
      box: new THREE.Box3(),
    };
    gathering.parts.push(part);
    return part;
  }

  // Makes the part's arrays `points` and `corners` long, keeping what is in them; a sealed part's are let go once uploaded.
  function room(part, points, corners, sealed = false) {
    const old = part.mesh.geometry,
      geometry = new THREE.BufferGeometry(),
      grown = (name, type, size, normalized) => {
        const array = new type(points * size),
          before = old.attributes[name]?.array;
        if (before) array.set(before.subarray(0, part.points * size));
        const attribute = new THREE.BufferAttribute(array, size, normalized);
        return sealed ? attribute.onUpload(releaseArray) : attribute;
      };
    geometry.setAttribute('position', grown('position', Float32Array, 3, false));
    geometry.setAttribute('normal', grown('normal', Int8Array, 3, true));
    for (const { name, type, size, normalized } of part.gathering.layout) geometry.setAttribute(name, grown(name, type, size, normalized));
    const index = new Uint32Array(corners);
    if (old.index) index.set(old.index.array.subarray(0, part.corners));
    geometry.setIndex(sealed ? new THREE.BufferAttribute(index, 1).onUpload(releaseArray) : new THREE.BufferAttribute(index, 1));
    geometry.setDrawRange(0, part.corners);
    for (const group of old.groups) geometry.addGroup(group.start, group.count, 0);
    geometry.boundingSphere = part.box.isEmpty() ? new THREE.Sphere() : part.box.getBoundingSphere(new THREE.Sphere());
    part.mesh.geometry = geometry;
    old.dispose();
  }

  // Bakes the actor's far body (or the lighter one, or its horse's skin on `mesh`), posed as it stands, into a new slot of its
  // gathering's open draw for those layers.
  function bake(actor, source, light, mesh = actor.lo) {
    const gathering = gatheringFor(actor.stillSource.key, source, actor),
      layers = mesh.layers.mask;
    if (source.others.length !== gathering.layout.length) return null;
    for (let k = 0; k < source.others.length; k++) {
      const own = source.others[k],
        kept = gathering.layout[k];
      if (own.name !== kept.name || (!stepped(own.name) && (own.size !== kept.size || own.array.constructor !== kept.type))) return null;
    }
    const part = gathering.parts.find(p => p.open && p.light === light && p.layers === layers) ?? newPart(gathering, light, layers),
      count = source.position.count,
      corners = source.index ? source.index.length : count,
      held = part.mesh.geometry.attributes.position?.count ?? 0;
    if (!held) room(part, FIRST_ROOM * count, FIRST_ROOM * corners);
    else if (part.points + count > held || part.corners + corners > part.mesh.geometry.index.count)
      room(part, Math.max(2 * held, part.points + count), Math.max(2 * part.mesh.geometry.index.count, part.corners + corners));
    const geometry = part.mesh.geometry,
      positions = geometry.attributes.position,
      normals = geometry.attributes.normal,
      v0 = part.points,
      i0 = part.corners;
    actor.group.updateMatrixWorld(true);
    mesh.skeleton.update();
    const bones = mesh.skeleton.boneMatrices;
    _place.makeTranslation(-gathering.origin.x, -gathering.origin.y, -gathering.origin.z).multiply(mesh.matrixWorld);
    _box.makeEmpty();
    for (let i = 0; i < count; i++) {
      const blend = _blend.elements;
      blend.fill(0);
      for (let k = 0; k < 4; k++) {
        const weight = source.skinWeight.getComponent(i, k);
        if (weight === 0) continue;
        const offset = source.skinIndex.getComponent(i, k) * 16;
        for (let e = 0; e < 16; e++) blend[e] += weight * bones[offset + e];
      }
      // as three's skinning shader: out of bind space, through the bones, back into the mesh's space; then where it stands
      _skin.multiplyMatrices(mesh.bindMatrixInverse, _bone.multiplyMatrices(_blend, mesh.bindMatrix)).premultiply(_place);
      _p.fromBufferAttribute(source.position, i).applyMatrix4(_skin);
      _box.expandByPoint(_p);
      _p.toArray(positions.array, (v0 + i) * 3);
      _normalMatrix.setFromMatrix4(_skin);
      _n.fromBufferAttribute(source.normal, i).applyMatrix3(_normalMatrix).normalize().multiplyScalar(127).round();
      normals.array[(v0 + i) * 3] = _n.x;
      normals.array[(v0 + i) * 3 + 1] = _n.y;
      normals.array[(v0 + i) * 3 + 2] = _n.z;
    }
    for (const { name, array, size } of source.others) {
      const attribute = geometry.attributes[name];
      if (stepped(name))
        for (let i = 0; i < count; i++) attribute.array[v0 + i] = Math.round(Math.min(array[i * size], HAIR_NEAR) * tagSteps);
      else attribute.array.set(array, v0 * size);
      attribute.addUpdateRange(v0 * size, count * size);
      attribute.needsUpdate = true;
    }
    for (const attribute of [positions, normals]) {
      attribute.addUpdateRange(v0 * 3, count * 3);
      attribute.needsUpdate = true;
    }
    const index = geometry.index;
    if (source.index) for (let i = 0; i < corners; i++) index.array[i0 + i] = source.index[i] + v0;
    else for (let i = 0; i < corners; i++) index.array[i0 + i] = i + v0;
    index.addUpdateRange(i0, corners);
    index.needsUpdate = true;
    part.points += count;
    part.corners += corners;
    part.quiet = 0;
    part.box.union(_box);
    geometry.boundingSphere = part.box.getBoundingSphere(geometry.boundingSphere ?? new THREE.Sphere());
    geometry.setDrawRange(0, part.corners);
    const slot = { part, i0, corners, at: placeOf(actor), shown: false };
    part.slots.push(slot);
    return slot;
  }

  // Bakes the actor's bodies into its gathering, the lighter too if it has one and a rider's horse with each: its slots
  // (`far`, `light`: the slots shown together at that level), or null.
  function bakeBodies(actor) {
    const source = actor.stillSource,
      horse = source.horse && ridden(actor) === source.horse.H ? source.horse : null,
      began = performance.now(),
      level = (body, light) => {
        const slot = bake(actor, body, light);
        if (!slot || !horse) return slot && [slot];
        const ridden = bake(actor, horse, light, horse.mesh);
        return ridden ? [slot, ridden] : (forget([slot]), null);
      },
      far = level(source, false),
      light = far && source.light ? level(source.light, true) : null;
    actor.stillSource = null; // baked: its arrays may go
    baking += performance.now() - began;
    baked++;
    if (!far) return null;
    if (horse) releaseHorse(horse);
    const slots = { far, light, at: far[0].at, shown: null, ridden: horse?.H ?? null };
    gatherings.get(source.key).slots.set(actor, slots);
    return slots;
  }

  // The slots the actor's distance asks for: the lighter body's where it has one and is as far as a crowd's person drawn light.
  function wanted(actor, slots) {
    if (!slots.light) return slots.far;
    actor.stillLevel = levelOf(actor, actor.stillLevel ?? 2);
    return actor.stillLevel < 2 ? slots.light : slots.far;
  }

  // Shows the actor's baked body at the level its distance asks for, hiding the other.
  function showAt(actor, slots) {
    const level = wanted(actor, slots);
    if (slots.shown === level) return;
    if (slots.shown) for (const slot of slots.shown) show(slot, false);
    for (const slot of level) show(slot, true);
    slots.shown = level;
  }

  function show(slot, on) {
    if (slot.shown === on) return;
    slot.shown = on;
    slot.part.shown += on ? 1 : -1;
    runs(slot.part);
  }

  // The part's draw cut into runs of the bodies shown (they lie in the index in the order they were baked).
  function runs(part) {
    const geometry = part.mesh.geometry;
    geometry.clearGroups();
    let start = -1,
      end = -1;
    for (const slot of part.slots) {
      if (!slot.shown) continue;
      if (slot.i0 === end) end += slot.corners;
      else {
        if (start >= 0) geometry.addGroup(start, end - start, 0);
        start = slot.i0;
        end = slot.i0 + slot.corners;
      }
    }
    if (start >= 0) geometry.addGroup(start, end - start, 0);
    // a sealed draw not yet on the GPU is drawn empty, wherever it stands, until it is (and its arrays go)
    if (part.uploading && start < 0) geometry.addGroup(0, 0, 0);
    part.mesh.frustumCulled = !part.uploading;
    part.mesh.visible = part.shown > 0 || !!part.uploading;
  }

  // Lets go of the page's copy of a far body that is drawn from the GPU and baked (its bounds worked out first, while it can be).
  function release(lo) {
    if (!lo?.userData.drawn) return;
    const geometry = lo.geometry;
    if (!geometry.boundingBox && geometry.attributes.position?.array) geometry.computeBoundingBox();
    if (!geometry.boundingSphere && geometry.attributes.position?.array) geometry.computeBoundingSphere();
    for (const name of SKINNING) {
      const attribute = geometry.attributes[name];
      if (attribute?.array) releaseArray.call(attribute);
    }
  }

  // Draws the actor in its gathering instead of as itself; false when it cannot be (no gathering, its arrays gone, or moved
  // since it was baked and nothing kept to bake it again).
  function still(actor) {
    let slots = actor.lo && gatherings.get(actor.stillKey)?.slots.get(actor);
    if (slots && slots.at !== placeOf(actor)) {
      drop(actor);
      slots = null;
    }
    if (!slots && actor.stillSource) {
      if (baked && baking >= bakeMs) return false; // this frame's baking is spent: a later frame's turn
      actor.stillKey = actor.stillSource.key;
      slots = bakeBodies(actor);
    }
    // baked in the saddle or on foot: drawn as itself when it is the other way now (a rider got down, off its horse)
    if (!slots || slots.ridden !== ridden(actor)) return false;
    showAt(actor, slots);
    release(actor.lo);
    actor.stilled = true;
    actor.stillHidden = false;
    actor.lo.visible = false;
    if (actor.hi) actor.hi.visible = false;
    // out of the scene while it rests: its bones (some fifty a body) are not walked each frame to be moved and drawn
    if (actor.group?.parent) {
      actor.stillParent = actor.group.parent;
      actor.group.removeFromParent();
    }
    return true;
  }

  // Draws the actor as itself again; its baked body stays in the gathering's draw, hidden, until it is stilled again.
  function wake(actor) {
    if (!actor.stilled) return;
    actor.stilled = actor.stillHidden = false;
    const slots = gatherings.get(actor.stillKey)?.slots.get(actor);
    if (slots?.shown) for (const slot of slots.shown) show(slot, false);
    if (slots) slots.shown = null;
    if (actor.stillParent) {
      if (!actor.group.parent) actor.stillParent.add(actor.group);
      actor.stillParent = null;
    }
    if (actor.lo) actor.lo.visible = !actor.hi?.visible;
  }

  // Hides a stilled actor's baked body while it is out of sight or out of play, its figure kept out of the scene: hidden there
  // it would still be walked each frame for where its bones stand. Seen again at rest it is shown (`track`); seen otherwise,
  // woken.
  function hide(actor) {
    if (!actor.stilled) return;
    const slots = gatherings.get(actor.stillKey)?.slots.get(actor);
    if (slots?.shown) for (const slot of slots.shown) show(slot, false);
    if (slots) slots.shown = null;
    actor.stillHidden = true; // to be stilled anew when seen: it may have been moved meanwhile
  }

  // Lets the actor's baked body go with its figure; a draw with none left in it is taken down, and a gathering with none.
  function drop(actor) {
    wake(actor);
    actor.stillSource = null;
    const gathering = gatherings.get(actor.stillKey),
      slots = gathering?.slots.get(actor);
    if (!slots) return;
    gathering.slots.delete(actor);
    forget([...slots.far, ...(slots.light ?? [])]);
  }

  // Takes baked slots out of their draws; a draw with none left is taken down, and a gathering with none.
  function forget(list) {
    for (const slot of list) {
      const { part } = slot,
        { gathering } = part;
      part.slots.splice(part.slots.indexOf(slot), 1);
      if (slot.shown) part.shown--;
      if (part.slots.length) {
        runs(part);
        continue;
      }
      part.mesh.removeFromParent();
      part.mesh.geometry.dispose();
      gathering.parts.splice(gathering.parts.indexOf(part), 1);
      if (!gathering.parts.length) gatherings.delete(gathering.key);
    }
  }

  // Shows a stilled actor at the level its distance now asks for (called each frame it stays stilled).
  function track(actor) {
    if (!actor.stilled) return;
    const slots = gatherings.get(actor.stillKey)?.slots.get(actor);
    if (slots && (slots.light || !slots.shown)) showAt(actor, slots);
  }

  // A hidden draw in the gatherings' material, for the start-up's shader warming to compile before any is baked.
  function warm() {
    if (warmMesh) return warmMesh;
    const geometry = new THREE.BufferGeometry(),
      own = drawn();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(9), 3, true));
    warmMesh = new THREE.Mesh(geometry, own ?? twinMaterial(base(), 'plain'));
    warmMesh.name = 'Still cast, for the shader compiler';
    warmMesh.visible = false;
    warmMesh.receiveShadow = true;
    scene.add(warmMesh);
    return warmMesh;
  }

  // Seals each draw no body has joined for a while: cut to what it holds, its arrays to go once they are on the GPU.
  function settle() {
    baking = baked = 0;
    for (const gathering of gatherings.values())
      for (const part of gathering.parts)
        if (part.open && ++part.quiet > sealAfter) {
          part.open = false;
          room(part, part.points, part.corners, true);
          part.uploading = true;
          runs(part);
        } else if (part.uploading && !part.mesh.geometry.attributes.position.array) {
          part.uploading = false;
          runs(part);
        }
  }

  return { keep, still, wake, hide, drop, track, settle, warm, gatherings };
}

const detached = attribute => new THREE.BufferAttribute(attribute.array, attribute.itemSize, attribute.normalized);

// Where an actor stands and faces, as a key: a body baked here is shown again only while it is still here.
const placeOf = actor => `${actor.x.toFixed(3)},${actor.y.toFixed(3)},${actor.z.toFixed(3)},${(actor.yaw ?? 0).toFixed(3)}`;
