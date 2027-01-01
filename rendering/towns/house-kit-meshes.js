/**
 * A house kit's arrays as meshes: one mesh to a kind, instanced copies of them, or the cells of a cut kit as batches that cull cell by
 * cell and are written to the graphics card a frame's share at a time.
 *
 * ```js
 * const { kitNew, genHouse } = createHouseKit({ shapes: createUnitShapes() });
 * const kit = kitNew();
 * genHouse(kit, { x: 0, y: 0, z: 0, w: 8, d: 7, h: 6, rot: 0, form: 'gable', rise: 2, col: [0.6, 0.5, 0.4], rc: [0.3, 0.1, 0.05], seed: 4 });
 * createHouseKitMeshes().kitStatic(kit, scene);
 * ```
 *
 * @level part
 * @need to see on the page the houses I have built with the house kit
 * @module
 */

import * as THREE from 'three';
import { letGoAllBut } from '../../math/numbers/array-room.js';
import { geometryOf } from '../../geometry/meshes/geometry-view.js';
import { padParts } from '../../geometry/meshes/part-ops.js';
import { indexParts } from '../../geometry/meshes/index-parts.js';
import { EXTRA_KEYS, KIT_KEYS } from '../../geometry/builder/house-kit-palette.js';
import { extraKitParts } from '../../geometry/towns/house-kit-frame.js';
import { meshWithStonesWork } from '../../geometry/stones/loose-stones.js';
import { atOnce, inBreaths } from '../../runtime/frames/in-steps.js';
import { wornPartsWork } from '../../geometry/meshes/worn-parts.js';
import { markStill } from '../../geometry/meshes/still-mark.js';
import { whiteInstanceColor } from '../../geometry/builder/instance-color.js';
import { createStainMaterial } from '../materials/stain-material.js';
import { createHandOver } from '../../runtime/workers/hand-over.js';
import { reserveCellBatch } from '../batches/cell-batch.js';
import { INDEX_BYTES } from '../batches/piece-batch-pack.js';

// The kinds a kit's arrays may hold, in their order.
const MESH_KEYS = Object.freeze([...KIT_KEYS, ...EXTRA_KEYS]);
const FEW = 2000; // corners the page wears itself, sooner than it could hand them over
const SHEET = Object.freeze({ roughness: 0.55, metalness: 0.4 }); // of old lead or copper
const SYNC_HAND_OVER = createHandOver({ painted: () => Promise.resolve(), frameShare: () => Infinity });

/**
 * Creates a default vertex-coloured `MeshStandardMaterial` map for every house-kit part key
 * (`KIT_KEYS`), suitable for immediate rendering without custom world shaders.
 *
 * @param {object} [options]
 * @param {readonly string[]} [options.keys=KIT_KEYS] Kit material keys to populate.
 * @param {boolean} [options.doubleSide=false] Draw both faces on solid kit parts.
 * @param {number} [options.roughness=0.9] Surface roughness for matte kit parts.
 * @param {number} [options.glassRoughness=0.25] Surface roughness for `glass` when single-sided.
 * @returns {Record<string, THREE.Material>} The marks of weather and use (`stain`) by the material that reads them (stain-material.js).
 */
export function createHouseKitMaterials({ keys = KIT_KEYS, doubleSide = false, roughness = 0.9, glassRoughness = 0.25 } = {}) {
  const solid = doubleSide ? { vertexColors: true, roughness, side: THREE.DoubleSide } : { vertexColors: true, roughness };
  const materials = {};
  for (const key of new Set([...keys, ...EXTRA_KEYS])) {
    if (key === 'stain') {
      materials[key] = createStainMaterial();
    } else if (key === 'glass' && !doubleSide) {
      materials[key] = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: glassRoughness });
    } else if (key === 'cloth') {
      materials[key] = new THREE.MeshStandardMaterial({ vertexColors: true, roughness, side: THREE.DoubleSide });
    } else if (key === 'metal') {
      materials[key] = new THREE.MeshStandardMaterial({ ...solid, roughness: SHEET.roughness, metalness: SHEET.metalness });
    } else {
      materials[key] = new THREE.MeshStandardMaterial(solid);
    }
  }
  return materials;
}

/**
 * Binds a house kit's meshes to a world's materials and its renderer's batches.
 * When `materials` or `handOver` are omitted, default vertex-coloured materials
 * (`createHouseKitMaterials`) and a synchronous hand-over are used so small worlds and examples
 * can build kit meshes with one call.
 *
 * @param {object} [options]
 * @param {Object<string, import('three').Material>} [options.materials] A material for each of the kit's kinds (`KIT_KEYS`) and
 * for what few places have (`EXTRA_KEYS`: `hide` is a figure's, which reads its tags), read when a mesh is made; defaults to `createHouseKitMaterials()`.
 * @param {Function|null} [options.PieceBatch=null] The renderer's batch class (`createPieceBatch`), required only for `cellPieces`.
 * @param {(material: import('three').Material) => import('three').Material} [options.instancedMaterial] The material an
 * instanced copy draws with (a twin of the mesh's that reads the instance's matrix); the mesh's own if not given.
 * @param {() => boolean} [options.worldDrawn] Whether the world has been drawn yet: until it has, steps written to the card
 * run all at once (behind a loading bar) rather than paced.
 * @param {object} [options.handOver] The renderer's hand-over (`createHandOver`): `paced`, `drain` and `heldBytes`; defaults to a
 *   synchronous hand-over.
 * @param {boolean} [options.padded=false] Pad three-byte compact normal and colour arrays of static kit meshes and cells to four bytes per
 *   vertex, as settlement-quarter blocks are, so the card reads them at four-byte strides (a padded colour draws through the same
 *   program as a three-byte one: `paddedColour` of geometry-view.js).
 * @param {object | null} [options.workers=null] The world's pool (`createWorldWorkers`), which works out the worn edges of what `kitStaticPaced` and `kitMeshesPaced` make.
 * @param {(mesh: THREE.InstancedMesh) => void} [options.tinted] Called with each instanced mesh whose instances have a colour each.
 * @returns {object} `materials` (the resolved material map), `kitStatic(kit, parent, materialOf, pad)`, `kitStaticWork`, the same as work for `overFrames`, `kitMeshes(parts, parent,
 *   materialOf, pad)`, `kitMeshesPaced(parts, parent, breathe, materialOf, pad)`, `instancedOf(meshes, n, group)`,
 *   `kitInstanced(kit, n, group)`, `cellPieces(cellsOfKinds, parent, far, detail, materialOf)`, `pieceSwitch(batch, id)`, and
 *   `toCard(steps, signal)`.
 */
export function createHouseKitMeshes({
  materials = createHouseKitMaterials(),
  PieceBatch = null,
  instancedMaterial = m => m,
  worldDrawn = () => true,
  handOver = SYNC_HAND_OVER,
  padded = false,
  workers = null,
  tinted = false,
} = {}) {
  const { drain, heldBytes, paced } = handOver,
    ownMaterial = k => materials[k];

  // The same as `wornPartsWork`, by a worker where there is one and enough to do: work for `inBreaths`.
  function* wornAway(arrays) {
    const run = arrays.position.length > FEW * 3 && workers?.pooled() ? workers.run : null;
    return (run && (yield run('worn parts', arrays).catch(() => null))) || (yield* wornPartsWork(arrays));
  }

  // One kind's arrays as meshes under `parent`: one, and another for stones among what is built (loose-stones.js); none if it has none.
  // `isOwn`: the arrays were made for this alone, and give their memory back as soon as others stand in their place.
  function* kindMesh(k, part, parent, materialOf, pad, { weld = false, isOwn = false, wear = wornPartsWork } = {}) {
    if (!part?.position.length) return [];
    const mesh = yield* meshWithStonesWork(part, materialOf(k) ?? ownMaterial(k), function* (arrays, material) {
      const { sphere } = arrays,
        held = weld ? indexParts(arrays) : material?.userData?.wornMarks === 'normal' ? yield* wear(arrays) : arrays,
        drawn = pad ? padParts(held) : held,
        one = new THREE.Mesh(geometryOf(drawn, sphere, { isOwn: isOwn || held !== arrays }), material);
      if (held !== arrays) letGoAllBut(held, drawn);
      if (isOwn) letGoAllBut(arrays, drawn);
      one.castShadow = k !== 'glass' && k !== 'trim' && k !== 'stain';
      if (one.castShadow) markStill(one); // put in place once (still-mark.js)
      one.receiveShadow = k !== 'stain';
      if (k === 'stain') one.layers.set(1);
      one.matrixAutoUpdate = false;
      return one;
    });
    const meshes = [mesh, ...mesh.children]; // stones lie beside what is built, so that whoever is handed these is handed them all
    parent.add(...meshes);
    return meshes;
  }
  // A filled kit as meshes, one to a kind, and the kit let go; materialOf(kind) gives each kind's material, where a place has
  // stone of its own.
  function kitStatic(kit, parent, materialOf = ownMaterial, pad = padded, weld = false) {
    const partsOf = k => kit[k].parts(true, pad),
      parts = [...KIT_KEYS.map(partsOf), ...extraKitParts(kit, partsOf)];
    for (const k of MESH_KEYS) kit[k]?.release();
    return MESH_KEYS.flatMap((k, kind) => atOnce(kindMesh(k, parts[kind], parent, materialOf, pad, { weld, isOwn: true })));
  }
  // Same meshes as kitStatic, as work for `overFrames` or `inBreaths`: the page only puts together what the workers wear.
  function* kitStaticWork(kit, parent, materialOf = ownMaterial, pad = padded) {
    const out = [];
    for (const k of MESH_KEYS.filter(key => KIT_KEYS.includes(key) || kit[key]?.count)) {
      const part = kit[k].parts(true, pad);
      kit[k].release();
      out.push(...(yield* kindMesh(k, part, parent, materialOf, pad, { isOwn: true, wear: wornAway })));
      yield;
    }
    return out;
  }
  // Same meshes as kitStatic, yielding within large kinds as well as between them so large sets do not hold a live frame.
  const kitStaticPaced = (kit, parent, breathe = async () => {}, materialOf = ownMaterial, pad = padded) =>
    inBreaths(kitStaticWork(kit, parent, materialOf, pad), breathe);
  // A kit's arrays (GB.parts, a kind to each of KIT_KEYS, then what there is of EXTRA_KEYS) as meshes, one to a kind that has any.
  const kitMeshes = (parts, parent, materialOf = ownMaterial, pad = padded) =>
    MESH_KEYS.flatMap((k, kind) => atOnce(kindMesh(k, parts[kind], parent, materialOf, pad)));
  // Same meshes as kitMeshes, yielding via breathe() during edge work and after each non-empty kit kind so large pooled sets never hold a live frame.
  async function kitMeshesPaced(parts, parent, breathe = async () => {}, materialOf = ownMaterial, pad = padded) {
    const out = [];
    for (let kind = 0; kind < MESH_KEYS.length; kind++) {
      const meshes = await inBreaths(kindMesh(MESH_KEYS[kind], parts[kind], parent, materialOf, pad, { wear: wornAway }), breathe);
      if (!meshes.length) continue;
      out.push(...meshes);
      await breathe();
    }
    return out;
  }
  // Meshes (a kit's, as kitStatic makes them) as instanced meshes of up to n under group, drawn from both sides and casting
  // shadows, none of them shown until they are given their instances.
  function instancedOf(meshes, n, group) {
    return meshes.map(mesh => {
      const many = new THREE.InstancedMesh(mesh.geometry, instancedMaterial(mesh.material), n);
      if (tinted) whiteInstanceColor(many);
      many.frustumCulled = false;
      many.castShadow = many.receiveShadow = true;
      many.count = 0;
      many.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      many.visible = false;
      group.add(many);
      return many;
    });
  }
  // A filled kit as instanced meshes of up to n under group (instancedOf), from unpadded arrays, each corner held and shaded once.
  const kitInstanced = (B, n, group) => instancedOf(kitStatic(B, new THREE.Group(), undefined, false, true), n, group);
  // Runs steps that write to the card (cellPieces, or a place's near detail made of them): no faster than the hand-over lets a
  // frame take once the world is drawn, and all at once while the page is still loading behind its bar, where pacing would
  // only lengthen the wait. The promise gives what the steps return.
  const toCard = (steps, signal) => (worldDrawn() ? paced(steps, signal) : Promise.resolve(drain(steps, signal)));
  // Each batch.add() runs one staging bufferData + copyBufferSubData per vertex attribute; weighting each cell keeps
  // many small cells from piling hundreds of GPU buffer commands into a single live frame.
  const CELL_COMMAND_BYTES = 256 << 10,
    ALLOC_YIELD_MIN = 512 << 10;
  // A kit's cells (cutKit: a list of cells to each of KIT_KEYS) as meshes: per kind, one batch of its large parts and one of
  // its small ones, so that cells off screen are skipped and those in view are one draw call; the small parts (weeds, iron
  // bars, crocks) cast no shadow, stay out of a water's mirror (layer 1), and each small cell is noted in `detail` with where
  // it stands and how far (`far` beyond its edge) it is drawn (a kit cut with nothing set apart needs neither). Each cell is
  // written to the card as it is added, so this is a list of steps, each yielding the bytes it wrote (including any initial
  // whole-batch GPU buffer allocation and per-cell command overhead); it returns the batches.
  function* cellPieces(cellsOfKinds, parent, far = 0, detail = [], materialOf = ownMaterial) {
    const out = [],
      shareLeft = handOver.shareLeft;
    let anyYielded = false;
    for (const [kind, k] of KIT_KEYS.entries()) {
      const cells = cellsOfKinds[kind];
      // one batch for the kind's large parts and one for its small ones: each cell is culled by its own bounds, and those in
      // view are one draw call
      const batches = {};
      for (const small of [false, true]) {
        const own = cells.filter(c => c.small === small);
        if (!own.length) continue;
        const batch = reserveCellBatch(PieceBatch, materialOf(k), own);
        batch.castShadow = !small && k !== 'glass' && k !== 'trim' && k !== 'stain';
        batch.receiveShadow = k !== 'stain';
        if (k === 'stain' || small) batch.layers.set(1);
        parent.add(batch);
        out.push(batch);
        batches[small] = batch;
      }
      for (const cell of cells) {
        const geometry = geometryOf(padded ? padParts(cell.parts) : cell.parts, cell.sphere),
          // A cell can arrive with short indices. Multi-draw offsets them into a 32-bit buffer.
          attributes = heldBytes(geometry) - (geometry.index?.array.byteLength ?? 0),
          bytes = attributes + (geometry.index?.count ?? 0) * INDEX_BYTES,
          verts = geometry.attributes.position.count,
          bpv = verts ? attributes / verts : 0,
          batch = batches[cell.small],
          heldBefore = batch.held?.vertices ?? 0,
          indicesBefore = batch.held?.indices ?? 0;
        // Before a first cell triggers a large whole-batch GPU buffer allocation on a frame that already ran prior steps,
        // give the frame back so the allocation runs cleanly on a fresh frame instead of piling onto earlier uploads.
        if (anyYielded && heldBefore === 0 && shareLeft && batch.room?.vertices) {
          const estAlloc = batch.room.vertices * bpv + batch.room.indices * INDEX_BYTES,
            left = shareLeft();
          if (estAlloc >= ALLOC_YIELD_MIN && left < estAlloc) yield left;
        }
        const id = batch.add(geometry),
          heldAfter = batch.held?.vertices ?? 0;
        if (cell.small) {
          const s = geometry.boundingSphere;
          detail.push({ m: pieceSwitch(batch, id), x: s.center.x, z: s.center.z, r: s.radius, far });
        }
        let cost = bytes + CELL_COMMAND_BYTES;
        if (heldAfter > heldBefore) cost += (heldAfter - heldBefore) * bpv;
        if (batch.held?.indices > indicesBefore) cost += (batch.held.indices - indicesBefore) * INDEX_BYTES;
        anyYielded = true;
        yield cost;
      }
    }
    return out;
  }
  // Stands in for a mesh where one piece of a batch is shown and hidden like one
  function pieceSwitch(batch, id) {
    return {
      set visible(shown) {
        batch.show(id, shown);
      },
    };
  }

  return {
    cellPieces,
    instancedOf,
    kitInstanced,
    kitMeshes,
    kitMeshesPaced,
    kitStatic,
    kitStaticPaced,
    kitStaticWork,
    materials,
    pieceSwitch,
    toCard,
  };
}
