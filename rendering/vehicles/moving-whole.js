/**
 * One vehicle or machine that moves, drawn by itself: each of its moving parts a node under the one it stands on, so that a scene can hang
 * its own things on them, light them and take a wheel away. For many of one kind, `createVehicleTrains` (rendering/vehicles/vehicle-train.js) draws
 * them all together.
 *
 * ```js
 * const paint = new THREE.MeshStandardMaterial({ vertexColors: true });
 * const cart = createMovingWhole(CARTS.cart, {
 *   newInto: () => new GeometryBuilder(),
 *   meshesOf: (into, parent) => into.mesh(paint, parent),
 * });
 * cart.follow(ahead => ({ x: 0, y: 0, z: 12 + ahead }), 12); // twelve metres on, its wheels turned by as much
 * ```
 *
 * @level whole
 * @need one cart, coach or machine of my own that moves by its parts
 * @module
 */
import { Group } from 'three';
import { splitMoving } from '../../geometry/builder/moving-parts.js';
import { poseParts } from '../../motion/machines/pose-parts.js';
import { vehicleReach } from '../../motion/vehicles/vehicle-reach.js';
import { layOnWay, vehicleLie } from '../../motion/vehicles/vehicle-rolling.js';

/**
 * Builds a kind and draws it as one that moves.
 *
 * @param {{ recipe: Object<string, object>, moves?: Object<string, string | object | Function> }} kind A row of a table of kinds, as `CARTS.coach`: its parts, and
 *   how those that move do (`splitMoving`, geometry/builder/moving-parts.js).
 * @param {object} options
 * @param {() => object} options.newInto Makes a builder or a kit of them, one for each moving part.
 * @param {(into: object, parent: Group, name: string) => void} options.meshesOf Puts what was built into `parent` as meshes; `name` is the
 *   part's, `''` for what stands still. Called once for each shape.
 * @param {object} [options.options] As `assemble` takes them: other measures and colours, parts left out.
 * @param {(joints: Object<string, object>, into: object, name: string) => void} [options.dress] Called for each shape before it is a mesh, with
 *   its joints: puts more into it, as a load on its deck.
 * @returns {MovingWhole}
 */
export function createMovingWhole({ recipe, moves = {} }, { newInto, meshesOf, options, dress }) {
  const parts = splitMoving(newInto, recipe, moves, options),
    posed = poseParts(parts),
    group = new Group(),
    nodes = {},
    moved = [], // what is written in a frame: a node for each place of each part that moves, and its frame there
    lie = { ...vehicleLie(), travel: 0 },
    reach = vehicleReach(parts),
    stands = []; // the nodes others stand on, by the part's place in the list
  group.rotation.order = 'YXZ';
  parts.forEach(({ name, how, places, into, joints }, i) => {
    dress?.(joints, into, name);
    const shape = new Group();
    meshesOf(into, shape, name);
    const own = places.map((place, j) => {
      const node = j ? shape.clone() : shape;
      node.name = place.name;
      node.matrixAutoUpdate = false;
      node.matrix.copy(place.at);
      // a rope between two parts goes with neither
      (place.on < 0 || place.to ? group : stands[place.on][place.nth]).add(node);
      if (how) moved.push({ node, local: posed.parts[i].locals[j] });
      (nodes[place.name || 'still'] ??= []).push(node);
      return node;
    });
    stands.push(own);
  });

  function move(state) {
    posed.pose(state);
    for (let i = 0; i < moved.length; i++) {
      const { node, local } = moved[i];
      node.matrix.copy(local);
      node.matrixWorldNeedsUpdate = true;
    }
  }
  move(lie);
  return {
    group,
    nodes,
    joints: Object.assign({}, ...parts.map(({ joints }) => joints)),
    beasts: reach.beasts,
    lift: posed.lift,
    move,
    follow(placeAt, travel = 0) {
      lie.travel = travel;
      layOnWay(placeAt, reach, travel, lie);
      group.position.set(lie.x, lie.y, lie.z);
      group.rotation.set(lie.pitch, lie.yaw, lie.roll);
      move(lie);
      return lie;
    },
  };
}

/**
 * One whole that moves.
 * @typedef {object} MovingWhole
 * @property {Group} group What a scene adds; its front is +z.
 * @property {Object<string, Group[]>} nodes The nodes of each moving part by its name, one for each place it has; `still` for the rest.
 * @property {Object<string, object>} joints The joints of all its parts, each in the frame of the node it moves with.
 * @property {Array<{ x: number, z: number }>} beasts Where those that draw it stand, metres from its middle.
 * @property {number} lift How far it can haul up what it lifts, metres; 0 where it lifts nothing.
 * @property {(state: object) => void} move Moves its parts where it stands: `travel`, the metres its wheels have rolled, `open`, `haul` and
 *   what else its parts move by (`movePart`, motion/machines/part-moves.js). A `VehicleLie` with `travel` is one.
 * @property {(placeAt: (ahead: number) => { x: number, y: number, z: number }, travel?: number) => object} follow Lays it on its way
 *   (`layOnWay`, motion/vehicles/vehicle-rolling.js) and moves its parts; returns how it lies, the same object each time.
 */
