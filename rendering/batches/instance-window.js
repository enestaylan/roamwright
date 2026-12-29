/**
 * A window of instances round the eye: things stood many times alike over a wide ground (a camp's tents, a horde's shelters,
 * the stones strewn over trodden earth) drawn in full only within `range` of the eye, and beyond it as their far forms
 * (geometry/builder/far-forms.js), a few triangles each, or not at all. Each look's instanced meshes are filled once with every
 * instance; the window keeps those matrices and writes into the meshes only the instances near the eye, and the rest into
 * one instanced far mesh for each far form, rewritten whenever the eye has moved `step` metres, without allocating. Given the
 * view, only the far forms its frame takes in (padded) are written, and rewritten when it turns or moves: a camp's far tents
 * behind the eye, past the frame's sides or over a camera looking down at a few metres of ground cost the card no vertices.
 * The near instances are all drawn still: their shadows fall into the frame from anywhere, and a far shadow map drawn
 * seldom keeps what it was drawn with.
 *
 * ```js
 * const tents = new THREE.InstancedMesh(new THREE.ConeGeometry(2, 3), material, 200);
 * for (let i = 0; i < 200; i++) tents.setMatrixAt(i, new THREE.Matrix4().setPosition((i % 20) * 8, 0, -Math.floor(i / 20) * 8));
 * const camp = createInstanceWindow({ range: 60 });
 * camp.add([tents]);
 * camp.update(eye.x, eye.z); // each frame
 * ```
 *
 * @level part
 * @need hundreds of tents drawn in full only near the eye, and as light shapes past it
 * @module
 */

import * as THREE from 'three';
import { farFormArrays } from '../../geometry/builder/far-forms.js';
import { noteFarForm, noteStanding } from '../../runtime/frames/detail-forms.js';

const formGeometries = new Map();

// A view's frame, widened by VIEW_PAD every way: the window is drawn again when the view has turned VIEW_TURN (half the pad),
// moved VIEW_STEP metres or changed its lens, so nothing comes into a frame unwritten; and what stands within VIEW_KEPT metres
// of the eye is kept whatever the view, against a fast turn or a cut at the eye's side.
const VIEW_PAD = (20 * Math.PI) / 180,
  VIEW_TURN = Math.cos(VIEW_PAD / 2),
  VIEW_STEP = 5,
  VIEW_KEPT = 16,
  LENS_CHANGE = 0.01; // a share of the lens's scale

/**
 * The frame a perspective camera draws, widened by `pad` radians every way, as the tangents of its half widths and the secants
 * a sphere's radius is reached by across its sides: whether a sphere at (x, y, z) of radius r is in it is then a few products
 * (`inFrame`). Without allocating: writes into `into`.
 * @param {THREE.Camera} camera - A perspective camera with its `matrixWorldInverse` current.
 * @param {number} pad - Radians the frame is widened by on every side.
 * @param {{ tanX: number, tanY: number, secX: number, secY: number, inverse: Float32Array | number[] | null }} into
 * @returns {typeof into}
 */
export function paddedFrame(camera, pad, into) {
  const e = camera.projectionMatrix.elements;
  into.tanX = Math.tan(Math.min(Math.atan(1 / e[0]) + pad, Math.PI / 2 - 1e-3));
  into.tanY = Math.tan(Math.min(Math.atan(1 / e[5]) + pad, Math.PI / 2 - 1e-3));
  into.secX = Math.sqrt(1 + into.tanX * into.tanX);
  into.secY = Math.sqrt(1 + into.tanY * into.tanY);
  into.inverse = camera.matrixWorldInverse.elements;
  return into;
}

/**
 * Whether a sphere stands, even in part, in a padded frame (`paddedFrame`).
 * @param {{ tanX: number, tanY: number, secX: number, secY: number, inverse: ArrayLike<number> }} frame
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {number} radius - The sphere's radius.
 * @returns {boolean}
 */
export function inFrame(frame, x, y, z, radius) {
  const inverse = frame.inverse,
    vx = inverse[0] * x + inverse[4] * y + inverse[8] * z + inverse[12],
    vy = inverse[1] * x + inverse[5] * y + inverse[9] * z + inverse[13],
    ahead = -(inverse[2] * x + inverse[6] * y + inverse[10] * z + inverse[14]);
  return (
    ahead > -radius && Math.abs(vx) <= ahead * frame.tanX + radius * frame.secX && Math.abs(vy) <= ahead * frame.tanY + radius * frame.secY
  );
}

// The largest a look's instances stand out from their places: the most an instance's matrix scales along one of its axes, times
// the reach of the geometry's bounding sphere from its origin.
function lookRadius(matrices, n, geometry) {
  if (!geometry.boundingSphere) geometry.computeBoundingSphere();
  let stretch = 0;
  for (let o = 0; o < n * 16; o += 16)
    for (let c = 0; c < 12; c += 4) stretch = Math.max(stretch, Math.hypot(matrices[o + c], matrices[o + c + 1], matrices[o + c + 2]));
  return stretch * (geometry.boundingSphere.center.length() + geometry.boundingSphere.radius);
}

/**
 * A far form's geometry (geometry/builder/far-forms.js), made once and shared by every window, its vertex colours white so that a
 * material drawing vertex colours takes each instance's colour alone.
 * @param {string} form - One of `FAR_FORMS`.
 * @returns {THREE.BufferGeometry}
 */
export function farFormGeometry(form) {
  if (!formGeometries.has(form)) {
    const { position, normal } = farFormArrays(form),
      geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(position.length).fill(1), 3));
    formGeometries.set(form, geometry);
  }
  return formGeometries.get(form);
}

/**
 * Makes a window of instances.
 * @param {{ range: number, step?: number }} options - `range`: metres from the eye within which instances are drawn in
 *   full (the window's `range`, which may be changed: the window is drawn anew at its next update); `step`: metres the eye
 *   moves before the window is drawn again (a tenth of the first range).
 * @returns {{
 *   add: (meshes: THREE.InstancedMesh[], far?: { geometry: THREE.BufferGeometry, material: THREE.Material, matrix: ArrayLike<number>, color: number[] } | null, most?: number) => void,
 *   build: (parent: THREE.Object3D) => THREE.InstancedMesh[],
 *   update: (eye: { x: number, y: number, z: number }, again?: boolean, view?: THREE.Camera | null) => boolean,
 *   range: number,
 * }} `add` a look: its instanced meshes (one to a material), each filled with all its instances (`count` of them, the same
 * in each), and how it is drawn beyond the range: a far form's geometry and material, the matrix that fits the unit form to
 * the look (geometry/builder/far-forms.js farFormMatrix) and its colour, or nothing; and, where there are many more than are ever
 * near at once (stones strewn over a wide ground), the `most` drawn in full, so that the card holds no more. `build` makes the far meshes under a parent
 * once every look is added, and gives them. `update` draws the window round the eye if it has moved (or `again`: what it
 * draws was hidden while the eye moved, or the view has turned, moved or changed its lens) and says whether it drew it.
 * Given `view`, the perspective camera drawing the frame (its `matrixWorld` and `matrixWorldInverse` current), only the far
 * forms its frame takes in (padded) are drawn, and those within a few metres of the eye; far forms cast no shadow, but a
 * caller whose frame shows them again by another view (a mirror's) passes none.
 */
export function createInstanceWindow({ range, step = range / 10 }) {
  const looks = [],
    farMeshes = new Map(), // geometry -> material -> { mesh, wanted, shown }
    held = new THREE.Matrix4(),
    fit = new THREE.Matrix4();
  let lastX = 0,
    lastY = 0,
    lastZ = 0,
    lastRange = 0,
    viewed = false, // whether the window was last drawn for a view
    lastLens = 0;
  const frame = { tanX: 0, tanY: 0, secX: 0, secY: 0, inverse: null },
    lastAhead = new THREE.Vector3(),
    ahead = new THREE.Vector3();

  function add(meshes, far = null, most = Infinity) {
    const [first] = meshes,
      n = first.count,
      capacity = Math.min(n, most),
      matrices = first.instanceMatrix.array.slice(0, n * 16),
      colours = first.instanceColor ? first.instanceColor.array.slice(0, n * 3) : null;
    if (capacity < n) {
      first.instanceMatrix = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 16), 16);
      if (colours) first.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3);
    }
    first.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    first.instanceColor?.setUsage(THREE.DynamicDrawUsage);
    // the look's meshes share their instances, so a window drawn is one upload for all of them
    for (const mesh of meshes) {
      mesh.instanceMatrix = first.instanceMatrix;
      if (colours) mesh.instanceColor = first.instanceColor;
      mesh.frustumCulled = false; // its instances change: their bounds are the window's
      mesh.count = 0;
      mesh.visible = false;
      if (capacity > 0) mesh.userData.warmWhenEmpty = true;
      noteStanding(mesh, () => [{ matrices, count: n }]);
    }
    const look = { meshes, n, capacity, matrices, colours, far: null };
    if (far) {
      fit.fromArray(far.matrix);
      const farMatrices = new Float32Array(n * 16);
      for (let i = 0; i < n; i++)
        held
          .fromArray(matrices, i * 16)
          .multiply(fit)
          .toArray(farMatrices, i * 16);
      if (!farMeshes.has(far.geometry)) farMeshes.set(far.geometry, new Map());
      const byMaterial = farMeshes.get(far.geometry);
      if (!byMaterial.has(far.material)) byMaterial.set(far.material, { mesh: null, wanted: 0, shown: 0 });
      const target = byMaterial.get(far.material);
      target.wanted += n;
      look.far = { target, matrices: farMatrices, color: far.color, radius: lookRadius(farMatrices, n, far.geometry) };
    }
    looks.push(look);
  }

  function build(parent) {
    const made = [];
    for (const [geometry, byMaterial] of farMeshes)
      for (const [material, target] of byMaterial) {
        const mesh = new THREE.InstancedMesh(geometry, material, target.wanted);
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(target.wanted * 3), 3);
        mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
        mesh.frustumCulled = false;
        mesh.castShadow = false; // too far for the shadows' reach
        mesh.receiveShadow = true;
        mesh.count = 0;
        mesh.visible = false;
        if (target.wanted > 0) mesh.userData.warmWhenEmpty = true;
        target.mesh = mesh;
        noteFarForm(mesh);
        parent.add(mesh);
        made.push(mesh);
      }
    return made;
  }

  function update(eye, again = false, view = null) {
    let turned = viewed !== !!view;
    if (view) {
      const lens = view.projectionMatrix.elements[5];
      ahead.set(0, 0, -1).transformDirection(view.matrixWorld);
      turned ||=
        ahead.dot(lastAhead) < VIEW_TURN ||
        Math.abs(lens - lastLens) > lastLens * LENS_CHANGE ||
        Math.hypot(eye.x - lastX, eye.y - lastY, eye.z - lastZ) > VIEW_STEP;
    }
    // the near instances are written again only when the eye has moved or the range changed: a turn moves only the far forms
    const rewriteNear = again || lastRange !== api.range || Math.hypot(eye.x - lastX, eye.y - lastY, eye.z - lastZ) >= step;
    if (!rewriteNear && !turned) return false;
    lastRange = api.range;
    lastX = eye.x;
    lastY = eye.y;
    lastZ = eye.z;
    viewed = !!view;
    if (view) {
      lastAhead.copy(ahead);
      lastLens = view.projectionMatrix.elements[5];
      paddedFrame(view, VIEW_PAD, frame);
    }
    const reach = lastRange * lastRange,
      kept = VIEW_KEPT * VIEW_KEPT;
    for (const byMaterial of farMeshes.values()) for (const target of byMaterial.values()) target.shown = 0;
    for (const { meshes, n, capacity, matrices, colours, far } of looks) {
      const into = meshes[0].instanceMatrix.array,
        tints = colours && meshes[0].instanceColor.array;
      let near = 0;
      for (let i = 0; i < n; i++) {
        const offset = i * 16,
          dx = matrices[offset + 12] - lastX,
          dy = matrices[offset + 13] - lastY,
          dz = matrices[offset + 14] - lastZ,
          squared = dx * dx + dy * dy + dz * dz;
        if (near < capacity && squared < reach) {
          if (rewriteNear) {
            for (let k = 0; k < 16; k++) into[near * 16 + k] = matrices[offset + k];
            if (tints) for (let k = 0; k < 3; k++) tints[near * 3 + k] = colours[i * 3 + k];
          }
          near++;
        } else if (far) {
          if (
            view &&
            squared > kept &&
            !inFrame(frame, far.matrices[offset + 12], far.matrices[offset + 13], far.matrices[offset + 14], far.radius)
          )
            continue;
          const { mesh } = far.target,
            slot = far.target.shown++,
            tint = mesh.instanceColor.array,
            farInto = mesh.instanceMatrix.array;
          for (let k = 0; k < 16; k++) farInto[slot * 16 + k] = far.matrices[offset + k];
          tint[slot * 3] = far.color[0] * (tints ? colours[i * 3] : 1);
          tint[slot * 3 + 1] = far.color[1] * (tints ? colours[i * 3 + 1] : 1);
          tint[slot * 3 + 2] = far.color[2] * (tints ? colours[i * 3 + 2] : 1);
        }
      }
      if (!rewriteNear) continue;
      for (const mesh of meshes) {
        mesh.count = near;
        mesh.visible = near > 0;
      }
      meshes[0].instanceMatrix.clearUpdateRanges();
      meshes[0].instanceMatrix.addUpdateRange(0, near * 16);
      meshes[0].instanceMatrix.needsUpdate = true;
      if (tints) {
        meshes[0].instanceColor.clearUpdateRanges();
        meshes[0].instanceColor.addUpdateRange(0, near * 3);
        meshes[0].instanceColor.needsUpdate = true;
      }
    }
    for (const byMaterial of farMeshes.values())
      for (const { mesh, shown } of byMaterial.values()) {
        if (!mesh) continue;
        mesh.count = shown;
        mesh.visible = shown > 0;
        for (const attribute of [mesh.instanceMatrix, mesh.instanceColor]) {
          attribute.clearUpdateRanges();
          attribute.addUpdateRange(0, shown * attribute.itemSize);
          attribute.needsUpdate = true;
        }
      }
    return true;
  }

  const api = { add, build, update, range };
  return api;
}
