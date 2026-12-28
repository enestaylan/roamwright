/**
 * What the builders of a town order of the page. They may run in a worker, which has no materials and no meshes, so they hand back plain
 * rows and arrays, and here each order is drawn: its trees in cells, its pools and lit panes, the lamplight on its walls, its plants, its
 * carved pillars, its water, and whatever else is a mesh of the builders' own arrays.
 *
 * ```js
 * import { BoxGeometry, Group, Matrix4, MeshStandardMaterial, SphereGeometry } from 'three';
 * import { createSettlementOrders } from 'roamwright/rendering/towns/settlement-orders.js';
 *
 * const leaf = new MeshStandardMaterial(),
 *   stand = createSettlementOrders({
 *     trees: { palms: { kind: 'palm', models: () => [{ near: new SphereGeometry(2), far: new BoxGeometry(3, 3, 3) }] } },
 *     treeMaterial: () => leaf,
 *   }),
 *   seen = []; // for updateNearGroups, once a frame
 * stand({ palms: new Float32Array(new Matrix4().makeTranslation(4, 0, 9).elements) }, { parent: new Group(), seen });
 * ```
 *
 * @level place
 * @need draw what a town's builders order from a worker: trees, pools, lamplight on walls, plants, masonry
 * @module
 */
import { geometryOfParts } from '../../geometry/plants/foliage.js';
import { meshOf } from '../../geometry/builder/builder.js';
import { keepArrays } from '../../geometry/meshes/geometry-view.js';
import { lampWashArrays } from '../../geometry/towns/lamp-wash.js';
import { cellNote, modelViews, nearNote, standCells } from '../batches/cells-of-copies.js';
import { flatFittingGeometry, glowMesh } from '../light/glow-mesh.js';
import { lampWashMesh } from '../light/lamp-wash.js';

/** How a town's trees stand in cells and when each cell is drawn in full: metres, unless told otherwise. */
export const TOWN_TREES = Object.freeze({
  /** The side of a cell. */
  side: 70,
  /** How near the eye comes before its trees take their full crowns, and from how far they are the land's own far cards. */
  near: 95,
  until: 1700,
  /** How much wider than the cell what is looked for in the view is, for a broad crown. */
  pad: 18,
  /** A cell of so many trees or fewer keeps to one model. */
  few: 4,
});

const WATER = { layer: 1, order: 6 }; // the layer rivers mirror from and their place in the order of drawing, which a town's channels share

/**
 * @typedef {object} OrderPlace Where an order is drawn.
 * @property {import('three').Object3D} parent What its meshes are added to.
 * @property {object[]} seen Takes a note for `updateNearGroups` (runtime/frames/detail-range.js) of all that is drawn only from near by.
 * @property {object[]} [cells] The land's cells of trees (`createCellLod`), if it has any: its trees go there and not into `seen`.
 * @property {import('three').Material} [water] What the land's rivers are drawn with, for a town's channels.
 */

/**
 * Makes what draws the orders of a world's towns.
 *
 * An order is a row with one of these: `glow` (`{ shape, size, hex, intensity, at, ry }`, a lit pane or disc), `wash` (`{ spots, col }`, the
 * light of lamps on walls), `columns` (`{ shape, matrices, colours }`), `plants` (a planted list, with `seen`), `grove` with `crowns`
 * (sixteen numbers to a tree, and its models as arrays), any key of `trees` (sixteen numbers to a tree), or `mesh` (a builder's parts) with
 * `mat`, the name of its material or `'stream'`; a mesh may have a `name`, `shadow: false`, `seen` (`{ x, z, range }`) and `breaks`, for one that is
 * cut to pieces later.
 *
 * @param {object} world
 * @param {Record<string, { kind: string, models: () => { near: object, far: object }[] }>} [world.trees={}] The trees an order may name: the
 *   key it names them by, the kind the land's far cards know them by, and their models, which are asked for once.
 * @param {() => import('three').Material} [world.treeMaterial] What trees are drawn with; it takes a copy's tint.
 * @param {Record<string, () => import('three').Material>} [world.materials={}] The materials a mesh may name.
 * @param {() => import('three').Material} [world.wash] What lamplight on walls is drawn with (`createLampWashMaterial`).
 * @param {(plants: object[]) => import('three').Object3D} [world.plants] Grows a planted list (`createPlantBeds`).
 * @param {(columns: object, parent: object, seen: object[]) => void} [world.columns] Stands carved pillars.
 * @param {Partial<typeof TOWN_TREES>} [world.reach] Changes to {@link TOWN_TREES}.
 * @returns {(order: object, place: OrderPlace) => void} Draws one order.
 */
export function createSettlementOrders({ trees = {}, treeMaterial, materials = {}, wash, plants, columns, reach = {} }) {
  const { side, few, near, until, pad } = { ...TOWN_TREES, ...reach },
    grown = new Map(), // each kind's models, through views of the towns' own, so that a town let go leaves the woods theirs
    modelsOf = key => grown.get(key) ?? grown.set(key, modelViews(trees[key].models())).get(key);

  // Trees of one kind, each cell handed to the land's cells where it has them, else shown by its distance.
  function standTrees(models, matrices, kind, { parent, seen, cells }, cut) {
    for (const cell of standCells(models, { matrices }, { material: treeMaterial(), parent, ...cut }))
      if (cells) cells.push(cellNote(cell, { tree: { kind, variant: cell.variant }, near, until, pad }));
      else seen.push(nearNote(cell, near));
  }

  const drawn = {
    wash: ({ wash: { spots, col } }, { parent }) => parent.add(lampWashMesh(lampWashArrays(spots, col), wash())),
    glow({ glow: { shape, size, hex, intensity, at, ry } }, { parent }) {
      const pane = glowMesh(flatFittingGeometry(shape, ...size), hex, intensity, parent);
      pane.position.set(...at);
      pane.rotation.y = ry;
    },
    columns: (order, { parent, seen }) => columns(order.columns, parent, seen),
    plants(order, { parent, seen }) {
      const group = plants(order.plants);
      parent.add(group);
      seen.push({ group, ...order.seen });
    },
    crowns({ grove, crowns }, place) {
      const model = { near: geometryOfParts(crowns.near), far: geometryOfParts(crowns.far) };
      standTrees([model], grove, 'grown', place);
    },
    mesh: (order, place) => (order.mat === 'stream' ? drawChannel(order, place) : drawMesh(order, place)),
  };

  // A channel is mirrored and layered as the rivers are. Their shader needs only positions for still water: no current, no shore along walls.
  function drawChannel({ mesh: { position, index } }, { parent, water }) {
    const channel = meshOf({ position, index }, water, parent, false);
    channel.layers.set(WATER.layer);
    channel.renderOrder = WATER.order;
  }

  function drawMesh({ mesh: parts, mat, shadow, seen: note, name, breaks }, { parent, seen }) {
    const mesh = meshOf(parts, materials[mat](), parent, shadow);
    if (note) seen.push({ group: mesh, ...note });
    if (name) mesh.name = name; // whoever moves or hides it finds it by this
    if (breaks) keepArrays(mesh);
  }

  return (order, place) => {
    const what = Object.keys(drawn).find(key => order[key]);
    if (what) drawn[what](order, place);
    else
      for (const [key, { kind }] of Object.entries(trees))
        if (order[key]) standTrees(modelsOf(key), order[key], kind, place, { side, few });
  };
}
