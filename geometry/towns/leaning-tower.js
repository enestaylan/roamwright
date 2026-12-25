/**
 * A tall round tower that leans as its foot sinks: a battered plinth, a slender shaft with a string course every second storey, paired
 * windows under hoods, a door raised so that its sill lies level with the ground once all has tilted, a ring of merlons and a pointed
 * cap. It leans towards its door, along +z of the builder's frame, and gives back what a visitor bumps into. Worker-safe.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { addLeaningTower } from 'roamwright/geometry/towns/leaning-tower.js';
 *
 * const stone = new GeometryBuilder();
 * const { rounds, porch } = addLeaningTower(stone, { x: 0, z: 0, radius: 2.5, height: 44, lean: 0.17 });
 * ```
 *
 * @level part
 * @need a tower that leans over the roofs of its town
 * @module
 */
import * as THREE from 'three';
import { settleBuilder } from '../land/subsidence.js';
import { TRS, plainUnitShapes } from '../builder/primitives.js';
import { paint } from '../builder/stuff.js';
import { addRoundTower } from './fort-parts.js';

const SIDES = 16; // of the shaft: its windows and its door lie on the flats
const FLAT = Math.cos(Math.PI / SIDES); // how far a flat lies from the axis, as a share of the radius
const FOOT_OVER = 1; // the plinth's radius beyond the shaft's (m)
const PORCH_REACH = 1.22; // how far the door's frame stands out from the shaft (m)
const DOORSTEP_LEAST = 0.1; // the least a sill stands above the ground at the tower's middle (m)

const _door = new THREE.Vector3();

// Paired windows on alternate flats, each pair under a pale hood and over a sill, and a string course below every second row.
function addWindows(builder, { x, y, z, radius, height, storey, opening, trim, ring }) {
  const out = radius * FLAT;
  for (let level = 0; level < Math.floor((height - storey) / storey); level++) {
    const sill = y + storey + level * storey;
    if (level % 2 === 0) ring(sill - 0.62, radius + 0.12, 0.14, trim);
    for (let i = 0; i < SIDES / 4; i++) {
      const turn = ((i * 4 + 0.5 + (level % 2) * 2) * Math.PI) / (SIDES / 2),
        s = Math.sin(turn),
        c = Math.cos(turn);
      for (const side of [-0.22, 0.22]) builder.box(x + s * out + c * side, sill, z + c * out - s * side, 0.32, 1.46, 0.1, opening, turn);
      builder.box(x + s * out, sill - 0.14, z + c * out, 1.11, 0.15, 0.42, trim, turn);
      builder.box(x + s * out, sill + 1.45, z + c * out, 1.03, 0.19, 0.28, trim, turn);
    }
  }
}

// The door at +z: masonry that ties it to the shaft, the opening, its jambs from below the ground, and its lintel.
function addDoor(builder, { x, y, z, radius, sill, high, stone, opening, trim }) {
  const foot = y - 0.8,
    rise = sill - foot + high;
  builder.box(x, foot, z + radius + 0.48, 1.72, rise + 0.1, 1.04, stone);
  builder.box(x, sill, z + radius + 1.01, 1.43, high, 0.12, opening);
  for (const side of [-1, 1]) builder.box(x + side * 0.83, foot, z + radius + 0.55, 0.27, rise, 1.21, trim);
  builder.box(x, sill + high, z + radius + 0.55, 2.12, 0.29, 1.35, trim);
}

/**
 * Adds a leaning tower. It stands upright in the builder's frame and is then tilted in the world's, so it may stand in a town whose
 * frame is turned; what the builder held before stays put.
 *
 * @param {import('../builder/builder.js').GB} builder Takes all of it, stone and roof.
 * @param {object} options
 * @param {number} options.x Its middle in the builder's frame, in metres.
 * @param {number} [options.y=0] The ground at its middle.
 * @param {number} options.z Its middle.
 * @param {number} [options.radius=2.5] The shaft's radius in metres.
 * @param {number} [options.height=44] From the ground to the foot of its cap, in metres.
 * @param {number} [options.lean=0.17] How far it leans from upright, in radians.
 * @param {number} [options.sink=0.4] How far it has sunk, in metres: enough to keep the high side of its plinth in sloping ground.
 * @param {number} [options.footRise=2] The plinth's height above the ground, in metres.
 * @param {number} [options.storey=4] From one row of windows to the next, in metres.
 * @param {number} [options.doorHigh=2.35] The height of its door, in metres.
 * @param {number} [options.doorGround=y] The ground before its door, `radius + 1` metres from the middle: the sill is raised to it.
 * @param {import('../builder/stuff.js').Stuff} [options.stone=0xb6aa92] The colour of its walls.
 * @param {import('../builder/stuff.js').Stuff} [options.trim=0xc3b79f] Of its courses, hoods, sills and door frame.
 * @param {import('../builder/stuff.js').Stuff} [options.opening=0x413937] Of what lies dark in its windows and door.
 * @param {import('../builder/stuff.js').Stuff} [options.metal=0x706554] Of the gutter and the finial of its cap.
 * @param {import('../builder/stuff.js').Stuff} [options.roof=0x775b4f] Of its cap.
 * @returns {{ rounds: Array<{ x: number, z: number, radius: number }>, porch: { x: number, z: number, halfWide: number, halfDeep: number } }}
 *   What a visitor bumps into, in the builder's frame: the sunk plinth and its overhang at a walker's height, and the door's jambs.
 */
export function addLeaningTower(
  builder,
  {
    x,
    y = 0,
    z,
    radius = 2.5,
    height = 44,
    lean = 0.17,
    sink = 0.4,
    footRise = 2,
    storey = 4,
    doorHigh = 2.35,
    doorGround = y,
    stone: stoneStuff = 0xb6aa92,
    trim: trimStuff = 0xc3b79f,
    opening: openingStuff = 0x413937,
    metal: metalStuff = 0x706554,
    roof: roofStuff = 0x775b4f,
  },
) {
  const unit = plainUnitShapes(),
    [stone, trim, opening, metal, roof] = [stoneStuff, trimStuff, openingStuff, metalStuff, roofStuff].map(stuff => paint(builder, stuff)),
    from = builder.count,
    footRadius = radius + FOOT_OVER,
    cap = y + height,
    sin = Math.sin(lean),
    cos = Math.cos(lean),
    ring = (at, r, high, color) => builder.add(unit.cyl16, color, TRS(x, at, z, 2 * r, high, 2 * r));
  addRoundTower(builder, {
    x,
    z,
    y,
    height,
    diameter: radius * 2,
    deep: 3.5,
    cylinder: unit.cyl16,
    color: stone,
    footRise,
    footOver: 2 * FOOT_OVER,
    headOver: 1,
    merlonWidth: 0.56,
    merlonHeight: 1.72,
    merlonPitch: 1.65,
  });
  ring(y + footRise - 0.03, radius + 1.07, 0.24, trim);
  ring(y + footRise + 0.2, radius + 0.54, 0.39, stone);
  ring(cap - 0.78, radius + 0.36, 0.24, trim);
  ring(cap + 2, radius + 0.62, 0.26, metal);
  const spire = radius * 2;
  builder.add(unit.cone16, roof, TRS(x, cap + 2.22, z, spire + 1.3, spire, spire + 1.3));
  builder.add(unit.cone6, metal, TRS(x, cap + 2 + spire, z, 0.34, 1.2, 0.34));
  addWindows(builder, { x, y, z, radius, height, storey, opening, trim, ring });
  const sill = Math.max(DOORSTEP_LEAST, (doorGround - y - 0.1 + sink + footRadius * sin) / cos);
  addDoor(builder, { x, y, z, radius, sill: y + sill, high: doorHigh, stone, opening, trim });

  // the builder's frame has turned these vertices already, so the pivot and the way it leans are told in the world's
  const pivot = new THREE.Vector3(x, y, z);
  _door.set(0, 0, 1);
  if (builder.M) {
    pivot.applyMatrix4(builder.M);
    _door.transformDirection(builder.M);
  }
  settleBuilder(builder, { from, pivot: pivot.toArray(), axis: [-_door.z, _door.x], angle: lean, depth: sink });

  // where the plinth's rim comes to, seen from its middle: at its top, or where the sunk side meets the ground
  const rim = Math.max(footRadius * cos + footRise * sin, (footRadius + sink * sin) / cos),
    porchFrom = rim - footRadius,
    porchTo = (radius + PORCH_REACH) * cos + Math.min(sill + doorHigh, footRise + 0.6) * sin;
  return {
    rounds: [
      { x, z: z + sink * Math.tan(lean), radius: footRadius },
      { x, z: z + porchFrom, radius: footRadius },
    ],
    porch: { x, z: z + (porchFrom + porchTo) / 2, halfWide: 1.08, halfDeep: (porchTo - porchFrom) / 2 },
  };
}
