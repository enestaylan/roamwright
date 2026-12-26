/**
 * Machines that work by themselves where they stand: cranes, gates, bridges, lifts, engines of war, each by the hour, the wind or its own round
 * (motion/machines/machine-work.js). All of one make are drawn together, each part of them once, so ten cranes cost the draws of one.
 *
 * ```js
 * const works = createMachines({
 *   parent: scene,
 *   groundAt,
 *   machines: [
 *     { kind: 'jibCrane', x: 6, z: -4, options: { burden: { of: 'crate' } } },
 *     { kind: 'gate', x: 0, z: 12, works: state => void (state.open = state.hour > 7 ? 1 : 0) },
 *   ],
 * });
 * works.update(seconds, { hour: 9 }); // each frame
 * ```
 *
 * @level place
 * @need cranes, gates, bridges or engines that work by themselves in a place of my own
 * @cost a draw for each part that moves and one for what stands still, however many machines of one make; more where a kit has several materials
 * @module
 */
import { DynamicDrawUsage, Euler, Group, InstancedMesh, Matrix4, MeshStandardMaterial, Sphere, Vector3 } from 'three';
import { TAU } from '../../math/numbers/scalar.js';
import { GeometryBuilder } from '../../geometry/builder/builder.js';
import { footOutlines } from '../../geometry/ground/foot-outlines.js';
import { machineKind } from '../../geometry/machines/machine-kinds.js';
import { splitMoving } from '../../geometry/builder/moving-parts.js';
import { machineState, workOf } from '../../motion/machines/machine-work.js';
import { movementOf } from '../../motion/machines/part-moves.js';
import { poseParts } from '../../motion/machines/pose-parts.js';
import { checkWholeRows } from '../../runtime/kinds/check-rows.js';
import { MACHINE_FIELDS } from './machine-fields.js';

const AIR = 3, // metres a second, where no wind is given
  STREAM = 1.2, // and of water
  NEAR = 0.8; // metres before and behind it that a machine on its way feels the ground at

const body = new Matrix4(),
  lean = new Euler(0, 0, 0, 'YXZ'),
  point = new Vector3();

// Which rows can share their shapes: a text by which two that ask for the same are the same. Functions are told apart by name of their own.
const names = new WeakMap();
let named = 0;
const makeOf = ({ kind, options = {} }) =>
  JSON.stringify([kind, options], (key, value) => {
    if (typeof value !== 'function') return value;
    if (!names.has(value)) names.set(value, `part ${named++}`);
    return names.get(value);
  });

// Meshes for one who has no house kit: one builder, one material.
function plainMeshes(material) {
  return {
    kitNew: () => new GeometryBuilder(),
    kitInstanced(into, count, group) {
      if (!into.count) return [];
      const mesh = new InstancedMesh(into.build(), material, count);
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
      return [mesh];
    },
  };
}

/**
 * @param {object} options
 * @param {import('three').Object3D} options.parent What they join.
 * @param {object[]} options.machines Rows of `MACHINE_FIELDS` (machine-fields.js).
 * @param {(x: number, z: number) => number} [options.groundAt] The ground's height, metres; 0 unless given.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [options.kinds] The world's own list of kinds, where a page has more than one world.
 * @param {{ kitNew: Function, kitInstanced: Function }} [options.meshes] A house kit's builders and its instanced meshes (`createHouseKit`,
 *   `createHouseKitMeshes`), for the world's own materials; one plain material unless given.
 * @returns {Machines}
 */
export function createMachines({ parent, machines: rows, groundAt = () => 0, kinds, meshes }) {
  const group = new Group(),
    material = meshes ? null : new MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }),
    { kitNew, kitInstanced } = meshes ?? plainMeshes(material),
    makes = new Map();
  group.name = 'machines';
  checkWholeRows('createMachines', 'machines', rows, MACHINE_FIELDS);
  for (const row of rows) {
    const key = makeOf(row);
    if (!makes.has(key)) makes.set(key, []);
    makes.get(key).push(row);
  }

  const machines = [];
  const made = [...makes.values()].map(alike => {
    const [{ kind, options }] = alike,
      row = machineKind(kind, kinds),
      parts = splitMoving(kitNew, row.recipe, row.moves ?? {}, options),
      posed = poseParts(parts),
      outline = new OutlineOf(parts, row.bars),
      drawn = parts.map(({ into, places }) => kitInstanced(into, places.length * alike.length, group)),
      thrown = parts.map(({ how }) => !!how && !!movementOf(how).flies),
      goes = parts.some(({ how }) => how === 'rolls') && alike.some(({ works = row.works }) => works); // it may be anywhere by then
    const own = alike.map(({ x, z, y = groundAt(x, z), yaw = 0, seed = x * 7 + z * 3, works = row.works, state, name }) => ({
      kind,
      name: name ?? row.title,
      also: row.also,
      x,
      z,
      y,
      yaw,
      state: Object.assign(machineState((((seed % 97) + 97) % 97) * (TAU / 97)), row.stands, state),
      work: works === null || !works ? null : workOf(works),
      wide: outline.wide,
      isPosed: false,
    }));
    machines.push(...own);
    drawn.forEach((list, i) =>
      list.forEach(mesh => {
        mesh.count = mesh.instanceMatrix.count;
        mesh.visible = true;
        mesh.frustumCulled = !thrown[i] && !goes; // a shot is far from where it was thrown
        mesh.boundingSphere = roundAll(own, outline.reach);
      }),
    );
    return { own, posed, outline, drawn, goes };
  });
  parent.add(group);

  // Where a machine stands, and how it leans on its way.
  function bodyOf({ x, y, z, yaw, state: { travel } }) {
    if (!travel) return body.makeRotationY(yaw).setPosition(x, y, z);
    const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)],
      [toX, toZ] = [x + sin * travel, z + cos * travel],
      ahead = groundAt(toX + sin * NEAR, toZ + cos * NEAR),
      behind = groundAt(toX - sin * NEAR, toZ - cos * NEAR);
    return body
      .makeRotationFromEuler(lean.set(-Math.atan2(ahead - behind, NEAR * 2), yaw, 0))
      .setPosition(toX, y + (ahead + behind) / 2 - groundAt(x, z), toZ);
  }

  function update(seconds, clock = null) {
    if (!group.visible) return;
    const breeze = clock?.breeze ?? null,
      wind = breeze ? breeze.wind.speed : AIR,
      run = breeze ? breeze.uniforms.uWindDrift.value.length() : AIR * seconds;
    for (let i = 0; i < made.length; i++) {
      const { own, posed, drawn } = made[i];
      let moved = false;
      for (let j = 0; j < own.length; j++) {
        const machine = own[j],
          { state, work } = machine;
        if (!work && machine.isPosed) continue;
        state.time = seconds;
        state.hour = clock?.hour ?? 12;
        state.wind = wind;
        state.gust = breeze ? breeze.wind.gust : 0;
        state.run = run;
        state.water = STREAM * seconds;
        work?.(state, posed);
        posed.pose(state, bodyOf(machine));
        machine.isPosed = moved = true;
        for (let k = 0; k < drawn.length; k++) {
          const { frames } = posed.parts[k];
          for (let m = 0; m < drawn[k].length; m++)
            for (let n = 0; n < frames.length; n++) drawn[k][m].setMatrixAt(j * frames.length + n, frames[n]);
        }
      }
      if (moved)
        for (let k = 0; k < drawn.length; k++) for (let m = 0; m < drawn[k].length; m++) drawn[k][m].instanceMatrix.needsUpdate = true;
    }
  }
  update(0);
  return {
    group,
    machines,
    outlines: made.flatMap(({ own, outline, goes }) => (goes ? [] : own.flatMap(machine => outline.of(machine)))),
    update,
    dispose() {
      group.removeFromParent();
      for (const { drawn } of made)
        for (const mesh of drawn.flat()) {
          mesh.geometry.dispose();
          mesh.dispose();
        }
      material?.dispose();
    },
  };
}

// The ball that holds all machines of a make, as far as their parts can reach: worked out once, so that nothing is measured in a frame.
function roundAll(own, reach) {
  const ball = new Sphere();
  for (const { x, y, z } of own) ball.expandByPoint(point.set(x, y, z));
  ball.radius += reach;
  return ball;
}

// What of a make a walker bumps into: what stands still, and what bars a way for as long as it is shut.
class OutlineOf {
  constructor(parts, bars = []) {
    const posed = poseParts(parts),
      corners = i => parts[i].places.flatMap((_, n) => cornersOf(parts[i].into, posed.parts[i].frames[n]));
    posed.pose({ open: 0 });
    this.still = footOutlines(corners(0));
    this.leaves = parts.flatMap(({ name }, i) => (bars.includes(name) ? footOutlines(corners(i)) : []));
    let far = 0;
    for (let i = 0; i < parts.length; i++) for (const value of corners(i)) far = Math.max(far, Math.abs(value));
    this.reach = far * 2 + posed.lift;
    this.wide = Math.max(1, ...this.still.flatMap(({ points }) => points.map(([x, z]) => Math.hypot(x, z) * 2)));
  }
  of({ x, y, z, yaw, state }) {
    const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)],
      placed = ({ points, y0, y1 }) => ({
        points: points.map(([u, v]) => [x + u * cos + v * sin, z - u * sin + v * cos]),
        y0: y + y0,
        y1: y + y1,
      });
    return [...this.still.map(placed), ...this.leaves.map(shape => ({ ...placed(shape), stands: () => state.open < 0.5 }))];
  }
}

// The corners of what was built, in a kit of builders or in one, where it stands.
function cornersOf(into, frame) {
  const list = [];
  for (const builder of into.p ? [into] : Object.values(into)) {
    const { p = [] } = builder;
    for (let i = 0; i < p.length; i += 3) {
      point.set(p[i], p[i + 1], p[i + 2]).applyMatrix4(frame);
      list.push(point.x, point.y, point.z);
    }
  }
  return list;
}

/**
 * Machines at work.
 * @typedef {object} Machines
 * @property {Group} group What they are drawn in; nothing is worked out while it is hidden.
 * @property {{ kind: string, name: string, also?: string[], x: number, y: number, z: number, yaw: number, wide: number, state: import('../../motion/machines/machine-work.js').MachineState }[]} machines Each one, how wide a round it
 *   takes up on the ground, and what it does now: who has given it no work writes in its `state` themselves, before `update`.
 * @property {{ points: number[][], y0: number, y1: number, stands?: () => boolean }[]} outlines What a walker bumps into, for `addHouses`
 *   (motion/solids/house-solids.js); a leaf only while it is shut.
 * @property {(seconds: number, clock?: { hour?: number, breeze?: object }) => void} update Shows them as they are so many seconds on; `clock` is the hour of the day and the wind
 *   (`createWind`), noon and a light breeze unless given.
 * @property {() => void} dispose
 */
