/**
 * A lift of a building as meshes: its cabin with its own doors, going up and down in its shaft; the name of the storey it is at, within and beside each landing's doors; and the
 * doors of the landings, which open where it stands and nowhere else.
 *
 * @level part
 * @module
 */
import * as THREE from 'three';
import { DOOR_STUFFS } from '../../geometry/premises/hung-ways.js';
import { GB } from '../../geometry/builder/builder.js';
import { C } from '../../geometry/builder/primitives.js';
import { standing, within } from '../../geometry/props/craft.js';
import { hungLeaf } from '../../geometry/props/hung-doors.js';
import { buttonPlate, liftCabin } from '../../geometry/props/lift-cabin.js';
import { letterRow } from '../../geometry/props/stroke-letters.js';
import { turnedAt } from '../../geometry/props/turned.js';
import { bakeInteriorLightBuffers } from '../../math/light/interior-bake.js';
import { createLiftCallers } from '../../motion/rooms/lift-callers.js';
import { createLiftRun } from '../../motion/rooms/lift-run.js';
import { liftedField } from '../../motion/solids/lifted-field.js';
import { createPrismField } from '../../motion/solids/prism-field.js';
import { cornersOf } from './late-light.js';

const UNLIT = ['clear', 'flame'],
  LEAF = 0.026, // metres thick, a leaf of the cabin's own
  LEAF_OFF = 0.016, // metres from the cabin's edge to its middle
  WALL = 0.06, // metres of solid about the cabin
  OVER = 0.4, // metres its solid floor and ceiling are thick, so that nobody is ever through them within a frame
  WAY = 0.7, // the share its doors stand open at which one goes through
  STEEL = 0xb4b8ba,
  DIGIT = { high: 0.032, color: 0xff7a3a },
  RING = { color: 0xffb45e, wide: 0.0195 },
  LIGHT = { range: 6, down: 0.35, power: 2.9 }, // of the lamp in its ceiling
  BACK = { range: 5, power: 0.9, y: 0.35 }, // and what floor and walls throw back, without which its ceiling is black
  CORNERS = { aoRadius: 0.5, aoStrength: 0.35, aoMin: 0.55 };

const box = (x0, z0, x1, z1) => [[x0, z0], [x0, z1], [x1, z1], [x1, z0]]; // prettier-ignore

/**
 * Draws one, and sets it going.
 *
 * @param {object} o
 * @param {object} o.lift One of a building's `lifts`.
 * @param {Record<string, THREE.Material>} o.materials `inside` of `createWalkInKit`.
 * @param {number} o.base The height the building stands at, metres.
 * @param {(point: number[]) => number[]} o.toWorld Of the plan's frame, `[x, z]`.
 * @returns {{ group: THREE.Group, run: object, callers: object, fields: object[], gazeOf: Function, step: Function, dress: (each: object) => void, dispose: () => void }} `group` stands in the plan's frame; `fields`
 *   are its solids, in the world; `step(dt, people, gaze)` takes the people about in the plan's frame (`x`, `y`, `z`, `vx`, `vz`, `radius`) and says how far the cabin rose and who is `aboard`;
 *   `dress` gives a landing's door (`drawDoor`) the name of the storey, and holds its leaves to the cabin's.
 */
export function drawLift({ lift, materials, base, toWorld }) {
  const { middle, way, cabin, sill, stops, wide: doorWide, high: doorHigh } = lift,
    heights = stops.map(({ y }) => y),
    names = stops.map(({ name }) => name),
    run = createLiftRun({ stops: heights, at: Math.max(0, heights.indexOf(0)) }),
    group = new THREE.Group(),
    yaw = Math.atan2(way[0], way[1]),
    side = [way[1], -way[0]], // the cabin's own x in the plan
    seat = [0, 1].map(axis => middle[axis] + way[axis] * cabin.back), // where the cabin's own middle stands
    gone = [],
    keep = thing => (gone.push(thing), thing);
  group.name = lift.name;
  group.rotation.y = yaw;
  group.position.set(seat[0], run.y, seat[1]);

  // ── The cabin, lit by its own lamp wherever it is ──
  const fromParts = Object.fromEntries(DOOR_STUFFS.map(stuff => [stuff, new GB()])),
    { plate } = liftCabin(fromParts, { wide: cabin.wide, deep: cabin.deep, high: cabin.high, door: [doorWide, doorHigh], ...cabin.told }),
    { buttons, pane } = buttonPlate(fromParts, { at: plate.at, names, columns: names.length > 6 ? 2 : 1 }),
    glow = C(cabin.told.glow ?? 0xfff6e4),
    light = {
      ...CORNERS,
      bounds: { x0: -cabin.wide / 2, x1: cabin.wide / 2, z0: -cabin.deep / 2, z1: cabin.deep / 2 + 0.1, y0: 0, y1: cabin.high },
      windows: [],
      occluders: [],
      lamps: [{ ...LIGHT, y: cabin.high - 0.3 }, BACK].map(lamp => ({ x: 0, z: 0, r: glow[0], g: glow[1], b: glow[2], ...lamp })),
    };
  function meshesOf(parts, parent, off = [0, 0, 0]) {
    for (const [stuff, builder] of Object.entries(parts)) {
      if (!builder.count) continue;
      const geometry = keep(builder.build()),
        mesh = new THREE.Mesh(geometry, materials[stuff]);
      builder.release();
      mesh.receiveShadow = true;
      parent.add(mesh);
      if (UNLIT.includes(stuff)) continue;
      const corners = cornersOf(geometry),
        position = Float32Array.from(corners.position, (value, i) => value + off[i % 3]),
        normal = new Float32Array(corners.count * 3);
      for (let i = 0; i < corners.count; i++)
        for (let axis = 0; axis < 3; axis++) normal[i * 3 + axis] = corners.normal[i * corners.normalStride + axis] * corners.normalScale;
      const { sky, lamp } = bakeInteriorLightBuffers({ ...light, position, normal, vertexCount: corners.count });
      geometry.setAttribute('aInteriorSky', new THREE.BufferAttribute(sky, 4));
      geometry.setAttribute('aInteriorLamp', new THREE.BufferAttribute(lamp, 3));
    }
  }
  meshesOf(fromParts, group);
  const leaves = [-1, 1].map(hand => {
    const joint = new THREE.Group(),
      parts = Object.fromEntries(DOOR_STUFFS.map(stuff => [stuff, new GB()])),
      at = [(hand * doorWide) / 2, 0.006, cabin.deep / 2 + LEAF_OFF];
    hungLeaf(parts, { at: standing(0, 0, 0, 0), wide: doorWide / 2 - 0.002, high: doorHigh, hand: -hand, thick: LEAF, of: 'iron', handle: 'none', color: STEEL, seed: hand + 2 }); // prettier-ignore
    // lit as what stands a hand's breadth within, where nothing hides the lamp
    meshesOf(parts, joint, [at[0], at[1], at[2] - 0.08]);
    joint.position.set(...at);
    group.add(joint);
    return { joint, hand, from: at[0] };
  });

  // ── The names of the storeys, and the rings of the buttons, which shine ──
  const shining = write => {
      const flame = new GB();
      write({ flame });
      return keep(flame.build());
    },
    digits = names.map(text =>
      shining(into => letterRow(into, { at: standing(0, -DIGIT.high / 2, 0, 0), text, fit: 0.07, of: 'glow', ...DIGIT })),
    ),
    shown = [],
    show = (parent, frame) => {
      const mesh = new THREE.Mesh(digits[run.at], materials.flame);
      mesh.applyMatrix4(frame);
      parent.add(mesh);
      shown.push(mesh);
    },
    ring = shining(into =>
      within(into, 'glow', {}, builder =>
        turnedAt(builder, new THREE.Matrix4().makeRotationX(Math.PI / 2), [[RING.wide, 0], [RING.wide, 0.0035], [RING.wide * 0.84, 0.0035]], { sides: 18 }, C(RING.color)))), // prettier-ignore
    rings = buttons.map(({ at }) => {
      const mesh = new THREE.Mesh(ring, materials.flame);
      mesh.applyMatrix4(at);
      mesh.visible = false;
      group.add(mesh);
      return mesh;
    });
  show(group, pane.at);

  // ── What it stops and what it carries ──
  const [x, z] = [cabin.wide / 2, cabin.deep / 2],
    placed = ([px, pz]) => toWorld([seat[0] + side[0] * px + way[0] * pz, seat[1] + side[1] * px + way[1] * pz]),
    prism = (points, y0, y1, more) => ({ points: points.map(placed), y0: y0 + base, y1: y1 + base, ...more }),
    wall = (x0, z0, x1, z1, more) => prism(box(x0, z0, x1, z1), 0, cabin.high, more),
    line = sill - cabin.back, // the line of the landings' doors
    standsAt = stop => run.at === stop && run.goal === null,
    isShut = () => run.open < WAY,
    fields = [
      liftedField(
        createPrismField([
          prism(box(-x - WALL, -z - WALL, x + WALL, z + 0.05), -OVER, 0.004, { floor: true }),
          prism(box(-x - WALL, -z - WALL, x + WALL, z + 0.05), cabin.high, cabin.high + OVER),
          wall(-x - WALL, -z - WALL, x + WALL, -z),
          wall(-x - WALL, -z, -x, z),
          wall(x, -z, x + WALL, z),
          wall(-x - WALL, z - 0.03, -doorWide / 2, z + 0.04),
          wall(doorWide / 2, z - 0.03, x + WALL, z + 0.04),
          wall(-doorWide / 2, z, doorWide / 2, z + 0.04, { stands: isShut }),
        ]),
        { up: () => run.y, low: heights[0], high: heights.at(-1) },
      ),
      // each landing: its sill, and its doors where the cabin is not
      createPrismField(
        heights.flatMap((height, stop) => [
          prism(box(-doorWide / 2, z + 0.03, doorWide / 2, line), height - 0.2, height + 0.003, { floor: true }),
          prism(box(-doorWide / 2, line - 0.04, doorWide / 2, line + 0.04), height, height + doorHigh, { stands: () => !standsAt(stop) || isShut() }), // prettier-ignore
        ]),
      ),
    ],
    callers = createLiftCallers({
      ...{ run, stops: heights, wide: cabin.wide, deep: cabin.deep, front: line, door: doorWide },
      buttons: buttons.map(({ at }) => {
        const { elements } = at;
        return { at: [elements[12], elements[13], elements[14]], out: [elements[8], elements[9], elements[10]] };
      }),
    });

  const inCabin = (px, pz) => [px * side[0] + pz * side[1], px * way[0] + pz * way[1]],
    doors = [];
  function lay() {
    group.position.y = run.y;
    for (const { joint, hand, from } of leaves) joint.position.x = from + hand * run.open * (doorWide / 2) * 0.97;
    for (const [stop, { motions }] of doors) for (const motion of motions) motion.hold(standsAt(stop) ? run.open : 0);
  }
  lay();
  let told = run.at;
  return {
    ...{ group, run, callers, fields },
    dress(each) {
      const stop = stops.findIndex(({ door }) => door === each.door);
      doors.push([stop, each]);
      show(each.group, each.plate.pane.at);
      lay();
    },
    step(dt, people, gaze) {
      const before = run.y,
        ray = gaze && {
          from: (([off, out]) => [off, gaze.from[1] - run.y, out])(inCabin(gaze.from[0] - seat[0], gaze.from[2] - seat[1])),
          way: (([off, out]) => [off, gaze.way[1], out])(inCabin(gaze.way[0], gaze.way[2])),
        },
        about = people.map(person => {
          const [off, out] = inCabin(person.x - seat[0], person.z - seat[1]);
          return { person, off, out, up: person.y, comes: -inCabin(person.vx, person.vz)[1], radius: person.radius };
        }),
        { aboard, inWay } = callers.step(dt, about, ray);
      if (run.step(dt, { aboard: aboard.length > 0, inWay })) lay();
      // the storey it passes now
      const at = heights.reduce((best, height, i) => (Math.abs(height - run.y) < Math.abs(heights[best] - run.y) ? i : best), 0);
      if (at !== told) for (const mesh of shown) mesh.geometry = digits[at];
      told = at;
      rings.forEach(
        (mesh, stop) => (mesh.visible = run.calls.has(stop) || run.goal === stop || (callers.gazed === stop && callers.share > 0.15)),
      );
      return { rose: run.y - before, aboard: aboard.map(({ person }) => person) };
    },
    dispose() {
      group.removeFromParent();
      for (const geometry of gone) geometry.dispose();
    },
  };
}
