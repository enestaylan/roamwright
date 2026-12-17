// A house kit's arrays as meshes: one mesh to a kind, instanced copies of them, or the cells of a cut kit as batches that
// cull cell by cell and are written to the graphics card a frame's share at a time.
import * as THREE from 'three';
import { geometryOf, padParts } from '../geometry/builder.js';
import { KIT_KEYS } from '../geometry/house-kit-frame.js';
import { markStill } from './still-casters.js';
import { whiteInstanceColor } from './material-lod.js';
import { createHandOver } from '../runtime/hand-over.js';
import { reserveCellBatch } from './cell-batch.js';
import { INDEX_BYTES } from './piece-batch-pack.js';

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
 * @param {number} [options.stainOpacity=0.25] Opacity for transparent ground-contact `stain` decals.
 * @returns {Record<string, THREE.MeshStandardMaterial>}
 */
export function createHouseKitMaterials({
  keys = KIT_KEYS,
  doubleSide = false,
  roughness = 0.9,
  glassRoughness = 0.25,
  stainOpacity = 0.25,
} = {}) {
  const solid = doubleSide ? { vertexColors: true, roughness, side: THREE.DoubleSide } : { vertexColors: true, roughness };
  const materials = {};
  for (const key of keys) {
    if (key === 'stain') {
      materials[key] = new THREE.MeshStandardMaterial({
        vertexColors: true,
        transparent: true,
        opacity: stainOpacity,
        depthWrite: false,
      });
    } else if (key === 'glass' && !doubleSide) {
      materials[key] = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: glassRoughness });
    } else if (key === 'cloth') {
      materials[key] = new THREE.MeshStandardMaterial({ vertexColors: true, roughness, side: THREE.DoubleSide });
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
 * @param {object} [o]
 * @param {Object<string, import('three').Material>} [o.materials] A material for each of the kit's kinds (`KIT_KEYS`), read
 * when a mesh is made; defaults to `createHouseKitMaterials()`.
 * @param {Function|null} [o.PieceBatch=null] The renderer's batch class (`createPieceBatch`), required only for `cellPieces`.
 * @param {(material: import('three').Material) => import('three').Material} [o.instancedMaterial] The material an
 * instanced copy draws with (a twin of the mesh's that reads the instance's matrix); the mesh's own if not given.
 * @param {() => boolean} [o.worldDrawn] Whether the world has been drawn yet: until it has, steps written to the card
 * run all at once (behind a loading bar) rather than paced.
 * @param {object} [o.handOver] The renderer's hand-over (`createHandOver`): `paced`, `drain` and `heldBytes`; defaults to a synchronous hand-over.
 * @param {boolean} [o.padded=false] Pad three-byte compact normal and colour arrays of static kit meshes and cells to four bytes per vertex, as settlement-quarter blocks are, so the card reads them at four-byte strides (a padded colour draws through the same program as a three-byte one: `paddedColour` of geometry-view.js).
 * @returns {object} `materials` (the resolved material map), `kitStatic(kit, parent, materialOf, pad)`, `kitMeshes(parts, parent, materialOf, pad)`,
 * `kitMeshesPaced(parts, parent, breathe, materialOf, pad)`, `instancedOf(meshes, n, group)`, `kitInstanced(kit, n, group)`, `cellPieces(cellsOfKinds, parent, far, detail, materialOf)`,
 * `pieceSwitch(batch, id)`, and `toCard(steps, signal)`.
 */
export function createHouseKitMeshes({
  materials = createHouseKitMaterials(),
  PieceBatch = null,
  instancedMaterial = m => m,
  worldDrawn = () => true,
  handOver = SYNC_HAND_OVER,
  padded = false,
  tinted = false,
} = {}) {
  const { drain, heldBytes, paced } = handOver,
    ownMaterial = k => materials[k];

  // A filled kit as meshes, one to a kind, and the kit let go; materialOf(kind) gives each kind's material, where a place has
  // stone of its own.
  function kitStatic(B, parent, materialOf, pad = padded) {
    const parts = KIT_KEYS.map(k => B[k].parts(true, pad));
    for (const k of KIT_KEYS) B[k].release();
    return kitMeshes(parts, parent, materialOf, pad);
  }
  // Same meshes as kitStatic, building and releasing one kit kind per breathe() so large sets do not hold a live frame.
  async function kitStaticPaced(B, parent, breathe = async () => {}, materialOf = ownMaterial, pad = padded) {
    const out = [];
    for (const k of KIT_KEYS) {
      const part = B[k].parts(true, pad);
      B[k].release();
      if (!part.position.length) continue;
      const m = new THREE.Mesh(geometryOf(pad ? padParts(part) : part), materialOf(k));
      m.castShadow = k !== 'glass' && k !== 'trim' && k !== 'stain';
      if (m.castShadow) markStill(m);
      m.receiveShadow = k !== 'stain';
      if (k === 'stain') m.layers.set(1);
      m.matrixAutoUpdate = false;
      parent.add(m);
      out.push(m);
      await breathe();
    }
    return out;
  }
  // A kit's arrays (GB.parts, a kind to each of KIT_KEYS) as meshes, one to a kind that has any.
  function kitMeshes(parts, parent, materialOf = ownMaterial, pad = padded) {
    const out = [];
    KIT_KEYS.forEach((k, kind) => {
      if (!parts[kind].position.length) return;
      const m = new THREE.Mesh(geometryOf(pad ? padParts(parts[kind]) : parts[kind], parts[kind].sphere), materialOf(k));
      m.castShadow = k !== 'glass' && k !== 'trim' && k !== 'stain';
      if (m.castShadow) markStill(m); // put in place once (still-casters.js)
      m.receiveShadow = k !== 'stain';
      if (k === 'stain') m.layers.set(1);
      m.matrixAutoUpdate = false;
      parent.add(m);
      out.push(m);
    });
    return out;
  }
  // Same meshes as kitMeshes, yielding via breathe() after each non-empty kit kind so large pooled sets never hold a live frame.
  async function kitMeshesPaced(parts, parent, breathe = async () => {}, materialOf = ownMaterial, pad = padded) {
    const out = [];
    for (let kind = 0; kind < KIT_KEYS.length; kind++) {
      const k = KIT_KEYS[kind];
      if (!parts[kind].position.length) continue;
      const m = new THREE.Mesh(geometryOf(pad ? padParts(parts[kind]) : parts[kind], parts[kind].sphere), materialOf(k));
      m.castShadow = k !== 'glass' && k !== 'trim' && k !== 'stain';
      if (m.castShadow) markStill(m);
      m.receiveShadow = k !== 'stain';
      if (k === 'stain') m.layers.set(1);
      m.matrixAutoUpdate = false;
      parent.add(m);
      out.push(m);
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
  // A filled kit as instanced meshes of up to n under group (instancedOf), from unpadded arrays.
  const kitInstanced = (B, n, group) => instancedOf(kitStatic(B, new THREE.Group(), undefined, false), n, group);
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
      for (const c of cells) {
        const geometry = geometryOf(padded ? padParts(c.parts) : c.parts, c.sphere),
          // A cell can arrive with short indices. Multi-draw offsets them into a 32-bit buffer.
          attributes = heldBytes(geometry) - (geometry.index?.array.byteLength ?? 0),
          bytes = attributes + (geometry.index?.count ?? 0) * INDEX_BYTES,
          verts = geometry.attributes.position.count,
          bpv = verts ? attributes / verts : 0,
          batch = batches[c.small],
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
        if (c.small) {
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

  return { cellPieces, instancedOf, kitInstanced, kitMeshes, kitMeshesPaced, kitStatic, kitStaticPaced, materials, pieceSwitch, toCard };
}
