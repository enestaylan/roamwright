/**
 * One room of a building as meshes, with what lies open over it: its walls at once, under an even light, then its furniture and the light its windows
 * and lamps give, piece by piece over the next frames.
 *
 * @level place
 * @module
 */
import * as THREE from 'three';
import { fittingSteps, isFitted } from '../../geometry/premises/room-fittings.js';
import { buildCell } from '../../geometry/premises/room-faces.js';
import { prepareInteriorBake } from '../../math/light/interior-bake.js';
import { nextFrameOrTurn } from '../../runtime/frames/frame-yield.js';
import { bakeInteriorLightAsync } from '../light/interior-bake.js';
import { tileGeometryWork } from '../batches/frustum-tiles.js';
import { createFineAndCoarse } from '../batches/near-and-far.js';
import { footShades } from '../shadows/foot-shades.js';
import { cityMesh } from '../towns/city-mesh.js';
import { cornersOf, turnLight } from './late-light.js';

const CORNERS = { aoRadius: 1.1, aoStrength: 0.4, aoMin: 0.5 }; // how the bare light walls of a room of today darken towards each other and round what hangs on them
const PIECE = 30, // square metres of a wide room's floor whose things are drawn together
  LEAST = 3000, // and as many triangles of a stuff at least
  FINE_ONLY = ['flame', 'mirror'], // stuffs with no coarse form
  UNLIT = ['clear', 'tinted', 'flame'], // and those that take no light worked out beforehand
  COARSE = 1; // the `detail` of the coarse form
const SLICE = 3; // milliseconds of a frame that furnishing may take
const EVEN = { sky: [0.8, 0.06, 0, 0], lamp: [0.32, 0.3, 0.26] }; // what a room is lit by until its own light is worked out

// A court has no walls of its own: they are the building's outside.
const courtOf = ({ rooms }) => ({
  faces: null,
  panes: { faces: 0 },
  windows: [],
  lamps: [],
  occluders: [],
  bounds: null,
  floors: new Map(rooms.map(room => [room.id, room.parts])),
});

const NEVER = Object.freeze({ from: 0, over: Infinity });

function lightEvenly(geometry) {
  const count = geometry.getAttribute('position').count,
    [sky, lamp] = [new Float32Array(count * 4), new Float32Array(count * 3)];
  for (let i = 0; i < count; i++) {
    sky.set(EVEN.sky, i * 4);
    lamp.set(EVEN.lamp, i * 3);
  }
  geometry.setAttribute('aInteriorSky', new THREE.BufferAttribute(sky, 4));
  geometry.setAttribute('aInteriorLamp', new THREE.BufferAttribute(lamp, 3));
}

/**
 * Builds the walls, and goes on with the rest by itself.
 *
 * @param {object} o
 * @param {ReturnType<import('../../geometry/premises/building-plan.js').readBuilding>} o.building
 * @param {object} o.cell One of its `cells`.
 * @param {Record<string, THREE.Material>} o.materials `inside` of `createWalkInKit`.
 * @param {object} [o.list] The world's own kinds of things.
 * @param {(solids: object[]) => void} [o.onSolids] Told once what of its furniture stands in the way, as prisms of the building's frame.
 * @param {{ from: number, over: number, band?: number }} [o.coarse] From how many metres of the eye on the furniture of a room of more than `over` square metres is drawn
 *   in its coarse form, the two handed over pixel by pixel across a `band`; `from` 0 for never.
 * @param {() => Promise<void>} [o.yieldFrame] Waits for the next frame.
 * @returns {{ group: THREE.Group, light: { context: object, bounds: object }, ready: Promise<void>, look: (eye: { x: number, y: number, z: number }) => void, dispose: () => void }} `light` is what its
 *   baked light is worked out from; `look`, once a frame while it is drawn, is told the eye in the building's frame.
 */
export function drawCell({ building, cell, materials, list, onSolids, coarse = NEVER, yieldFrame = nextFrameOrTurn }) {
  const group = new THREE.Group(),
    { faces, panes, windows, lamps, occluders, bounds, floors } = cell.isSky ? courtOf(cell) : buildCell(building, cell),
    light = { bounds, windows, lamps: [...lamps], occluders: [...occluders], ...CORNERS },
    lit = [],
    handing = coarse.from > 0 && !cell.isSky ? createFineAndCoarse({ reach: coarse.from, band: coarse.band }) : null;
  let isGone = false;
  group.name = cell.rooms[0].name;
  const add = (mesh, casts = true) => {
    mesh.castShadow = casts;
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    group.add(mesh);
    return mesh;
  };
  if (!cell.isSky) {
    const shell = add(cityMesh(faces, materials.city));
    lightEvenly(shell.geometry);
    lit.push(cornersOf(shell.geometry));
  }
  if (panes.faces) add(cityMesh(panes, materials.clear), false);

  // What was built of one stuff as a geometry in the building's frame, under the even light.
  function laid(builder, stuff, matrix) {
    if (!builder.count) return null;
    const geometry = builder.build().applyMatrix4(matrix);
    builder.release();
    // what stands in a court has the light of the open sky
    if (!UNLIT.includes(stuff) && !cell.isSky) {
      lightEvenly(geometry);
      lit.push(cornersOf(geometry));
    }
    return geometry;
  }
  // One form of a wide room's things, cut into pieces that are shown by how far off each is.
  async function inPieces(geometry, stuff, isFar, area) {
    if (!geometry || isGone) return;
    const triangles = (geometry.index ?? geometry.attributes.position).count / 3,
      work = tileGeometryWork(geometry, { maxTriangles: Math.max(LEAST, Math.ceil((triangles * PIECE) / area)) });
    let step = work.next();
    for (let began = performance.now(); !step.done; step = work.next()) {
      if (performance.now() - began < SLICE) continue;
      await yieldFrame();
      if (isGone) return;
      began = performance.now();
    }
    for (const part of step.value) {
      const mesh = add(new THREE.Mesh(part, materials[stuff]), !UNLIT.includes(stuff));
      handing.add(mesh, isFar);
      mesh.visible = false; // until it is known from where it is seen
    }
  }

  async function goOn() {
    for (const room of cell.rooms) {
      if (!isFitted(building, room)) continue;
      await yieldFrame();
      if (isGone) return;
      const isWide = handing !== null && room.area > coarse.over,
        steps = fittingSteps(building, room, floors.get(room.id), { list, coarse: isWide ? COARSE : null });
      let step = steps.next(),
        began = performance.now();
      while (!step.done) {
        if (performance.now() - began > SLICE) {
          await yieldFrame();
          if (isGone) return;
          began = performance.now();
        }
        step = steps.next();
      }
      const fitted = step.value;
      onSolids?.(fitted.solids);
      light.occluders.push(...fitted.occluders);
      light.lamps.push(...fitted.lamps);
      const shades = !cell.isSky && footShades(fitted.occluders.map(box => ({ ...box, floor: room.y })));
      if (shades) add(new THREE.Mesh(shades, materials.footShade), false);
      for (const { builders, coarse: twins, matrix } of fitted.fits)
        for (const stuff of Object.keys(builders)) {
          if (!twins || FINE_ONLY.includes(stuff)) {
            const geometry = laid(builders[stuff], stuff, matrix);
            if (geometry) add(new THREE.Mesh(geometry, materials[stuff]), !UNLIT.includes(stuff));
            continue;
          }
          for (const [form, isFar] of [[builders, false], [twins, true]]) await inPieces(laid(form[stuff], stuff, matrix), stuff, isFar, room.area); // prettier-ignore
          if (isGone) return;
        }
    }
    await yieldFrame();
    if (isGone || cell.isSky) return;
    const context = prepareInteriorBake(light);
    light.context = context;
    for (const { geometry, position, normal } of lit) {
      const { sky, lamp } = await bakeInteriorLightAsync({ position, normal }, { ...light, context, yieldFrame });
      if (isGone) return;
      turnLight(sky, building.turn);
      for (const [name, values] of [
        ['aInteriorSky', sky],
        ['aInteriorLamp', lamp],
      ]) {
        // prettier-ignore
        geometry.attributes[name].array.set(values);
        geometry.attributes[name].needsUpdate = true;
      }
    }
  }
  return {
    group,
    light,
    ready: goOn(),
    look: eye => handing?.show(eye),
    dispose() {
      isGone = true;
      group.removeFromParent();
      group.traverse(({ geometry }) => geometry?.dispose());
    },
  };
}
