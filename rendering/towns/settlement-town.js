/**
 * A settlement's far version: its buildings as instanced unit shapes sharing its materials (walls, more walls for houses built
 * otherwise, and roofs; gable ends in plaster of their walls' colour under roofs drawn as `eaves`), each part able to be hidden on its
 * own while a detailed block stands over it (`createQuarterStream`), and a whole-town mesh for the distance.
 *
 * ```js
 * const { Town } = createTowns({ shapes: createUnitShapes(), farMaterial: () => material, gableMaterial: () => material });
 * const town = new Town(material, material); // what its walls and its roofs are drawn with
 * town.add('box', 0, 0, 0, 8, 6, 7, 0.2, [0.7, 0.6, 0.5]); // x, y, z, breadth, height, depth, turn, colour
 * town.build(scene);
 * ```
 *
 * @level place
 * @need a whole town seen from far off, hundreds of buildings in a few draws
 * @module
 */

import * as THREE from 'three';
import { GB, meshOf } from '../../geometry/builder/builder.js';
import { geometryView } from '../../geometry/meshes/geometry-view.js';
import { TRS } from '../../geometry/builder/primitives.js';
import { createInstanceVisibility } from '../../geometry/builder/instance-visibility.js';
import { createTownSolid } from '../../motion/solids/town-solid.js';
import { standsInScene } from '../gpu/stands.js';
import { DRUM_DRESS_ATTRIBUTE, FAR_DRESS_ATTRIBUTES } from '../../geometry/towns/window-dress.js';

const DRESSED = FAR_DRESS_ATTRIBUTES.reduce((n, [, size]) => n + size, 0); // the numbers every dressed wall carries
const DRESS_NAMES = new Set([...FAR_DRESS_ATTRIBUTES, DRUM_DRESS_ATTRIBUTE].map(([name]) => name));

/**
 * The kinds of a town's parts every town holds a list for, each one of the unit shapes. A world may add a part of any other of
 * its unit shapes too (`cyl16`, a round tower's drum: house-kit-forms.js's round tower), and the town holds that list from the
 * first part of its kind.
 */
export const TOWN_PARTS = ['box', 'cyl', 'prism', 'eaves', 'gable', 'pyr', 'cone', 'dome'];
// The kinds drawn as walls, their faces read as a facade: a box, a drum, and a round tower's drum of sixteen facets.
const WALL_PARTS = new Set(['box', 'cyl', 'cyl16']);

// A town's view of a unit shape lets go of what is its own (its walls' dressing, its binding states) and keeps the shape's
// arrays, which every town draws: it drops them before it is disposed, as disposing lets go of what a geometry holds.
function releaseView(geometry) {
  geometry.setIndex(null);
  for (const name of Object.keys(geometry.attributes)) if (!DRESS_NAMES.has(name)) geometry.deleteAttribute(name);
  geometry.dispose();
}

/**
 * The far versions of a world's settlements.
 * @param {object} options
 * @param {Object<string, import('three').BufferGeometry>} options.shapes - The world's unit shapes (`createUnitShapes`), one to each
 * of {@link TOWN_PARTS}: every town draws them, each part through a view of its own.
 * @param {() => import('three').Material} options.farMaterial - The material of a whole-town mesh for the distance (read when built).
 * @param {() => import('three').Material} options.gableMaterial - The material of the gable ends (read when built).
 * @param {{ add: (solid: object) => () => void }} [options.solids] - The solids flyers are kept out of (`createSpaces`' `solids`): the
 * houses of every town join them while the town stands and is shown. Without it they are flown through.
 * @param {object[]} [options.towns] - The list every town is kept in (for a map of their footprints); made here if not given.
 * @returns {{ Town: Function, towns: object[] }} `Town(wallMaterial, roofMaterial, ...moreWalls)`: its `items` by part kind, as
 * data a worker can build (`add`, `gableRoof`); `build(parent)` makes its instanced meshes; `buildFar(parent, roofs)` its mesh for
 * the distance (the arrays `roofs`, or a box over every third wall); `hide(ids, on)` hides the parts `ids` (`[kind, index]`) or
 * shows them again; `setFar(far)` shows the mesh for the distance in place of its parts. `Town.all` is `towns`.
 * `release()` removes a town and its rows from that list and lets go what is the town's own; `Town.releaseParent(parent)`
 * releases those raised under it, directly or within a group of its own. A wall (box or cylinder) carries its window dressing
 * (window-dress.js's FAR_DRESS_ATTRIBUTES, instance attributes the wall material's facade reads), given to `add`; a round
 * tower's drum (a `cyl16` dressed as one) carries its openings' plan too (window-dress.js's DRUM_DRESS_ATTRIBUTE), on the
 * meshes of a town where one stands.
 */
export function createTowns({ shapes, farMaterial, gableMaterial, solids, towns = [] }) {
  const _cc = new THREE.Color();
  // A unit shape without colours, drawn by a material that reads them: one white attribute for every view of the shape, so a
  // town's views hold no buffer of their own and a released town takes none of the shape's with it.
  const whites = new Map();
  const whiteOf = shape => {
    if (!whites.has(shape))
      whites.set(shape, new THREE.BufferAttribute(new Uint8Array(shape.attributes.position.count * 3).fill(255), 3, true));
    return whites.get(shape);
  };
  class Town {
    static all = towns;
    constructor(wallMat, roofMat, ...moreWalls) {
      this.wallMats = [wallMat, ...moreWalls];
      this.roofMat = roofMat;
      this.items = Object.fromEntries(TOWN_PARTS.map(kind => [kind, []]));
      this.meshes = [];
      this.slots = {}; // each part's instanced mesh and its index there, by type: [mesh, index] per part
      this.isFar = false;
      this.standDown = null; // takes its solid away
      towns.push(this);
    }
    // A part; `wall` puts a wall (box or cylinder) in another of the town's wall materials: true or 1 the second, 2 the third...;
    // `dress`, a wall's window dressing as its near house chooses it (window-dress.js's packFarDress), which its facade paints;
    // `afar`, the shape it has in the one mesh of distant roofs (town-quarter.js's distantRoofs), null to be left out there.
    add(type, x, y, z, sx, sy, sz, ry, col, rx = 0, rz = 0, wall = 0, dress = null, afar = type) {
      const item = { x, y, z, sx, sy, sz, ry, rx, rz, col };
      if (wall) item.wall = +wall;
      if (dress) item.dress = dress;
      if (afar !== type) item.afar = afar;
      const list = (this.items[type] ??= []);
      list.push(item);
      return [type, list.length - 1];
    }

    /**
     * A plain house of the blocks behind, a body under a hipped roof: where only its front rows are made near at hand.
     *
     * @param {object} house
     * @param {number} house.x The middle of its foot, metres, as `y` and `z`.
     * @param {number} house.y
     * @param {number} house.z
     * @param {number} house.wide
     * @param {number} house.deep
     * @param {number} house.high To its eaves.
     * @param {number} [house.turn=0] Radians.
     * @param {number} [house.sunk=1] Metres it goes into the ground.
     * @param {number} [house.rise=2.5] How high its roof is.
     * @param {number} [house.over=0.24] How far that stands out over the walls.
     * @param {number[]} house.wall Linear colour, as `roof`.
     * @param {number[]} house.roof
     * @param {object} [house.dress] What the material of its walls draws on them (doors, windows).
     */
    plainHouse({ x, y, z, wide, deep, high, turn = 0, sunk = 1, rise = 2.5, over = 0.24, wall, roof, dress = null }) {
      this.add('box', x, y - sunk, z, wide, high + sunk, deep, turn, wall, 0, 0, 0, dress);
      this.add('pyr', x, y + high, z, wide + 2 * over, rise, deep + 2 * over, turn, roof);
    }
    // A gable roof over walls `span` across and `len` long: its slopes in the roof's colour, overhanging by `over`, and its two
    // gable ends in the walls' own colour (as a house's are built near); the two parts' ids.
    gableRoof(x, y, z, span, rise, len, ry, roofCol, wallCol, over, rz = 0) {
      return [
        this.add('eaves', x, y, z, span + over, rise, len + over, ry, roofCol, 0, rz),
        this.add('gable', x, y, z, span, rise - 0.05, len, ry, wallCol, 0, rz),
      ];
    }
    build(parent) {
      for (const type in this.items) {
        const list = this.items[type],
          wall = WALL_PARTS.has(type),
          slots = (this.slots[type] = new Array(list.length));
        for (let k = 0; k < (wall ? this.wallMats.length : 1); k++) {
          const material = wall ? this.wallMats[k] : type === 'gable' ? gableMaterial() : this.roofMat;
          let count = 0;
          for (let i = 0; i < list.length; i++) if (!wall || (list[i].wall || 0) === k) count++;
          if (!count) continue;
          // every town draws the same unit shapes, each part through a view of its own (geometryView)
          const geo = geometryView(shapes[type]);
          if (material.vertexColors && !geo.attributes.color) geo.setAttribute('color', whiteOf(shapes[type]));
          const mesh = new THREE.InstancedMesh(geo, material, count);
          // a wall's window dressing (FAR_DRESS_ATTRIBUTES): zeros, the facade's own grid, where it has no near house to follow;
          // and a round tower's openings (DRUM_DRESS_ATTRIBUTE), held only by the meshes of a town where one stands
          const dress = wall ? FAR_DRESS_ATTRIBUTES.map(([, size]) => new Float32Array(count * size)) : null,
            [drumName, drumSize] = DRUM_DRESS_ATTRIBUTE,
            drum = wall && list.some(b => b.dress?.length > DRESSED) ? new Float32Array(count * drumSize) : null;
          let n = 0;
          for (let i = 0; i < list.length; i++) {
            const box = list[i];
            if (wall && (box.wall || 0) !== k) continue;
            mesh.setMatrixAt(n, TRS(box.x, box.y, box.z, box.sx, box.sy, box.sz, box.ry, box.rx, box.rz));
            mesh.setColorAt(n, _cc.setRGB(box.col[0], box.col[1], box.col[2]));
            if (box.dress) {
              for (let a = 0, from = 0; a < dress.length; a++) {
                const size = FAR_DRESS_ATTRIBUTES[a][1];
                for (let c = 0; c < size; c++) dress[a][n * size + c] = box.dress[from + c] ?? 0;
                from += size;
              }
              if (drum) for (let c = 0; c < drumSize; c++) drum[n * drumSize + c] = box.dress[DRESSED + c] ?? 0;
            }
            slots[i] = { show: null, id: n++ };
          }
          if (dress)
            FAR_DRESS_ATTRIBUTES.forEach(([name, size], a) => geo.setAttribute(name, new THREE.InstancedBufferAttribute(dress[a], size)));
          if (drum) geo.setAttribute(drumName, new THREE.InstancedBufferAttribute(drum, drumSize));
          mesh.castShadow = mesh.receiveShadow = true;
          mesh.matrixAutoUpdate = false;
          const show = createInstanceVisibility(mesh);
          for (let i = 0; i < list.length; i++) if (!wall || (list[i].wall || 0) === k) slots[i].show = show;
          parent.add(mesh);
          this.meshes.push(mesh);
        }
      }
      const solid = solids && createTownSolid(this.items, shapes);
      if (solid) this.standDown = solids.add({ ...solid, flightOnly: true, active: () => standsInScene(parent) });
    }
    // Only settlements with a whole-town distance switch need this mesh.
    buildFar(parent, distantRoofs) {
      if (distantRoofs) this.far = meshOf(distantRoofs, farMaterial(), parent, false);
      else {
        const builder = new GB(),
          boxes = this.items.box;
        for (let i = 0; i < boxes.length; i += 3) {
          const b = boxes[i];
          builder.add(shapes.box, b.col, TRS(b.x, b.y, b.z, b.sx * 1.75, b.sy * 1.15, b.sz * 1.75, b.ry));
        }
        this.far = builder.mesh(farMaterial(), parent, false);
      }
      this.far.visible = false;
    }
    hide(ids, on) {
      for (const [type, i] of ids) {
        const slot = this.slots[type][i];
        slot.show(slot.id, !on);
      }
    }
    setFar(far) {
      if (far === this.isFar) return;
      this.isFar = far;
      for (const m of this.meshes) m.visible = !far;
      this.far.visible = far;
    }
    // Releases the placement rows as well as the meshes: the registry must not keep a left settlement alive. The parts give up
    // their instance buffers; their geometry is a view of a unit shape's arrays, which every town draws, and stays. The mesh
    // for the distance is the town's own, and goes.
    release() {
      const at = towns.indexOf(this);
      if (at >= 0) towns.splice(at, 1);
      this.standDown?.();
      this.standDown = null;
      for (const mesh of this.meshes) {
        mesh.removeFromParent();
        mesh.dispose();
        releaseView(mesh.geometry);
      }
      if (this.far) {
        this.far.removeFromParent();
        this.far.geometry.dispose();
      }
      this.meshes.length = 0;
      this.slots = {};
      for (const type in this.items) this.items[type].length = 0;
    }
    // Releases every town raised under `parent`, or under a group of its own within it.
    static releaseParent(parent) {
      const under = mesh => {
        for (let node = mesh?.parent; node; node = node.parent) if (node === parent) return true;
        return false;
      };
      for (let i = towns.length - 1; i >= 0; i--) {
        const town = towns[i];
        if (town.meshes.some(under) || under(town.far)) town.release();
      }
    }
  }
  return { Town, towns };
}
