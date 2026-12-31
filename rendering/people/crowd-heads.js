/**
 * The near heads and hands of a crowd: the few people nearest the eye are drawn with the head and the hands a known person has
 * (geometry/people/figure-person.js: skin, eyes, the strands of the hair, fingers that bend: crowd-hands.js), and everybody else with their body's
 * plain ones. Each head stands on its body's own row of the poses,
 * so that it goes with every step; it blinks, looks and speaks (motion/crowds/crowd-face.js). Heads are made elsewhere when somebody comes near
 * (`order`) and sent to the card one a frame. One takes the plain head's place at once, the plain one drawn in under it (crowd-heads-shader.js), and
 * does so behind a blink of its wearer's: two faces that are not quite alike are never seen through one another. Heads are let go when others need the room.
 *
 * ```js
 * const heads = createCrowdHeads({
 *   scene,
 *   createMaterials: () => ({ flesh: material, hair: material }), // those of a person
 *   order: async () => null, // has a head made of a look: a worker's `crowdJobs` do it
 * });
 * ```
 *
 * @level place
 * @need a real face on whoever of a crowd stands near
 * @module
 */

import * as THREE from 'three';
import { geometryOf } from '../../geometry/meshes/geometry-view.js';
import { skinOnCard } from './figure-maker.js';
import { CROWD_BONES, CROWD_CHEST, crowdJoint } from '../../geometry/people/crowd-weld.js';
import {
  BONES,
  BROW_L,
  BROW_R,
  EYE_L,
  EYE_R,
  HEAD,
  HEAD_JOINT,
  JAW,
  LIDS,
  MOUTH_L,
  MOUTH_R,
  NECK,
} from '../../geometry/bodies/figure-bones.js';
import { neckBetween } from '../../motion/bodies/neck-turn.js';
import { blinkNow, crowdFace, crowdFaceAt } from '../../motion/crowds/crowd-face.js';
import { CROWD_POSE_WIDTH } from '../../geometry/people/crowd-own.js';
import { HAND_BONES, crowdHandsState, poseCrowdHands } from './crowd-hands.js';
import { headAndArms } from './crowd-heads-shader.js';
import { lightHeadInRooms } from './crowd-room-light.js';
import { lookWith } from '../../geometry/people/crowd-either.js';
import { OWN_AT, readOwn } from '../../geometry/people/crowd-own.js';
import { NO_SKIN, hangHeadSkins, nearGeometry } from './figure-near-skins.js';

const COUNT = 6,
  WITHIN = 7, // metres
  WHOLE = 28, // metres, on the level that holds nothing back: past it a head is under twenty pixels tall in the largest picture that is drawn
  KEPT = 1.2, // times as far, at which one that is up is taken down again,
  AHEAD = 3.5, //   and metres past that at which a head is ordered
  ORDERED = 12, // heads in the making at once, the nearest first
  SPARE = 3, // heads kept beside those that are up, for who comes back
  TINTS = CROWD_BONES * 3, // the texels of a row that hold its colours: cloth, skin, hair
  // the corner bones hang on the head's own joint
  FACE = [LIDS, JAW, BROW_L, BROW_R, MOUTH_L, MOUTH_R, EYE_L, EYE_R],
  UPLOADS = [null, 'flesh', 'hair'],
  WARMED = 3; // frames a stand-in is drawn in, so that every pass has built what it draws a head with
const _colour = new THREE.Color(),
  _mirror = new THREE.Matrix4().makeScale(-1, 1, 1),
  _up = new THREE.Matrix4().makeTranslation(...HEAD_JOINT),
  [_chest, _head] = [new THREE.Matrix4(), new THREE.Matrix4()],
  _turn = new THREE.Matrix4(),
  _euler = new THREE.Euler(),
  _moved = [0, 0, 0];

// Where a bone of the face turns in a head that says so, whose face is not the one the rig was hung on.
const _socket = [0, 0, 0];
function socketOf({ eye, brow }, bone) {
  const at = bone === BROW_L || bone === BROW_R ? brow : bone === LIDS || bone === EYE_L || bone === EYE_R ? eye : null;
  if (!at) return null;
  _socket[0] = bone === LIDS ? 0 : bone === BROW_L || bone === EYE_L ? -at[0] : at[0];
  _socket[1] = at[1];
  _socket[2] = at[2];
  return _socket;
}
const hexOf = (data, at) => _colour.setRGB(data[at], data[at + 1], data[at + 2]).getHex();

// The bones a head hangs from: the skeleton of a figure whose matrices are written here, from the crowd's poses.
function posedBones() {
  const bones = Array.from({ length: HAND_BONES }, () => new THREE.Bone()),
    skeleton = new THREE.Skeleton(bones);
  skeleton.computeBoneTexture();
  skeleton.update = () => {};
  return skeleton;
}

/**
 * @param {object} options
 * @param {THREE.Object3D} options.scene What the heads are added to.
 * @param {{ value: THREE.Color } | null} [options.roomLight=null] The light of the rooms their wearers are in (crowd-room-light.js).
 * @param {() => { flesh: THREE.Material, hair: THREE.Material }} options.createMaterials Makes the materials of one head (surface-material.js,
 *   `person`): each head that is up has its own.
 * @param {(look: object, seed: number) => Promise<?import('../../geometry/people/crowd-head.js').CrowdHead>} options.order Has a head made of a look,
 *   which names its wearer's own `skin` and `hair` (geometry/people/crowd-head.js).
 * @param {(root: THREE.Object3D) => Promise<unknown>} [options.prepare] Has the card ready to draw what hangs under `root` (shader-warmup.js, into
 *   the target the scene is drawn into): asked once, when the first head is made, and no head is up before it is done. Left out, the first
 *   one's shaders are built in the frame that shows it, which waits for them.
 * @param {number} [options.count=6] How many are up at once.
 * @param {() => number} [options.getCount] How many may be up now, `count` unless said: asked each frame, for a preset to say. Infinity on a level that holds
 *   nothing back: everybody within `whole` metres then has one, however many they are.
 * @param {number} [options.within=7] Metres from the eye within which somebody gets one.
 * @param {number} [options.whole=28] The same while there is no limit to how many.
 * @returns {CrowdHeads}
 */
export function createCrowdHeads({
  scene,
  createMaterials,
  roomLight = null,
  order,
  prepare = null,
  count = COUNT,
  within = WITHIN,
  whole = WHOLE,
  getCount = () => count,
}) {
  const group = new THREE.Group(),
    made = new Map(), // by who wears it: { head, geometry, used, seed }
    near = [],
    slots = [],
    createSeen = () => ({
      g: null,
      slot: null,
      rank: 0,
      variant: null,
      row: 0,
      d2: 0,
      wears: true,
      yaw: 0,
      rest: 0,
      focus: undefined,
      place: new Float32Array(16),
    }),
    createSlot = () => {
      const skeleton = posedBones(),
        materials = createMaterials(),
        // what a figure's near mesh is to its head's skins
        root = Object.assign(new THREE.Group(), { skeleton, bindMatrix: new THREE.Matrix4(), matrixAutoUpdate: false });
      const skins = hangHeadSkins(root, materials);
      for (const skin of skins) {
        if (roomLight) lightHeadInRooms(skin.material, roomLight);
        skin.bindMode = THREE.DetachedBindMode;
        skin.frustumCulled = false;
        skin.layers.set(0);
      }
      group.add(root);
      return { g: null, kept: null, hands: null, root, skins, skeleton, face: crowdFace(), isUp: false, turns: -1, sent: 0 };
    },
    // Body selection runs before ranking. Carry just the winners and anyone still fading into the next frame.
    fitted = [],
    flagged = [];
  group.name = 'Crowd near heads';
  scene.add(group);
  let n = 0,
    making = 0,
    most = getCount() ?? count,
    frame = 0,
    ready = !prepare,
    asked = false,
    standIn = null, // the head that is drawn once with no size before anybody's (warm)
    seated = false; // whether anybody was near before this frame: at the first, and after a cut, heads are there at once

  const addTo = (list, one) => (list.push(one), one),
    freeSlot = () => slots.find(slot => !slot.g) ?? (slots.length < most ? addTo(slots, createSlot()) : null),
    reachNow = () => (most === Infinity ? Math.max(whole, within) : within);
  // Room for as many as are usual; for more it is made as they come.
  while (slots.length < Math.max(1, Math.min(most, count, COUNT * 2))) slots.push(createSlot());

  // --- who is near -------------------------------------------------------------------------------------------------------------------

  /**
   * Tells of one of the crowd drawn near the eye this frame, already posed. Who is not in the finest body yet (`wears` false) wears no head of their own, but
   * theirs is ordered: it is there when they come near.
   */
  function consider(figure, variant, row, away, focus, matrices, at, wears = true) {
    const reach = wears ? reachNow() * KEPT + AHEAD : within; // (those farther off pass by oftener than they come)
    if (away > reach * reach) return;
    let k = n;
    if (n < Math.max(1, most) * 3) {
      if (++n > near.length) near.push(createSeen());
    } else {
      // full: the farthest gives way
      k = 0;
      for (let i = 1; i < n; i++) if (near[i].d2 > near[k].d2) k = i;
      if (near[k].d2 <= away) return;
    }
    const seen = near[k],
      { bones } = variant.rig;
    seen.g = figure;
    seen.variant = variant;
    seen.row = row;
    seen.d2 = away;
    seen.wears = wears;
    seen.focus = focus;
    // (the rig stands posed as this one of the crowd until the next is drawn; its frame is mirrored: motion/bodies/body-side.js)
    seen.yaw = -(bones[HEAD].rotation.y + bones[CROWD_CHEST].rotation.y);
    for (let i = 0; i < 16; i++) seen.place[i] = matrices[at + i];
  }

  const seenOf = g => {
    for (let i = 0; i < n; i++) if (near[i].g === g) return near[i].wears ? near[i] : null;
    return null;
  };
  const slotOf = g => {
    for (const slot of slots) if (slot.g === g) return slot;
    return null;
  };

  // --- their heads ----------------------------------------------------------------------------------------------------------------------

  function headFor({ g, variant }, data) {
    const own = (g.row * CROWD_POSE_WIDTH + TINTS) * 4,
      skin = hexOf(data, own + 4),
      hair = hexOf(data, own + 8),
      // who has choices has a face of their own too, and so a head
      look = variant.whole ?? variant.look,
      one = look?.either ? readOwn(data, own + OWN_AT) : null,
      key = [variant.i, skin, hair, ...(one ? [data[own + OWN_AT], data[own + OWN_AT + 1], one.breadth, ...one.choices] : [])].join();
    let kept = made.get(key);
    if (!kept) {
      if (making >= ORDERED) return null;
      making++;
      kept = { head: null, geometry: null, used: frame, failed: false };
      made.set(key, kept);
      const mine = kept;
      order({ ...(one ? { ...lookWith(look, one.choices), own: one } : look), skin, hair }, variant.seed).then(
        head => {
          making--;
          mine.head = head;
          mine.failed = !head;
        },
        () => {
          making--;
          mine.failed = true;
        },
      );
      forget();
    }
    kept.used = frame;
    return kept;
  }

  function forget() {
    if (made.size <= slots.length + SPARE) return;
    let oldest = null;
    for (const [key, kept] of made) {
      if (slots.some(slot => slot.kept === kept) || kept.used === frame || (!kept.head && !kept.failed)) continue;
      if (!oldest || kept.used < made.get(oldest).used) oldest = key;
    }
    if (oldest === null) return;
    drop(made.get(oldest));
    made.delete(oldest);
  }

  function drop({ geometry }) {
    if (!geometry) return;
    for (const skin of Object.values(geometry.userData.head)) skin.dispose();
    geometry.dispose();
  }

  // --- the heads that are up ------------------------------------------------------------------------------------------------------------

  function takeDown(slot) {
    slot.g = slot.kept = slot.hands = null;
    slot.isUp = false;
    slot.turns = -1;
    slot.sent = 0;
    for (const skin of slot.skins) {
      skin.visible = false;
      skin.geometry = NO_SKIN;
    }
  }

  function geometryFor(kept) {
    if (kept.geometry) return kept.geometry;
    kept.geometry = nearGeometry({ parts: { position: new Float32Array(0) }, head: kept.head }, parts => skinOnCard(geometryOf(parts)));
    kept.head = { ...kept.head, flesh: null, hair: null, shade: null, hairShade: null }; // (the geometry has them now, and then the card)
    return kept.geometry;
  }

  // Has the shaders of all heads built with the first: they differ in nothing the card builds for.
  function askReady(slot, kept) {
    asked = true;
    for (const skin of slot.skins) skin.geometry = geometryFor(kept).userData.head[skin.name];
    const done = () => (ready = true);
    prepare(slot.root).then(done, done);
  }

  /**
   * Has the card ready for heads before anyone is near: one is made and drawn a few frames with no size, in every pass. A program built
   * is not all a card needs, it also fits it to what is drawn into, and does so as it first draws: some tenths of a second, in the frame
   * that first shows somebody's head. Called while the scene is not yet seen; `ready` says when it is done.
   * @param {object} look A look, with a `skin` and `hair`.
   * @param {number} seed The look's.
   * @param {object} [how]
   * @param {boolean} [how.withScene=false] Behind a loading bar, whose page links and draws its whole scene before it is seen: the head
   *   hangs in it at once, and is linked and drawn with the rest and as the rest is, not by `prepare`.
   * @returns {Promise<void>} Kept when it hangs in the scene, or cannot be made.
   */
  async function warm(look, seed, { withScene = false } = {}) {
    if (asked) return;
    asked = true;
    ready = false;
    const [slot] = slots,
      head = await order(look, seed).catch(() => null);
    if (!head) {
      ready = true;
      return;
    }
    const kept = { head, geometry: null };
    for (const skin of slot.skins) skin.geometry = geometryFor(kept).userData.head[skin.name];
    if (prepare && !withScene) await prepare(slot.root).catch(() => {});
    hide(slot);
    for (const skin of slot.skins) skin.visible = true;
    standIn = { slot, kept, left: WARMED };
  }

  // Draws a head with no size: the card has all of it, and nobody sees it.
  function hide({ root }) {
    root.matrix.makeScale(0, 0, 0);
    root.matrixWorldNeedsUpdate = true;
  }

  function drawStandIn() {
    const { slot, kept } = standIn;
    if (standIn.left-- > 0) return;
    takeDown(slot);
    drop(kept);
    standIn = null;
    ready = true;
  }

  // Sends a head's arrays to the card, a skin a frame; true while there is still one to send.
  function send(slot) {
    const { kept, skins } = slot;
    const name = UPLOADS[++slot.sent],
      skin = skins.find(mesh => mesh.name === name);
    skin.geometry = geometryFor(kept).userData.head[name];
    skin.visible = true;
  }

  // A crowd's bone as its row has it, in the frame it is modelled in: the crowd is drawn mirrored (crowd-weld.js).
  function boneAt(data, row, joint, out) {
    const at = (row * CROWD_POSE_WIDTH + joint * 3) * 4,
      e = out.elements;
    for (let k = 0; k < 4; k++) {
      const across = k === 0 ? -1 : 1;
      e[k * 4] = -across * data[at + k];
      e[k * 4 + 1] = across * data[at + 4 + k];
      e[k * 4 + 2] = across * data[at + 8 + k];
      e[k * 4 + 3] = k === 3 ? 1 : 0;
    }
    return out;
  }

  // One of the face's bones: turned and moved about its own place in the head.
  function poseFace(slot, face, variant) {
    const { skeleton } = slot,
      { sockets } = variant.rig,
      { open, sockets: own } = slot.kept.head;
    for (const bone of FACE) {
      const side = bone === BROW_L || bone === MOUTH_L ? -1 : 1,
        socket = socketOf(own, bone) ?? sockets[bone];
      let up = 0,
        aside = 0,
        out = 0;
      _euler.set(0, 0, 0);
      if (bone === LIDS) _euler.x = -open * (1 - face.lids);
      else if (bone === JAW) _euler.x = face.jaw;
      else if (bone === EYE_L || bone === EYE_R) _euler.set(face.eyePitch, -face.eyeYaw, 0);
      else if (bone === MOUTH_L || bone === MOUTH_R) {
        aside = side * face.wide;
        up = face.corners + side * face.uneven;
        out = face.purse;
      } else up = face.brows - side * face.uneven;
      _turn.makeRotationFromEuler(_euler);
      const e = _turn.elements;
      _moved[0] = aside;
      _moved[1] = up;
      _moved[2] = out;
      for (let k = 0; k < 3; k++) e[12 + k] = socket[k] + _moved[k] - (e[k] * socket[0] + e[4 + k] * socket[1] + e[8 + k] * socket[2]);
      _turn.premultiply(_head).toArray(skeleton.boneMatrices, bone * 16);
    }
  }

  function pose(slot, seen, data, t) {
    const { skeleton, root } = slot,
      matrices = skeleton.boneMatrices;
    for (let bone = 0; bone < BONES; bone++)
      boneAt(data, seen.row, crowdJoint(bone, seen.variant.hairSwings), _turn).toArray(matrices, bone * 16);
    if (slot.hands) poseCrowdHands(slot.hands, matrices, { g: seen.g, focus: seen.focus, t });
    boneAt(data, seen.row, HEAD, _head);
    neckBetween(boneAt(data, seen.row, CROWD_CHEST, _chest), _head, _turn).toArray(matrices, NECK * 16);
    root.matrix.fromArray(seen.place).multiply(_mirror);
    root.matrixWorldNeedsUpdate = true;
    // how much of the hair is drawn is told by where this bone is (figure-near-skins.js)
    skeleton.bones[HEAD].matrixWorld.multiplyMatrices(root.matrix, _head).multiply(_up);
    seen.rest = slot.kept.head.rest;
    poseFace(slot, crowdFaceAt(seen.g, t, seen, slot.face), seen.variant);
    skeleton.boneTexture.needsUpdate = true;
  }

  const flag = (data, row, isUp, from, out) => {
    const at = (row * CROWD_POSE_WIDTH + TINTS) * 4 + 3;
    data[at] = isUp ? 1 : 0;
    data[at + 4] = from;
    data[at + 8] = out;
  };

  /**
   * Gives the nearest their heads. Once a frame, after everybody was considered and before the poses go to the card.
   * @param {number} t Clock seconds.
   * @param {Float32Array} data The poses.
   */
  function settle(t, data) {
    frame++;
    for (const row of flagged) flag(data, row, false, 0, 0);
    flagged.length = 0;
    if (standIn) drawStandIn();
    const cut = !seated,
      reach = reachNow();
    seated = n > 0;
    // the nearest first, those who have theirs a little before the others
    for (let i = 0; i < n; i++) {
      near[i].slot = slotOf(near[i].g);
      near[i].rank = near[i].d2 / (near[i].slot ? KEPT * KEPT : 1);
    }
    for (let i = 1; i < n; i++)
      for (let k = i; k > 0 && near[k].rank < near[k - 1].rank; k--) [near[k], near[k - 1]] = [near[k - 1], near[k]];
    fitted.length = 0;
    let up = 0,
      sending = false;
    for (let i = 0; i < n; i++) {
      const seen = near[i],
        held = seen.slot,
        chosen = up < most && seen.rank <= reach * reach,
        wanted = seen.wears && chosen,
        kept = !held && most && i < most + 2 ? headFor(seen, data) : null;
      if (chosen) up++;
      if (chosen || held) fitted.push(seen.g);
      if (held) held.wanted = wanted;
      else if (wanted) {
        const free = kept?.head ? freeSlot() : null;
        if (free && !asked && !ready) askReady(free, kept);
        if (free && ready) {
          free.g = seen.g;
          free.kept = kept;
          free.hands = kept.head.hands ? crowdHandsState(kept.head.hands, seen.variant, seen.g.ph) : null;
          free.wanted = true;
          free.isUp = cut;
        }
      }
    }
    for (const slot of slots) {
      if (!slot.g) continue;
      const seen = seenOf(slot.g);
      if (!seen) {
        takeDown(slot); // out of sight
        continue;
      }
      slot.kept.used = frame;
      if (slot.sent < 2) {
        if (sending) continue;
        sending = true;
        send(slot);
        hide(slot);
        continue;
      }
      // from the one head to the other while the eyes are shut
      if (slot.wanted === slot.isUp) slot.turns = -1;
      else if (slot.turns < 0 || slot.turns > t + 1) slot.turns = blinkNow(slot.g, t);
      else if (t >= slot.turns) {
        slot.isUp = slot.wanted;
        slot.turns = -1;
      }
      if (!slot.isUp) {
        hide(slot);
        if (!slot.wanted) takeDown(slot);
        continue;
      }
      pose(slot, seen, data, t);
      if (roomLight) for (const { material } of slot.skins) material.userData.uInRoom.value = slot.g.inRoom ? 1 : 0;
      flag(data, seen.row, true, headAndArms(slot.kept.head.from, slot.kept.head.hands?.sx), slot.kept.head.out);
      flagged.push(seen.row);
    }
    n = 0;
    most = getCount() ?? count; // for whom the next frame tells of
  }

  /** Takes everything down and gives its memory back. */
  function dispose() {
    for (const slot of slots) {
      takeDown(slot);
      slot.skeleton.dispose();
      for (const { material } of slot.skins) material.dispose();
    }
    for (const kept of made.values()) drop(kept);
    made.clear();
    group.removeFromParent();
  }

  return {
    consider,
    needsBody: member => fitted.includes(member),
    settle,
    warm,
    dispose,
    /** Whether the card is ready to draw one. */
    get ready() {
      return ready;
    },
    /** How many are up, and how many are kept. */
    get shown() {
      return slots.reduce((sum, slot) => sum + (slot.isUp && slot.sent > 1 ? 1 : 0), 0);
    },
    get kept() {
      return made.size;
    },
  };
}

/**
 * Near heads that are made with the first crowd that is drawn, for a world whose materials are there only after its scripts are read.
 * @param {Parameters<typeof createCrowdHeads>[0] & { first: [look: object, seed: number] }} options What they are made with, and whose head the
 *   card is made ready with (`warm`).
 * @returns {Pick<CrowdHeads, 'consider' | 'needsBody' | 'settle' | 'shown'> & { orderFirst: () => void, standIn: () => Promise<void> }} For a crowd's updater,
 *   which asks for no more; `orderFirst`, which has that first head made before there are materials to draw it with; and `standIn`, for the page to call as its loading begins and to wait for before it links and draws its scene behind the bar: else
 *   the first crowd's first frames in play link and fit two large programs, most of a second on a first visit.
 */
export function crowdHeadsAtFirst({ first, ...options }) {
  const { order } = options,
    [whose] = first;
  let heads = null,
    hung = null,
    made = null;
  const makeFirst = () => (made ??= order(...first));
  function raise(withScene = false) {
    heads = createCrowdHeads({ ...options, order: (look, seed) => (look === whose ? makeFirst() : order(look, seed)) });
    hung = heads.warm(...first, { withScene });
    return heads;
  }
  return {
    orderFirst: () => void makeFirst(),
    standIn() {
      if (!heads) raise(true);
      return hung;
    },
    needsBody: member => heads?.needsBody(member) ?? false,
    consider: (...one) => heads?.consider(...one),
    settle: (t, data) => (heads ?? raise()).settle(t, data),
    get shown() {
      return heads?.shown ?? 0;
    },
  };
}
