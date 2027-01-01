/**
 * Draws what a crowd's people have in their hands and laps (crowd-pastimes.js says where): one draw for each form of a kind that anybody near has, none where nobody has any.
 *
 * ```js
 * const things = createThingsAtHand({ parent: scene, createMaterial: createThingMaterial });
 * const member = { ph: 0.35, bag: true, settled: 1 };
 * const place = { x: 0, y: 0, z: 0, s: 1, rx: 0, ry: 0, rz: 0 };
 * things.begin(); // each frame, before the crowd is gone through
 * things.show(member, place); // for each who is near
 * things.end();
 * ```
 *
 * @level part
 * @need the objects a crowd holds, with one material for all of them
 * @module
 */
import { InstancedMesh, MeshStandardMaterial } from 'three';
import { placeBankedAt } from '../../geometry/builder/placement.js';
import { pastimeThing } from '../../geometry/people/pastime-things.js';

const FIRST = 16, // of one form, before room is made for more
  BAG = { aside: 0.36, ahead: 0.14 }; // metres from the spot somebody rests on to the bag they set down

/**
 * The shared finish of a crowd's belongings. Apply the same local lighting as on their owners.
 * @returns {MeshStandardMaterial} One material for all forms, coloured by their vertices.
 */
export function createThingMaterial() {
  return new MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });
}

/**
 * @param {object} o
 * @param {import('three').Object3D} o.parent Where they are added.
 * @param {() => import('three').Material} [o.createMaterial] Makes what they are drawn with, for geometry with colours at its corners.
 * @returns {{ begin: () => void, show: (member: object, place: object) => void, end: () => void, dispose: () => void }}
 */
export function createThingsAtHand({ parent, createMaterial = createThingMaterial }) {
  const kinds = new Map();
  let material = null;

  const meshOf = (geometry, room) => {
    const mesh = new InstancedMesh(geometry, material, room);
    mesh.frustumCulled = false; // (they are where people are drawn, who were culled)
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.count = 0;
    mesh.visible = false;
    parent.add(mesh);
    return mesh;
  };
  // where the next of a kind goes: the numbers of its matrix
  function next(kind, ph) {
    let forms = kinds.get(kind);
    if (!forms) {
      material ??= createMaterial();
      forms = pastimeThing(kind).map(geometry => meshOf(geometry, FIRST));
      kinds.set(kind, forms);
    }
    const n = Math.floor(Math.abs(ph) * 7.13) % forms.length;
    let mesh = forms[n];
    const room = mesh.instanceMatrix.count;
    if (mesh.count === room) {
      const more = meshOf(mesh.geometry, room * 2);
      more.instanceMatrix.array.set(mesh.instanceMatrix.array);
      more.count = mesh.count;
      parent.remove(mesh);
      mesh.dispose();
      forms[n] = mesh = more;
    }
    return mesh;
  }
  // `m`: how it lies in the frame of whoever has it, which is `owner`
  function put(kind, ph, m) {
    const mesh = next(kind, ph),
      out = mesh.instanceMatrix.array,
      first = mesh.count++ * 16;
    for (let k = 0; k < 4; k++) {
      const a = m[k * 3],
        b = m[k * 3 + 1],
        c = m[k * 3 + 2];
      for (let axis = 0; axis < 3; axis++)
        out[first + k * 4 + axis] = owner[axis] * a + owner[4 + axis] * b + owner[8 + axis] * c + (k === 3 ? owner[12 + axis] : 0);
      out[first + k * 4 + 3] = k === 3 ? 1 : 0;
    }
  }
  const each = run => kinds.forEach(forms => forms.forEach(run)),
    laid = new Float64Array(12),
    owner = new Float64Array(16);

  return {
    begin: () => each(mesh => (mesh.count = 0)),
    show(member, place) {
      const { lays, bag, settled, ph } = member;
      placeBankedAt(owner, 0, place);
      if (lays?.kind) put(lays.kind, ph, lays.m);
      if (lays?.also) put(lays.also, ph, lays.n);
      if (!bag || settled < 1) return;
      const turn = Math.sin(ph * 5) * 0.7,
        side = ph % 2 < 1 ? 1 : -1;
      laid.set([Math.cos(turn), 0, -Math.sin(turn), 0, 1, 0, Math.sin(turn), 0, Math.cos(turn), side * BAG.aside, 0, BAG.ahead]);
      put('bag', ph, laid);
    },
    end: () =>
      each(mesh => {
        mesh.visible = mesh.count > 0;
        if (mesh.visible) mesh.instanceMatrix.needsUpdate = true;
      }),
    dispose() {
      each(mesh => {
        parent.remove(mesh);
        mesh.geometry.dispose();
        mesh.dispose();
      });
      kinds.clear();
      material?.dispose();
      material = null;
    },
  };
}
