/**
 * The set as a line of sight meets it: the meshes that stand near a film's shots, as shot-sight-lines.js asks them. A mesh's
 * points are read where they are, in memory or back from the graphics card, one mesh at a time behind the curtain, and only the
 * triangles near the shots are kept, until the film ends.
 *
 * @level world
 * @module
 */
import * as THREE from 'three';
import { uploadedBufferOf } from '../../geometry/meshes/geometry-view.js';
import { growSightBvh } from '../../math/light/sight-bvh.js';
import { isFarForm, standingCopies, standsUnseen } from '../../runtime/frames/detail-forms.js';
import { readBack } from '../gpu/buffer-read-back.js';

const WHOLE = 1200, // triangles: a mesh of no more is kept whole
  MOST_INSTANCES = 400, // of one mesh, nearest its first
  OBJECTS_A_STEP = 300, // of the scene, and copies of one mesh,
  COPIES_A_STEP = 3000, // looked at between two rests
  WALL_LONG = 1.4, // metres: what is at least this long and this wide is a wall to a camera that moves
  WALL_WIDE = 0.7,
  SHIFTED = 0.03, // metres, or the same in how it is turned: a part of a prop that has moved in it
  CARRIED = 0.5, // metres from where it was looked at: a set piece that is so far off is another's obstacle by now
  FAINT = 0.45; // a pane clearer than this hides nobody

const _box = new THREE.Box3(),
  _matrix = new THREE.Matrix4(),
  _place = new THREE.Vector3(),
  _size = new THREE.Vector3();

const boundsOf = box => [box.min.x, box.min.y, box.min.z, box.max.x, box.max.y, box.max.z];
const meet = (a, b) => a[0] <= b[3] && a[3] >= b[0] && a[1] <= b[4] && a[4] >= b[1] && a[2] <= b[5] && a[5] >= b[2];
const materialOf = mesh => (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material);

const stands = ({ x, y, z }, wide, b) =>
  x > b[0] - wide && x < b[3] + wide && y > b[1] - wide && y < b[4] + wide && z > b[2] - wide && z < b[5] + wide;

/** How large a copy is drawn at the most, along any of its axes: from its row of sixteen numbers. */
function largestOf(matrices, offset) {
  let most = 0;
  for (let axis = 0; axis < 12; axis += 4) {
    most = Math.max(most, Math.hypot(matrices[offset + axis], matrices[offset + axis + 1], matrices[offset + axis + 2]));
  }
  return most;
}

/** Sky, water, the ground itself, grass, glows and whoever is posed on the card: nothing a line of sight ends at. */
function seenThrough(mesh, camera) {
  const geometry = mesh.geometry,
    material = materialOf(mesh);
  if (mesh.isSkinnedMesh || !geometry?.attributes?.position || !material) return true;
  const { aPlant, aBone, aJoint } = geometry.attributes;
  if (aPlant || (mesh.isInstancedMesh && (aBone || aJoint))) return true;
  if (camera?.layers && !mesh.layers.test(camera.layers)) return true;
  if (material.visible === false || material.depthWrite === false || material.depthTest === false) return true;
  if (material.blending === THREE.AdditiveBlending) return true;
  if (material.transparent && material.opacity < FAINT && !(material.alphaTest > 0)) return true;
  const { uniforms, defines } = material;
  if (uniforms && (uniforms.uZenith || uniforms.uDeep || uniforms.uCloud || uniforms.uGround)) return true;
  return defines?.GROUND_FIELDS !== undefined || defines?.GROUND_PLAIN !== undefined || mesh.name === 'ground';
}

/** Which face of a mesh's triangles is drawn, as Three.js has it, turned round where its matrix mirrors it. */
function sideOf(mesh, matrix) {
  const side = materialOf(mesh).side ?? THREE.FrontSide;
  if (side === THREE.DoubleSide || !matrix || matrix.determinant() >= 0) return side;
  return side === THREE.FrontSide ? THREE.BackSide : THREE.FrontSide;
}

/** An attribute's numbers, tightly packed: from its array, or from the card's own copy. */
function* numbersOf(attribute, gl, isIndex) {
  const source = attribute.isInterleavedBufferAttribute ? attribute.data : attribute,
    stride = source.stride ?? attribute.itemSize;
  let raw = source.array ?? null;
  if (!raw && attribute.isGLBufferAttribute) {
    const Typed = !isIndex ? Float32Array : attribute.type === gl?.UNSIGNED_SHORT ? Uint16Array : Uint32Array;
    if (!isIndex && attribute.type !== gl?.FLOAT) return null;
    raw = yield* readBack(gl, attribute.buffer, { bytes: attribute.count * attribute.itemSize * Typed.BYTES_PER_ELEMENT, Typed, isIndex });
  } else if (!raw) {
    const kept = uploadedBufferOf(attribute);
    if (kept)
      raw = yield* readBack(gl, kept.buffer, { bytes: kept.count * kept.TypedArray.BYTES_PER_ELEMENT, Typed: kept.TypedArray, isIndex });
  }
  if (!raw || isIndex || stride === 3) return raw;
  const count = Math.floor(raw.length / stride),
    out = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) for (let k = 0; k < 3; k++) out[i * 3 + k] = raw[i * stride + (attribute.offset ?? 0) + k];
  return out;
}

function* treeOf(geometry, gl, clip) {
  const positions = yield* numbersOf(geometry.attributes.position, gl, false),
    indices = geometry.index ? yield* numbersOf(geometry.index, gl, true) : null;
  if (!positions || (geometry.index && !indices)) return null;
  const total = indices ? indices.length : positions.length / 3,
    start = Math.max(0, geometry.drawRange.start),
    count = Math.min(total - start, geometry.drawRange.count);
  return yield* growSightBvh(positions, indices, start, count, clip && count / 3 > WHOLE ? clip : null);
}

/** One piece of a batch: its own points and triangles in the batch's buffers on the card. */
function* treeOfPiece(batch, piece, gl, clip) {
  const position = batch.geometry.attributes.position,
    index = batch.geometry.index;
  if (!piece.count || !piece.vertexCount || !position.isGLBufferAttribute || position.type !== gl?.FLOAT) return null;
  const positions = yield* readBack(gl, position.buffer, {
    from: piece.vertexStart * 12,
    bytes: piece.vertexCount * 12,
    Typed: Float32Array,
  });
  if (!positions) return null;
  let indices = null;
  if (batch.indexed && index?.isGLBufferAttribute) {
    indices = yield* readBack(gl, index.buffer, { from: piece.start * 4, bytes: piece.count * 4, Typed: Uint32Array, isIndex: true });
    if (!indices) return null;
    for (let i = 0; i < indices.length; i++) indices[i] -= piece.vertexStart;
  } else if (batch.quadFaces) {
    indices = new Uint32Array(Math.floor(piece.vertexCount / 4) * 6);
    for (let q = 0, o = 0; o < indices.length; q += 4) for (const corner of [0, 1, 2, 1, 3, 2]) indices[o++] = q + corner;
  }
  const count = indices ? indices.length : piece.vertexCount;
  return yield* growSightBvh(positions, indices, 0, count, count / 3 > WHOLE ? clip : null);
}

// A mesh's own bounds in its own frame, or null when they cannot be told.
function ownBounds(geometry, out) {
  if (!geometry.boundingBox && geometry.attributes.position.array) geometry.computeBoundingBox();
  if (geometry.boundingBox) return out.copy(geometry.boundingBox);
  return geometry.boundingSphere ? geometry.boundingSphere.getBoundingBox(out) : null;
}

/** Whether the parts of a prop hang otherwise in it than they did. */
function hasShifted(before, now) {
  if (before.length !== now.length) return true;
  return now.some(
    ({ id, local }, i) => id !== before[i].id || local.elements.some((e, k) => Math.abs(e - before[i].local.elements[k]) > SHIFTED),
  );
}

/**
 * The set of one film.
 * @param {object} options
 * @param {import('three').Scene} options.scene
 * @param {import('three').WebGLRenderer} [options.renderer] - Whose card is read for what is no longer in memory.
 * @param {import('three').Camera} [options.camera] - Whose layers are looked at.
 * @param {(root: object) => boolean} options.leftOut - Whether an object and all in it are no part of the set (people, crowds).
 * @returns {{ look: (boxes: Array<number[]>, props: Map<string, object>, soon?: Array<number[]>) => Generator<void, void>,
 *   lookAgain: (name: string, root: object) => Generator<void, boolean>, near: (box: number[]) => object[],
 *   propAt: (name: string, stance?: { at: THREE.Vector3, s: number, turn: THREE.Quaternion | null }) => object[] }}
 *   `look` takes in what now stands in the boxes, resting (`yield`) after each mesh; asked again, it adds what has come since, and
 *   takes what was moved where it is by then. With `soon`, some of the boxes, only what reaches into those is taken in yet: the rest
 *   is for another look, which finds each as if it were the first. It reads the
 *   card as buffer-read-back.js does: what it yields and takes is that module's.
 *   `lookAgain` takes a prop's parts as they are by now, and answers whether any has shifted. `near` answers what stands in a box, `propAt` a prop's meshes with the prop so placed (left out: as it stood when looked at).
 */
export function createSightSet({ scene, renderer = null, camera = null, leftOut }) {
  const standing = [], // the obstacles that never move
    props = new Map(), // by name `{ root, turn, meshes: [{ tree, local, side, id }], stood }`
    seen = new Set(),
    trees = new Map(); // by geometry, those kept whole
  const gl = renderer?.getContext?.() ?? null;
  let walked = 0; // objects of the scene

  function keep(mesh, id, matrix, box, tree, moves = false) {
    const long = _size
      .set(box[3] - box[0], box[4] - box[1], box[5] - box[2])
      .toArray()
      .sort((a, b) => b - a);
    standing.push({
      kind: 'mesh',
      id,
      mesh,
      name: mesh.name || 'set piece',
      leaves: materialOf(mesh).alphaTest > 0,
      bvh: tree,
      invMatrix: matrix ? matrix.clone().invert().elements : null,
      side: sideOf(mesh, matrix),
      box,
      moves, // by itself, from frame to frame: where it hangs later is not known
      wall:
        mesh.isPieceBatch || (!mesh.isInstancedMesh && !(materialOf(mesh).alphaTest > 0) && long[0] >= WALL_LONG && long[1] >= WALL_WIDE),
    });
  }

  function* wholeTree(geometry) {
    if (!trees.has(geometry)) trees.set(geometry, yield* treeOf(geometry, gl, null));
    return trees.get(geometry);
  }

  function* lookAtCopies(mesh, boxes) {
    const { geometry, boundingSphere: about } = mesh,
      lots = standingCopies(mesh),
      scale = mesh.matrixWorld.getMaxScaleOnAxis();
    if (!ownBounds(geometry, _box)) return;
    if (about && !lots) {
      _place.copy(about.center).applyMatrix4(mesh.matrixWorld);
      if (!boxes.some(b => stands(_place, about.radius * scale, b))) return;
    }
    const own = _box.clone(),
      reach = Math.max(own.min.length(), own.max.length()) * scale;
    let near = 0,
      met = 0; // copies looked at so far
    for (const { matrices, count } of lots ?? [{ matrices: mesh.instanceMatrix.array, count: mesh.count }]) {
      if (!matrices) continue;
      for (let i = 0; i < count && near < MOST_INSTANCES; i++, met++) {
        if (met % COPIES_A_STEP === COPIES_A_STEP - 1) yield;
        _place.fromArray(matrices, i * 16 + 12).applyMatrix4(mesh.matrixWorld);
        const wide = reach * largestOf(matrices, i * 16);
        if (!boxes.some(b => stands(_place, wide, b))) continue;
        const key = `${mesh.id}:${met}`;
        if (seen.has(key)) continue;
        _matrix.fromArray(matrices, i * 16);
        if (Math.abs(_matrix.determinant()) < 1e-12) continue; // a slot nobody has
        _matrix.premultiply(mesh.matrixWorld);
        const box = boundsOf(_box.copy(own).applyMatrix4(_matrix));
        if (!boxes.some(b => meet(b, box))) continue;
        const tree = yield* wholeTree(geometry);
        if (!tree) return;
        seen.add(key);
        near++;
        _matrix.fromArray(matrices, i * 16).premultiply(mesh.matrixWorld); // others may have used it between two rests
        keep(mesh, mesh.id, _matrix, box, tree, !lots && mesh.instanceMatrix.usage === THREE.DynamicDrawUsage);
      }
    }
    yield;
  }

  function* lookAt(mesh, boxes, soon) {
    if (mesh.isPieceBatch) {
      for (let i = 0; i < mesh.pieces.length; i++) {
        const piece = mesh.pieces[i],
          key = `${mesh.id}:${i}`;
        if (!piece || piece.shown === false || seen.has(key)) continue;
        if (piece.box) _box.copy(piece.box);
        else if (piece.sphere) piece.sphere.getBoundingBox(_box);
        else continue;
        const box = boundsOf(_box),
          clip = boxes.filter(b => meet(b, box));
        if (!soon.some(b => meet(b, box))) continue;
        seen.add(key);
        const tree = yield* treeOfPiece(mesh, piece, gl, clip);
        if (tree) keep(mesh, mesh.id, null, box, tree);
        yield;
      }
      return;
    }
    const { geometry } = mesh;
    if (mesh.isInstancedMesh) {
      yield* lookAtCopies(mesh, soon);
      return;
    }
    if (seen.has(mesh.id) || !ownBounds(geometry, _box)) return;
    const box = boundsOf(_box.applyMatrix4(mesh.matrixWorld)),
      clip = boxes.filter(b => meet(b, box));
    if (!soon.some(b => meet(b, box)) || Math.abs(mesh.matrixWorld.determinant()) < 1e-12) return;
    seen.add(mesh.id);
    _matrix.copy(mesh.matrixWorld).invert();
    const local = clip.map(([x0, y0, z0, x1, y1, z1]) => {
      _box.min.set(x0, y0, z0);
      _box.max.set(x1, y1, z1);
      return boundsOf(_box.applyMatrix4(_matrix));
    });
    const tree = yield* treeOf(geometry, gl, local);
    if (tree) keep(mesh, mesh.id, mesh.matrixWorld, box, tree);
    yield;
  }

  function* walk(object, boxes, roots, soon) {
    // what is hidden by its distance from the camera of now may stand before the camera of a later shot
    if ((!object.visible && !standsUnseen(object)) || isFarForm(object) || leftOut(object) || roots.has(object)) return;
    if (++walked % OBJECTS_A_STEP === 0) yield;
    if (object.isMesh && !seenThrough(object, camera)) yield* lookAt(object, boxes, soon);
    // a batch draws its pieces itself: its children are views of it
    if (!object.isPieceBatch) for (const child of object.children) yield* walk(child, boxes, roots, soon);
  }

  function* lookAtProp(name, root) {
    const meshes = [],
      seenAs = {
        turn: root.quaternion.clone(),
        stood: root.visible ? { at: root.position.clone(), s: root.scale.x, turn: null } : null,
        meshes,
      };
    const parts = [[root, new THREE.Matrix4()]];
    while (parts.length) {
      const [part, local] = parts.pop();
      if (part.isMesh && !part.isPieceBatch && !seenThrough(part, camera)) {
        const tree = yield* wholeTree(part.geometry),
          count = tree && part.isInstancedMesh ? Math.min(MOST_INSTANCES, part.instanceMatrix.array ? part.count : 0) : 0;
        for (let i = 0; i < count; i++) {
          const own = new THREE.Matrix4();
          part.getMatrixAt(i, own);
          if (!(Math.abs(own.determinant()) >= 1e-12)) continue; // (nor one that has no matrix of its own)
          own.premultiply(local);
          meshes.push({ id: part.id, name: part.name || name, tree, local: own, side: sideOf(part, own) });
        }
        if (tree && !part.isInstancedMesh) meshes.push({ id: part.id, name: part.name || name, tree, local, side: sideOf(part, local) });
        yield;
      }
      for (const child of part.children) {
        if (!child.visible) continue;
        if (child.matrixAutoUpdate) child.updateMatrix();
        parts.push([child, child.matrix.clone().premultiply(local)]);
      }
    }
    return seenAs;
  }

  function* lookAgain(name, root) {
    const before = props.get(name);
    if (!before || !root.visible) return false;
    const now = yield* lookAtProp(name, root);
    if (!now.meshes.length || !hasShifted(before.meshes, now.meshes)) return false;
    props.set(name, now);
    return true;
  }

  // What a film has moved since it was looked at, a mast that is felled or a ship that came alongside, is to be looked at anew.
  function forgetMoved() {
    let kept = 0;
    for (const it of standing) {
      const { mesh, invMatrix } = it;
      if (invMatrix && !mesh.isInstancedMesh && !it.moves) {
        _matrix.fromArray(invMatrix).premultiply(mesh.matrixWorld); // from where it was to where it is
        _place.set((it.box[0] + it.box[3]) / 2, (it.box[1] + it.box[4]) / 2, (it.box[2] + it.box[5]) / 2);
        const from = _size.copy(_place);
        if (_place.applyMatrix4(_matrix).distanceTo(from) > CARRIED) {
          seen.delete(mesh.id);
          continue;
        }
      }
      standing[kept++] = it;
    }
    standing.length = kept;
  }

  function* look(boxes, roots, soon = boxes) {
    scene.updateMatrixWorld(false);
    forgetMoved();
    for (const [name, root] of roots) if (!props.has(name)) props.set(name, yield* lookAtProp(name, root));
    yield* walk(scene, boxes, new Set(roots.values()), soon);
  }

  function propAt(name, stance) {
    const prop = props.get(name),
      { at, s, turn } = stance ?? prop?.stood ?? {};
    if (!prop || !(s > 0)) return [];
    _matrix.compose(at, turn ?? prop.turn, _size.setScalar(s));
    return prop.meshes.map(({ id, name: called, tree, local, side }) => ({
      kind: 'mesh',
      id,
      name: called,
      bvh: tree,
      invMatrix: local.clone().premultiply(_matrix).invert().elements,
      side,
      box: null,
      wall: false,
    }));
  }

  return { look, lookAgain, near: box => standing.filter(o => meet(o.box, box)), propAt };
}
