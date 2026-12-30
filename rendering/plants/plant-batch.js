/**
 * Many small plants of many kinds in one draw. All kinds lie in one geometry, and every plant is two texels of a texture, where the
 * plants of a patch of ground (a slot) lie together. For each camera the plants that show are listed kind by kind, nearest slots
 * first: not those behind the eye, nor those a ring of ground draws at no size. One instanced multi-draw goes down that list, a
 * run to each kind. A draw makes nothing, and sends the card only what has changed of the list.
 *
 * @level part
 * @module
 */
import { cardOnly } from '../../geometry/rooms/card-only.js';
import * as THREE from 'three';
import { sphereShowsFor } from '../mirrors/planar-water-fit.js';
import { createPlantList, integerTexture, PLANT_LIST, prepareBeforeDraws } from './plant-list.js';

const { ROW, HEAD, LEVEL_AT } = PLANT_LIST,
  WORDS = 8, // 32-bit words a plant takes: two RGBA texels
  SWAY = 0.45, // metres the wind may lean a plant and a far blade's least breadth add to what it spreads
  THINNED = 0.6180339887, // a plant's number times this, its whole part left off, is its lot when plants are thinned
  PLAIN_LENS = 1.48, // one over the tangent of half the view's height, at a field of 68 degrees
  MANY_CHANGED = 64, // squares filled since the last picture, over which all are sent as one
  LEVELS = 4; // the most a batch may have: one number for all, so that all batches draw by one program
/** How a plant comes and goes at the edges of its level's reach: from this share of a radius on, and how much more height counts. */
export const PLANT_FADE = Object.freeze({ from: 0.7, lift: 1.48 });

/**
 * Lays geometries of one layout end to end in one, each found again by its range of indices.
 * @param {(THREE.BufferGeometry | null)[]} models - Those that are null have an empty range.
 * @returns {{ geometry: THREE.InstancedBufferGeometry, starts: Int32Array, counts: Int32Array, spreads: Float64Array, tops: Float64Array }}
 *   `starts` and `counts` in indices; how far each reaches about its foot and above it.
 */
export function mergePlantModels(models) {
  const held = models.filter(Boolean),
    geometry = new THREE.InstancedBufferGeometry(),
    vertices = held.reduce((sum, model) => sum + model.attributes.position.count, 0),
    lengthOf = model => (model ? (model.index ?? model.attributes.position).count : 0),
    starts = new Int32Array(models.length),
    counts = Int32Array.from(models, lengthOf),
    spreads = new Float64Array(models.length),
    tops = new Float64Array(models.length),
    index = new (vertices > 65535 ? Uint32Array : Uint16Array)(counts.reduce((sum, count) => sum + count, 0));
  for (const name in held[0].attributes) {
    const { array, itemSize, normalized } = held[0].attributes[name],
      all = new array.constructor(vertices * itemSize);
    let at = 0;
    for (const model of held) {
      all.set(model.attributes[name].array, at);
      at += model.attributes[name].array.length;
    }
    geometry.setAttribute(name, new THREE.BufferAttribute(all, itemSize, normalized));
  }
  let at = 0,
    first = 0;
  models.forEach((model, modelIndex) => {
    starts[modelIndex] = at;
    if (!model) return;
    const { array } = model.attributes.position;
    for (let i = 0; i < array.length; i += 3) {
      spreads[modelIndex] = Math.max(spreads[modelIndex], Math.hypot(array[i], array[i + 2]));
      tops[modelIndex] = Math.max(tops[modelIndex], array[i + 1]);
    }
    for (let i = 0; i < counts[modelIndex]; i++) index[at++] = first + (model.index ? model.index.array[i] : i);
    first += model.attributes.position.count;
  });
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  geometry.instanceCount = 0; // Three binds all it needs and draws nothing: the runs follow
  return { geometry: cardOnly(geometry, { isOwn: true }), unit: index.BYTES_PER_ELEMENT, starts, counts, spreads, tops };
}

/**
 * The vertex shader's part, to stand where `#include <common>` does: `readPlant()` first, and then `instanceMatrix`, `plantColour`,
 * `aGrow` and `aReach` read as an instanced mesh's attributes do.
 */
export const PLANT_BATCH_GLSL = `
#define USE_INSTANCING
#define instanceMatrix plantInstance
#define aGrow plantGrow
#define aReach plantReach
#ifndef GL_ANGLE_multi_draw
#define gl_DrawID uRun
uniform int uRun;
#endif
uniform highp usampler2D uPlants, uList;
uniform vec2 uReaches[${LEVELS}];
mat4 plantInstance;
vec3 plantColour;
vec4 plantGrow;
vec2 plantReach;
uint listed(int at) { return texelFetch(uList, ivec2((at % ${ROW}) >> 2, at / ${ROW}), 0)[at & 3]; }
void readPlant() {
  uint run = listed(gl_DrawID);
  int at = int(listed(int(run & ${2 ** LEVEL_AT - 1}u) + gl_InstanceID)) * 2, across = textureSize(uPlants, 0).x;
  ivec2 place = ivec2(at % across, at / across);
  vec4 stand = uintBitsToFloat(texelFetch(uPlants, place, 0));
  uvec4 like = texelFetch(uPlants, place + ivec2(1, 0), 0);
  vec2 size = unpackHalf2x16(like.x), blue = unpackHalf2x16(like.z), broad = unpackHalf2x16(like.w);
  vec3 up = vec3(0.0, 1.0, 0.0);
  #ifdef PLANTS_LEAN
    up = vec3(broad.x, sqrt(1.0 - dot(broad, broad)), broad.y);
    broad = vec2(0.0);
  #endif
  vec3 side = vec3(cos(stand.w), 0.0, -sin(stand.w));
  side = normalize(side - vec3(0.0, dot(side, up) / up.y, 0.0));
  plantInstance = mat4(vec4(side * size.x, 0.0), vec4(up * size.y, 0.0), vec4(cross(side, up) * size.x, 0.0), vec4(stand.xyz, 1.0));
  plantColour = vec3(unpackHalf2x16(like.y), blue.x);
  plantGrow = vec4(blue.y, broad, 0.0);
  plantReach = uReaches[int(run >> ${LEVEL_AT})];
}`;

const { toHalfFloat } = THREE.DataUtils,
  halves = (low, high) => (toHalfFloat(low) | (toHalfFloat(high) << 16)) >>> 0,
  _clip = new THREE.Matrix4(),
  _local = new THREE.Matrix4(),
  _eye = new THREE.Vector3(),
  _view = new THREE.Frustum();

/**
 * @param {object} options
 * @param {ReturnType<typeof mergePlantModels>} options.models - What the plants are drawn as; kept by the caller, and shared.
 * @param {{ slots: number, most: number }[]} options.levels - For each level, four at most, how many patches of ground it may hold at
 *   once and how many plants each of them at most. A model is drawn in one level only.
 * @param {number[]} [options.farAs] - For each model the one that stands for it past `turn`'s distance, -1 for none; and for that one
 *   again the one past its second.
 * @param {(uniforms: object) => THREE.Material} options.material - The batch's own material, reading its plants by {@link PLANT_BATCH_GLSL}.
 * @param {(uniforms: object) => THREE.Material} [options.depthMaterial] - What it casts shadows with, if it does: those of its
 *   plants that are drawn near.
 * @returns {object} `mesh`, to be put in the scene; `span(level, from, to, fades)`: the metres from the eye between which a level's
 *   plants are drawn, all the way at first, and whether they grow and shrink there (`PLANT_FADE`) or come at once; `turn(metres, again)`:
 *   where a plant turns to its far model, and where to the one past that, the last farther off by as much as a long lens enlarges; `thin(share, from, beyond)`: how many of the plants are drawn, and how many `from` so many
 *   metres on. For its slots: `take(level)` and `give(slot)`;
 *   `note(kind, { x, y, z, turn, wide, tall, r, g, b, dry, stalks, broad })`, a plant at a time and the model it is drawn as (-1: not
 *   at all; where `PLANTS_LEAN` is defined `stalks` and `broad` are the plan of its unit upright, for a plant that leans), and then `lay(slot)`, which has all those stand there and none else; `show(slot, seen)`. `choose(camera)` lists what
 *   a camera sees, as every draw does; `chosen()` tells the plants so listed, in order, and `plantAt(at)` a plant as written.
 *   `prepare(renderer, scene, camera)` does so before a picture is begun, which the scene it was drawn in asks by itself from then on.
 *   `dispose()`.
 */
export function createPlantBatch({ models, levels, farAs = null, material, depthMaterial = null }) {
  const kinds = models.counts.length,
    across = Math.max(...levels.map(({ most }) => most)), // plants to a row of the texture: no slot is broken over two
    slots = levels.reduce((sum, level) => sum + level.slots, 0),
    levelOf = new Uint8Array(slots),
    baseOf = new Int32Array(slots),
    free = levels.map(() => []),
    runKinds = new Int16Array(slots * kinds), // of each slot its runs: the kind, the first plant and how many
    runFirsts = new Int32Array(slots * kinds),
    runCounts = new Int32Array(slots * kinds),
    runs = new Int32Array(slots),
    spheres = new Float64Array(slots * 4), // about all that stands in a slot
    shown = new Int32Array(slots), // the slots that stand, as last ordered, nearest first
    aways = new Float64Array(slots);
  if (kinds > HEAD || levels.length > LEVELS) throw new Error('a plant batch of too many kinds or levels');
  let rows = 0,
    slot = 0,
    standing = 0;
  levels.forEach(({ slots: here, most }, level) => {
    const inRow = Math.floor(across / most);
    for (let i = 0; i < here; i++, slot++) {
      levelOf[slot] = level;
      baseOf[slot] = (rows + Math.floor(i / inRow)) * across + (i % inRow) * most;
      free[level].unshift(slot);
    }
    rows += Math.ceil(here / inRow);
  });
  const capacity = across * rows,
    words = new Uint32Array(capacity * WORDS),
    floats = new Float32Array(words.buffer),
    tops = new Float32Array(capacity), // metres each plant stands above its foot, and spreads about it
    spreads = new Float32Array(capacity),
    plants = integerTexture(words, across * 2, rows),
    seenList = createPlantList(models, capacity),
    castList = depthMaterial ? createPlantList(models, capacity) : seenList,
    passed = new Int32Array(capacity), // the plants that show, slot by slot, and the kind of each
    passedKinds = new Uint8Array(capacity),
    shows = new Int32Array(kinds), // how many show of each kind
    nexts = new Int32Array(kinds),
    levelOfKind = new Uint8Array(kinds),
    noted = {
      count: 0,
      kinds: new Uint8Array(across),
      words: new Uint32Array(across * WORDS),
      tops: new Float32Array(across),
      spreads: new Float32Array(across),
    },
    notedFloats = new Float32Array(noted.words.buffer),
    notedOf = new Int32Array(kinds),
    reaches = Array.from({ length: LEVELS }, () => new THREE.Vector2()), // where plants fade, what `aReach` reads
    spans = levels.map(() => ({ within: 0, beyond: Infinity })), // and where they are listed at all, squared
    uniforms = { uPlants: { value: plants }, uList: { value: seenList.texture }, uReaches: { value: reaches } },
    mesh = new THREE.Mesh(models.geometry, material(uniforms));
  let chosenLast = seenList,
    ready = null, // the camera whose list was made before its picture was begun
    home = null, // the scene it is drawn in
    leave = null, // ends its being prepared there
    turnsAt = Infinity, // squared, as is where it is thinned
    turnsAgain = Infinity, // metres
    kept = 1,
    thinsFrom = Infinity,
    keptBeyond = 1;
  mesh.frustumCulled = false; // each plant is, by itself
  mesh.matrixAutoUpdate = false;
  mesh.updateMatrix(); // so that its parent's place reaches it once
  mesh.receiveShadow = true;
  mesh.userData.warmWhenEmpty = true; // so that its program is made with the place's others

  function note(kind, plant) {
    if (kind < 0) return;
    const at = noted.count * WORDS;
    noted.tops[noted.count] = plant.tall * models.tops[kind];
    noted.spreads[noted.count] = plant.wide * models.spreads[kind] + SWAY;
    noted.kinds[noted.count++] = kind;
    notedOf[kind]++;
    notedFloats[at] = plant.x;
    notedFloats[at + 1] = plant.y;
    notedFloats[at + 2] = plant.z;
    notedFloats[at + 3] = plant.turn;
    noted.words[at + 4] = halves(plant.wide, plant.tall);
    noted.words[at + 5] = halves(plant.r, plant.g);
    noted.words[at + 6] = halves(plant.b, plant.dry);
    noted.words[at + 7] = halves(plant.stalks, plant.broad);
  }
  function lay(slot) {
    let first = baseOf[slot],
      run = slot * kinds;
    for (let kind = 0; kind < kinds; kind++) {
      if (!notedOf[kind]) continue;
      levelOfKind[kind] = levelOf[slot];
      for (let next = farAs?.[kind]; next >= 0; next = farAs[next]) levelOfKind[next] = levelOf[slot];
      runKinds[run] = kind;
      runFirsts[run] = nexts[kind] = first;
      runCounts[run++] = notedOf[kind];
      first += notedOf[kind];
      notedOf[kind] = 0;
    }
    runs[slot] = run - slot * kinds;
    const { count } = noted;
    noted.count = 0;
    if (!count) return show(slot, false);
    for (let i = 0, from = 0; i < count; i++) {
      const to = nexts[noted.kinds[i]]++;
      tops[to] = noted.tops[i];
      spreads[to] = noted.spreads[i];
      for (let k = 0; k < WORDS; k++) words[to * WORDS + k] = noted.words[from++];
    }
    plants.addUpdateRange(baseOf[slot] * WORDS, count * WORDS);
    plants.needsUpdate = true;
    bound(slot, count);
    show(slot, true);
  }
  function bound(slot, count) {
    let left = Infinity,
      right = -Infinity,
      low = Infinity,
      high = -Infinity,
      near = Infinity,
      far = -Infinity,
      spread = 0;
    for (let plant = baseOf[slot]; plant < baseOf[slot] + count; plant++) {
      const x = floats[plant * WORDS],
        y = floats[plant * WORDS + 1],
        z = floats[plant * WORDS + 2];
      left = Math.min(left, x);
      right = Math.max(right, x);
      low = Math.min(low, y);
      high = Math.max(high, y + tops[plant]);
      near = Math.min(near, z);
      far = Math.max(far, z);
      spread = Math.max(spread, spreads[plant]);
    }
    const at = slot * 4;
    spheres[at] = (left + right) / 2;
    spheres[at + 1] = (low + high) / 2;
    spheres[at + 2] = (near + far) / 2;
    spheres[at + 3] = Math.hypot(right - left + 2 * spread, high - low, far - near + 2 * spread) / 2;
  }
  function show(slot, seen) {
    let at = 0;
    while (at < standing && shown[at] !== slot) at++;
    if (seen === at < standing) return;
    if (seen) shown[standing++] = slot;
    else shown.copyWithin(at, at + 1, standing--);
  }

  // How far inside the view the sphere at (x, y, z) stands: below -radius out of it, above radius wholly in it.
  function depthIn(planes, x, y, z) {
    let least = Infinity;
    for (let p = 0; p < 6; p++) {
      const { normal, constant } = planes[p];
      least = Math.min(least, normal.x * x + normal.y * y + normal.z * z + constant);
    }
    return least;
  }
  function anyIn(planes) {
    for (let i = 0; i < standing; i++) {
      const at = shown[i] * 4;
      if (depthIn(planes, spheres[at], spheres[at + 1], spheres[at + 2]) >= -spheres[at + 3]) return true;
    }
    return false;
  }
  // The slots nearest first, whichever way the eye looks: they keep their order from frame to frame, so that little is ever moved.
  function order() {
    for (let i = 0; i < standing; i++) {
      const slot = shown[i],
        at = slot * 4,
        away = Math.hypot(spheres[at] - _eye.x, spheres[at + 1] - _eye.y, spheres[at + 2] - _eye.z) - spheres[at + 3];
      aways[slot] = away;
      let to = i;
      for (; to && aways[shown[to - 1]] > away; to--) shown[to] = shown[to - 1];
      shown[to] = slot;
    }
  }
  // What `viewer` sees of it; how near a plant is, is told from `from`, which for a shadow is not its light.
  function choose(viewer, from = viewer, onlyNear = false) {
    _clip.multiplyMatrices(viewer.projectionMatrix, viewer.matrixWorldInverse).multiply(mesh.matrixWorld);
    _eye.setFromMatrixPosition(from.matrixWorld).applyMatrix4(_local.copy(mesh.matrixWorld).invert());
    const { elements: seenBy } = _clip,
      { planes } = _view.setFromProjectionMatrix(_clip),
      distantAt = Math.max(turnsAt, (turnsAgain * Math.max(1, from.projectionMatrix.elements[5] / PLAIN_LENS)) ** 2),
      masked = typeof viewer.shows === 'function' ? viewer.shows : null; // a mirror masked to its water
    const list = (chosenLast = onlyNear ? castList : seenList);
    list.begin();
    if (!anyIn(planes)) return; // a pass that draws nothing leaves the order and the card's list as they are
    order();
    shows.fill(0);
    let seen = 0;
    for (let i = 0; i < standing; i++) {
      const slot = shown[i],
        at = slot * 4,
        radius = spheres[at + 3],
        { within, beyond } = spans[levelOf[slot]],
        past = Math.max(0, aways[slot]) ** 2;
      if (past >= beyond || (onlyNear && past >= turnsAt)) continue;
      const inside = depthIn(planes, spheres[at], spheres[at + 1], spheres[at + 2]);
      if (inside < -radius) continue;
      if (masked && !sphereShowsFor(masked, seenBy, spheres[at], spheres[at + 1], spheres[at + 2], radius)) continue;
      for (let run = slot * kinds, last = run + runs[slot]; run < last; run++) {
        const near = runKinds[run],
          far = farAs?.[near] ?? -1,
          distant = farAs?.[far] ?? -1;
        for (let plant = runFirsts[run], end = plant + runCounts[run]; plant < end; plant++) {
          const x = floats[plant * WORDS],
            y = floats[plant * WORDS + 1],
            z = floats[plant * WORDS + 2],
            away = (x - _eye.x) ** 2 + ((y - _eye.y) * PLANT_FADE.lift) ** 2 + (z - _eye.z) ** 2;
          if (away >= beyond || away < within) continue;
          if (onlyNear && away >= turnsAt) continue;
          const share = away < thinsFrom ? kept : keptBeyond;
          if (share < 1 && (plant * THINNED) % 1 >= share) continue;
          const half = tops[plant] / 2;
          if (inside < radius && depthIn(planes, x, y + half, z) < -Math.hypot(spreads[plant], half)) continue;
          const kind = distant >= 0 && away >= distantAt ? distant : far >= 0 && away >= turnsAt ? far : near;
          passed[seen] = plant;
          passedKinds[seen++] = kind;
          shows[kind]++;
        }
      }
    }
    for (let kind = 0; kind < kinds; kind++) if (shows[kind]) list.run(kind, levelOfKind[kind], shows[kind]);
    for (let i = 0; i < seen; i++) list.add(passedKinds[i], passed[i]);
    list.close();
  }
  // Lists what `viewer` will see in `scene` and sends it, if it is drawn there at all.
  function prepare(renderer, scene, viewer) {
    ready = null;
    if (!mesh.layers.test(viewer.layers)) return;
    let top = mesh;
    for (; top.visible && top.parent; top = top.parent);
    if (top !== scene) return;
    choose(viewer);
    // each changed square is a call of its own: as a wood opens thousands have changed, and the whole list goes in one
    if (plants.updateRanges.length > MANY_CHANGED) plants.clearUpdateRanges();
    renderer.initTexture(plants);
    renderer.initTexture(seenList.texture);
    ready = viewer;
  }
  mesh.onBeforeRender = (_renderer, scene, viewer) => {
    if (ready !== viewer) choose(viewer);
    ready = null;
    if (home === scene || !scene.isScene) return;
    leave?.();
    home = scene;
    leave = prepareBeforeDraws(scene, batch);
  };
  // No other material knows of the list.
  mesh.onAfterRender = (renderer, _scene, _camera, _geometry, drawnWith) => {
    if (drawnWith === mesh.material) seenList.draw(renderer, drawnWith);
  };
  if (depthMaterial) {
    mesh.castShadow = true;
    mesh.customDepthMaterial = depthMaterial({ ...uniforms, uList: { value: castList.texture } });
    mesh.onBeforeShadow = (_renderer, _object, camera, light) => choose(light, camera, true);
    mesh.onAfterShadow = (renderer, _object, _camera, _light, _geometry, drawnWith) => {
      if (drawnWith === mesh.customDepthMaterial) castList.draw(renderer, drawnWith);
    };
  }

  const batch = {
    mesh,
    prepare,
    span(level, from, to, fades) {
      if (fades) reaches[level].set(from, to);
      spans[level].within = (from * (fades ? PLANT_FADE.from : 1)) ** 2;
      spans[level].beyond = to ** 2;
    },
    turn(metres, again = turnsAgain) {
      turnsAt = metres ** 2;
      turnsAgain = again;
    },
    thin(share, from = Infinity, beyond = share) {
      kept = share;
      thinsFrom = from ** 2;
      keptBeyond = beyond;
    },
    take: level => free[level].pop(),
    give(slot) {
      show(slot, false);
      free[levelOf[slot]].push(slot);
    },
    note,
    lay,
    show: (slot, seen) => show(slot, seen && runs[slot] > 0),
    choose,
    chosen: () => chosenLast.chosen(),
    plantAt: at => [
      ...floats.subarray(at * WORDS, at * WORDS + 4),
      ...[4, 5, 6, 7].flatMap(k => [words[at * WORDS + k] & 65535, words[at * WORDS + k] >>> 16].map(THREE.DataUtils.fromHalfFloat)),
    ],
    dispose() {
      leave?.();
      plants.dispose();
      seenList.texture.dispose();
      castList.texture.dispose();
      mesh.material.dispose();
      mesh.customDepthMaterial?.dispose();
    },
  };
  mesh.plants = batch; // for whoever finds the mesh in a scene and asks what it shows
  return batch;
}
