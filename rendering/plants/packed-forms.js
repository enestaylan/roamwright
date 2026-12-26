/**
 * What the eye is shown of a packed wood (`packed-wood.js`): which form each tree is drawn in, by its own distance, one packed
 * instanced mesh to a form. A tree that comes past a distance dissolves from the one form into the other over a moment
 * (`changingOf`), and is wholly in one form at all other times: nobody who stands still sees a tree between two forms.
 *
 * @level place
 * @module
 */
import * as THREE from 'three';
import { geometryView } from '../../geometry/meshes/geometry-view.js';
import { copiesOf, copyInstance, ensureInstancedCapacity, flagUpload, packedMesh } from '../batches/instance-pack.js';
import { CHANGE_SECONDS, changingOf } from '../materials/material-lod.js';

const SLACK = 0.04, // of a distance: how far past it a tree goes before it changes, so that none changes to and fro
  FIRST_CAPACITY = 512, // copies a mesh has room for at first
  NEAREST_FIRST = -0.9, // the order the finest form of every wood is drawn in, after a sky and before what the trees hide
  ORDER_STEP = 0.1; // and each lighter one after it: trees of one wood hide those of the others too

/**
 * One cell of a wood, as this module reads it.
 * @typedef {object} WoodCell
 * @property {Float32Array} matrices - Its trees, sixteen numbers to each.
 * @property {Float32Array | null} colours - Their colours, three numbers to each.
 * @property {number} count - How many they are.
 * @property {number} away - Metres from the eye to the sphere round them.
 * @property {number} r - That sphere's radius, metres.
 * @property {CellForms} [forms] - Kept here: what its trees are drawn in.
 */

/**
 * What the trees of a cell are drawn in.
 * @typedef {object} CellForms
 * @property {Int8Array} form - Each tree's form, -1 before the first packing.
 * @property {Int8Array} before - The form it changes from, while it changes.
 * @property {Float64Array} since - When it began to change, in seconds; 0 while it does not.
 * @property {number} whole - The form all are in with none changing, or -1.
 * @property {number} packing - The packing it was last seen in.
 */

/**
 * Makes the meshes of a wood's forms for the eye.
 *
 * @param {Array<{ geometry: THREE.BufferGeometry, caster: THREE.BufferGeometry }>} forms - The models, the finest first, each with
 *   the one that casts for it in a coarse pass (`dressCoarseCasters`).
 * @param {object} options
 * @param {THREE.Material} options.material - What the wood is drawn with.
 * @param {number} options.total - How many trees the wood has.
 * @param {boolean} options.hasColor - Whether each has a colour of its own.
 * @returns {{ meshes: THREE.InstancedMesh[], pack: Function, unsettled: (now: number) => boolean }} `pack(cells, eye, ends, { now,
 *   jumped })` packs the trees of the cells in view, given the nearest first: `eye` in the space of their matrices, `ends` the metres at
 *   which each form gives way to the next (the last never), `now` in seconds, and `jumped` when the eye came there at once, so that
 *   nothing dissolves. `unsettled` tells whether trees have done changing since, and are to be packed again.
 */
export function createEyeForms(forms, { material, total, hasColor }) {
  const drawn = changingOf(material),
    meshes = forms.map(({ geometry, caster }, order) => {
      const mesh = packedMesh(geometryView(geometry), drawn, Math.min(total, FIRST_CAPACITY), hasColor);
      mesh.receiveShadow = true;
      mesh.userData.coarseCaster = caster;
      mesh.userData.eyeOnly = true;
      mesh.renderOrder = NEAREST_FIRST + ORDER_STEP * order;
      makeRoom(mesh, 0);
      return mesh;
    }),
    counts = forms.map(() => 0),
    filled = forms.map(() => 0);
  let packing = 0,
    lastChange = 0;

  // A mesh's room for so many trees, each with the time it changes at.
  function makeRoom(mesh, needed) {
    ensureInstancedCapacity(mesh, needed);
    const { count } = mesh.instanceMatrix;
    if (mesh.geometry.attributes.aChange?.count >= count) return;
    mesh.geometry.setAttribute('aChange', new THREE.InstancedBufferAttribute(new Float32Array(count), 1).setUsage(THREE.DynamicDrawUsage));
  }

  const beginning = (ends, form) => (form ? ends[form - 1] : 0),
    formAt = (ends, away) => {
      const form = ends.findIndex(end => away < end);
      return form < 0 ? forms.length - 1 : form;
    },
    stays = (ends, form, nearest, farthest) =>
      nearest >= beginning(ends, form) * (1 - SLACK) && (form === forms.length - 1 || farthest < ends[form] * (1 + SLACK));

  // Chooses the form of each of a cell's trees, and counts them.
  function choose(cell, eye, ends, { now, jumped }) {
    const { matrices, count } = cell,
      state = (cell.forms ??= {
        form: new Int8Array(count).fill(-1),
        before: new Int8Array(count),
        since: new Float64Array(count),
        whole: -1,
        packing: -1,
      }),
      atOnce = jumped || state.packing !== packing - 1; // nobody saw what it was before
    state.packing = packing;
    if (state.whole >= 0 && stays(ends, state.whole, cell.away, cell.away + 2 * cell.r)) {
      counts[state.whole] += count;
      return;
    }
    const { form, before, since } = state;
    let alike = true;
    for (let tree = 0; tree < count; tree++) {
      const at = tree * 16 + 12,
        away = Math.hypot(matrices[at] - eye.x, matrices[at + 1] - eye.y, matrices[at + 2] - eye.z);
      if (form[tree] < 0 || !stays(ends, form[tree], away, away)) {
        const next = formAt(ends, away);
        if (next !== form[tree]) {
          before[tree] = form[tree];
          since[tree] = now;
          form[tree] = next;
        }
      }
      if (atOnce || now - since[tree] >= CHANGE_SECONDS) since[tree] = 0;
      counts[form[tree]]++;
      if (since[tree]) {
        counts[before[tree]]++;
        lastChange = Math.max(lastChange, since[tree]);
      }
      alike &&= !since[tree] && form[tree] === form[0];
    }
    state.whole = alike ? form[0] : -1;
  }

  // Writes one tree into a form's mesh; `change` is when it began to come in, less than 0 for one that goes out.
  function write(targets, form, source, tree, change) {
    copyInstance(targets[form], filled[form], source, tree);
    targets[form].change[filled[form]++] = change;
  }

  function pack(cells, eye, ends, when) {
    packing++;
    lastChange = 0;
    counts.fill(0);
    filled.fill(0);
    for (const cell of cells) choose(cell, eye, ends, when);
    const targets = meshes.map((mesh, form) => {
      makeRoom(mesh, counts[form]);
      return { ...copiesOf(mesh), change: mesh.geometry.attributes.aChange.array };
    });
    for (const cell of cells) {
      const { form, before, since, whole } = cell.forms;
      if (whole >= 0) {
        const { matrices, colours, change } = targets[whole],
          at = filled[whole];
        matrices.set(cell.matrices, at * 16);
        if (cell.colours) colours?.set(cell.colours, at * 3);
        change.fill(0, at, (filled[whole] = at + cell.count));
        continue;
      }
      for (let tree = 0; tree < cell.count; tree++) {
        write(targets, form[tree], cell, tree, since[tree]);
        if (since[tree]) write(targets, before[tree], cell, tree, -since[tree]);
      }
    }
    meshes.forEach((mesh, form) => {
      const count = filled[form];
      mesh.count = count;
      mesh.visible = count > 0;
      if (!count) return;
      flagUpload(mesh.instanceMatrix, count);
      flagUpload(mesh.geometry.attributes.aChange, count);
      if (mesh.instanceColor) flagUpload(mesh.instanceColor, count);
    });
  }

  return { meshes, pack, unsettled: now => lastChange > 0 && now - lastChange >= CHANGE_SECONDS };
}
