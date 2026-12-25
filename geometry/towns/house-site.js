/**
 * Where the parts of a house are built: a house kit's builders by what they hold (`into.wall`, `into.wood`, `into.roof`), with the house
 * they are for (its style, colors and chance), the kit's unit shapes, and the kit's own windows, doors and chimneys as tools. A part stands
 * in it as in any builder, by `inFrame`. In a far version a part tells its few large blocks instead of its shape. Worker-safe.
 *
 * @level part
 * @module
 */
import { Vector3 } from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { dressKey, windowDress } from './window-dress.js';

const scratch = new Vector3();

/**
 * A site over a kit, from where the kit's frame stands now.
 *
 * @param {object} o
 * @param {object} o.kit The kit whose builders take the shapes (`kitNew`).
 * @param {object} o.house The house: its style `st`, its colors, its chance `R`.
 * @param {import('three').Matrix4} o.kitFrame The frame that all of the kit's builders read.
 * @param {object} o.shapes The unit shapes.
 * @param {object} o.tools What the kit builds by itself: `kitWindow`, `kitDoor`, `kitBody` and others.
 * @param {boolean} [o.running=false] All parts draw from the house's one stream, one after another, as the kit's own forms do. Else each part
 * has a chance of its own, so that one part more does not change the others.
 * @param {FarBlocks | null} [o.far=null] Takes the blocks of the far version.
 * @returns {object} The site: the kit's builders, `M` (the frame of a part in it), `house`, `houseOf(seed)`, `shapes`, `tools`, `kit` and `far`.
 */
export function houseSite({ kit, house, kitFrame, shapes, tools, running = false, far = null }) {
  const outer = kitFrame.clone();
  let within = null;
  return Object.create(kit, {
    // every builder of the kit reads one frame, and so do the lit windows: a part's frame moves that one
    M: {
      get: () => within,
      set(frame) {
        within = frame;
        kitFrame.copy(outer);
        if (frame) kitFrame.multiply(frame);
      },
    },
    bone: { value: 0, writable: true },
    kit: { value: kit },
    house: { value: house },
    houseOf: { value: seed => (running ? house : { ...house, R: mulberry32(seed), dress: windowDress(dressKey(seed)) }) },
    shapes: { value: shapes },
    tools: { value: tools },
    far: { value: far },
  });
}

/**
 * The few blocks a house is drawn as far away. Every part tells its own, in its own frame.
 *
 * @typedef {object} FarBlocks
 * @property {(type: string, block: object) => void} add One block: `type` a unit shape of a town's far version (`box`, `cyl16`, `cone`, `pyr`,
 * `dome`, `eaves`, `gable`); `x`, `y` and `z` the middle of its foot, `wide`, `high` and `deep` in metres, `turn` about the upright and `roll`
 * about its front, its linear `color`, and the `dress` of its windows where it is a wall.
 * @property {(house: object, body: object) => number[]} body The dress of a box's walls (`boxWall`).
 * @property {(house: object, plan: object) => number[]} drum The dress of a drum's (`drumWall`).
 * @property {(house: object, walls: object, part: number, floor: number) => number[]} court The dress of a courtyard house's (`courtyardWalls`).
 * @property {number} count How many blocks were told.
 */

/**
 * Blocks told in the frame of a kit, handed to a town's far version.
 *
 * @param {object} o
 * @param {{ add: Function }} o.town Takes them: `add(type, x, y, z, sx, sy, sz, ry, color, rx, rz, wall, dress)`.
 * @param {import('three').Matrix4} o.kitFrame The frame they are told in.
 * @param {{ body: Function, court: Function, drum: Function }} o.dresses How windows are written for a far wall.
 * @returns {FarBlocks & { ids: any[] }} With what the town gave for each block.
 */
export function farBlocks({ town, kitFrame, dresses }) {
  const ids = [];
  return {
    ...dresses,
    ids,
    get count() {
      return ids.length;
    },
    add(type, { x = 0, y = 0, z = 0, wide, high, deep = wide, color, turn = 0, roll = 0, dress = null, afar }) {
      const { elements } = kitFrame;
      scratch.set(x, y, z).applyMatrix4(kitFrame);
      const facing = Math.atan2(elements[8], elements[10]) + turn;
      ids.push(town.add(type, scratch.x, scratch.y, scratch.z, wide, high, deep, facing, color, 0, roll, 0, dress, afar));
    },
  };
}
