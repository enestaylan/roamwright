/**
 * Buildings that stand closed: only their outsides, out of the same plans as those one walks into (`createWalkInBuilding`), with a painted room behind
 * every window. Many of them are a few draws, for what lies near one another is one mesh.
 *
 * ```js
 * import { standClosedHouses } from 'roamwright/rendering/premises/closed-houses.js';
 * import { createWalkInKit } from 'roamwright/rendering/premises/walk-in-kit.js';
 *
 * const kit = createWalkInKit({ mirrored: skyTexture }),
 *   shed = {
 *     name: 'Shed',
 *     at: [30, -12],
 *     outline: [[0, 0], [0, 8], [12, 8], [12, 0]],
 *     storeys: [{ height: 3.4, rooms: { name: 'store', doors: [{ at: [6, 8], wide: 1.8, barred: true }] } }],
 *   };
 * standClosedHouses({ plans: [shed], kit, parent: scene });
 * ```
 *
 * @level world
 * @need buildings of a plan's kind that nobody goes into: neighbours, a skyline of a campus, what is not told from within yet
 * @module
 */
import * as THREE from 'three';
import { readBuilding } from '../../geometry/premises/building-plan.js';
import { placePrism } from '../../geometry/premises/building-solids.js';
import { cardOnly } from '../../geometry/rooms/card-only.js';
import { CLOSED_CELL, closedSquares } from '../../geometry/premises/closed-squares.js';
import { addHouses } from '../../motion/solids/house-solids.js';
import { comersOf, createWorldComers } from '../../motion/visitor/world-comers.js';
import { createPrismField } from '../../motion/solids/prism-field.js';
import { AROUND_AWAITED, drawAround, waitAround } from './drawn-around.js';
import { nextFrameOrTurn } from '../../runtime/frames/frame-yield.js';
import { cityMesh } from '../towns/city-mesh.js';

const KEEP = 1.25; // times its reach to which what stands round a house is seen by one who goes away: nobody on the edge sees it come and go

/**
 * What stands round a shut house, for the world's keeper of what is near: porches, sails, posts, tubs, tables and their chairs. Doors and glass stay with the walls.
 * @returns {import('../../motion/visitor/world-comers.js').WorldComer}
 */
function fittingsOf(plan, { group, kit, spaces, list, places, reach, pending }) {
  const [x, z] = plan.at,
    { y = 0, around } = plan,
    { place, holds, ...things } = waitAround(places, plan, around) ?? {},
    high = plan.storeys.reduce((sum, { height }) => sum + height, 0) / 2,
    radius = Math.max(...plan.outline.map(([px, pz]) => Math.hypot(px, high, pz)));
  let isSeen = false;
  place?.drop(); // (the keeper has one of its own for it)
  return {
    ...{ x, z, y: y + high },
    radius: holds ? Math.max(radius, Math.hypot(things.x - x, things.z - z) + things.radius) : radius,
    ...(holds && { holds }),
    awaited: AROUND_AWAITED,
    reach: () => reach() * (isSeen ? KEEP : 1),
    async make() {
      const yieldFrame = kit.turns.join();
      await yieldFrame();
      const building = readBuilding(plan),
        matrix = new THREE.Matrix4().makeRotationY(building.turn).setPosition(x, building.y, z),
        beside = drawAround({ building, around, kit, matrix, list, yieldFrame, places });
      return { building, beside, made: beside.isFurnished ? await beside.make() : null };
    },
    stand({ building, beside, made }, isShown, own, isAwaited) {
      const removals = [beside.dispose],
        solids = [...beside.solids, ...(made?.solids ?? [])];
      isSeen = isShown;
      beside.group.visible = isShown;
      group.add(beside.group);
      if (spaces && solids.length) {
        const field = createPrismField(solids.map(placePrism(building)));
        removals.push(spaces.addOverhead(field), spaces.solids.add(field));
      }
      const ready = beside.bring(made, own, isAwaited).finally(() => pending.delete(ready));
      pending.add(ready);
      return {
        ...{ comes: true, ready },
        show(is) {
          isSeen = beside.group.visible = is;
        },
        letGo() {
          isSeen = false;
          for (const undo of removals) undo();
        },
      };
    },
  };
}

const FINE_SEEN = 110; // metres past a square of houses to which the bars of its windows and railings are drawn

/**
 * Stands them.
 *
 * @param {object} o
 * @param {object[]} o.plans Each as `readBuilding` takes it, with a door to the open, which stays shut.
 * @param {ReturnType<import('./walk-in-kit.js').createWalkInKit>} o.kit Gives the walls and painted rooms, and the materials of what stands `around` a house.
 * @param {number} [o.reach=160] Metres from the bounds of a plan with `around` within which its fittings are seen, a quarter farther by one who goes away. The nearest are made before all else, and before a view of them opens.
 * @param {object} [o.list] The world's own kinds of things for `drawAround`.
 * @param {THREE.Object3D} o.parent
 * @param {ReturnType<import('../../motion/solids/spaces.js').createSpaces>} [o.spaces] The walker's, to be told their walls and roofs.
 * @param {number} [o.cell=160] The side of the squares whose houses are one mesh, metres.
 * @param {ReturnType<import('../../geometry/premises/closed-squares.js').beginClosedHouses>} [o.begun] What the page's workers have begun to build of the same plans, in the same squares: the
 *   page then builds only what none of them could. All is made here, at once, unless given.
 * @param {ReturnType<import('../../motion/visitor/world-comers.js').createWorldComers>} [o.comers] Who has made what is near (`world.comers`): the bars of the windows and railings of what is `begun` are there only while somebody is; without it all of them, seen from near by.
 * @returns {{ group: THREE.Group, houses: { name: string, points: number[][], y0: number, y1: number }[], ready: Promise<void>, update: (camera: THREE.Camera, scale?: number) => void, settled: () => Promise<void>, dispose: () => void }} `houses` as `addHouses` takes them, their
 *   outlines in the world; `ready` once the shells stand. Call `update(camera, level.reach)` each frame. Infinity keeps every fitting. Await `settled()` for a still.
 */
export function standClosedHouses({
  plans,
  kit,
  parent,
  spaces = null,
  cell = CLOSED_CELL,
  begun = null,
  comers = comersOf(parent),
  reach = 160,
  list,
}) {
  const group = new THREE.Group(),
    houses = [],
    held = [],
    eye = new THREE.Vector3(),
    pending = new Set(),
    keeper = comers ?? createWorldComers(),
    takeAway = [];
  let isGone = false,
    seenTo = 0; // metres, once somebody has said what they see
  const fittings = keeper.add(
    plans
      .filter(plan => plan.around)
      .map(plan => fittingsOf(plan, { group, kit, spaces, list, places: keeper.places, pending, reach: () => seenTo })),
  );
  takeAway.push(fittings.drop);
  parent.add(group);
  function meshOf(parts, material, name) {
    const mesh = Object.assign(cityMesh(parts, material), { name });
    held.push(cardOnly(mesh.geometry, { isOwn: true }));
    return mesh;
  }
  // Bars that a worker makes again when somebody comes near, and that nobody holds meanwhile.
  function barsNear(rows) {
    const more = comers.add(
      rows.map(({ sphere: [x, y, z, radius], of }) => ({
        ...{ x, y, z, radius },
        reach: () => FINE_SEEN,
        make: () => begun.bars(of),
        stand(parts, isShown) {
          const mesh = Object.assign(cityMesh(parts, kit.outside), {
            name: 'bars of closed houses',
            castShadow: false,
            matrixAutoUpdate: false,
            visible: isShown,
          });
          cardOnly(mesh.geometry, { isOwn: true });
          group.add(mesh);
          return {
            show: is => (mesh.visible = is),
            letGo() {
              mesh.removeFromParent();
              mesh.geometry.dispose();
            },
          };
        },
      })),
    );
    takeAway.push(more.drop);
  }
  function stand(squares) {
    if (isGone) return;
    const left = []; // bars that no worker has sent yet
    for (const { walls, panes, fine, houses: own, steps } of squares) {
      for (const parts of fine) {
        if (!parts.position) {
          left.push(parts);
          continue;
        }
        const [x, y, z, r] = parts.sphere,
          mesh = meshOf(parts, kit.outside, 'bars of closed houses'),
          near = new THREE.LOD().addLevel(mesh).addLevel(new THREE.Object3D(), FINE_SEEN + r);
        mesh.castShadow = false;
        mesh.position.set(-x, -y, -z);
        near.position.set(x, y, z);
        group.add(near);
      }
      for (const [parts, material] of [
        [walls, kit.outside],
        [panes, kit.painted],
      ]) {
        if (!parts) continue;
        const mesh = meshOf(parts, material, parts === walls ? 'closed houses' : 'their panes');
        mesh.castShadow = parts === walls;
        mesh.matrixAutoUpdate = false;
        group.add(mesh);
      }
      houses.push(...own);
      if (!spaces) continue;
      takeAway.push(addHouses(spaces, own));
      if (!steps.length) continue;
      const field = createPrismField(steps);
      takeAway.push(spaces.addOverhead(field), spaces.solids.add(field));
    }
    if (left.length) barsNear(left);
  }
  let ready = Promise.resolve();
  if (begun)
    ready = Promise.all(
      begun.shares.map(async (work, share, all) => {
        const squares = await work;
        if (squares && !comers)
          for (const square of squares) square.fine = await Promise.all(square.fine.map(async ({ of }) => ({ ...(await begun.bars(of)) })));
        stand(squares ?? closedSquares(plans, { cell: begun.cell, share, of: all.length }));
        all[share] = null; // its arrays are the meshes' now
      }),
    ).then(() => {});
  else stand(closedSquares(plans, { cell }));
  return {
    ...{ group, houses, ready },
    update(camera, scale = kit.whole ? Infinity : 1) {
      if (isGone) return;
      seenTo = reach * scale;
      if (!comers) keeper.follow(0, eye.setFromMatrixPosition(camera.matrixWorld));
    },
    async settled() {
      await ready;
      while (!isGone && fittings.near().some(({ stands }) => !stands)) {
        if (!comers) keeper.makeSome();
        await nextFrameOrTurn();
      }
      await Promise.all(pending);
    },
    dispose() {
      isGone = true;
      for (const undo of takeAway) undo?.();
      for (const geometry of held) geometry.dispose();
      group.removeFromParent();
    },
  };
}
