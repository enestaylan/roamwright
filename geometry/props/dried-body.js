/**
 * A body dried to old leather in a few rags, hung by the neck or lying across what caught it: the dead of a gallows, a net or a desert, seen from some metres
 * away. Dozens of them go into one mesh. One that is come near to is a figure of the engine's own people (docs/make-a-new-people.md).
 *
 * ```js
 * import { createUnitShapes } from 'roamwright';
 * import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
 * import { hangDriedBody, layDriedBody } from 'roamwright/geometry/props/dried-body.js';
 *
 * const dead = new GeometryBuilder();
 * const shapes = createUnitShapes();
 * hangDriedBody(dead, shapes, { x: 0, y: 6, z: 0, drop: 2.4, turn: 0.4 });
 * layDriedBody(dead, shapes, { x: 3, y: 0.1, z: 0, turn: 1.2 });
 * ```
 *
 * @level part
 * @need the dried dead in a net, on a gallows or along a desert road, seen from some way off
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { C, TRS, stick } from '../builder/primitives.js';

/** What it is drawn in: skin dried to leather, rags, and the line it hangs on. */
export const DRIED_BODY = Object.freeze({
  skins: Object.freeze([0x9a8a72, 0x8e7e68, 0xa4927a]),
  rags: Object.freeze([0x4a4238, 0x3e382e, 0x5a5044]),
  line: 0x5a4c3b,
  lineThick: 0.03,
});

function body(builder, shapes, { x, y, z, turn = 0, seed = 1, look }, lying) {
  const { skins, rags } = { ...DRIED_BODY, ...look },
    chance = mulberry32(seed),
    of = colors => C(colors[Math.floor(chance() * colors.length)], 0.06, chance),
    skin = of(skins),
    rag = of(rags),
    tip = lying ? Math.PI / 2 : 0.08 * (chance() - 0.5),
    [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  // a part `down` below the neck along the body, `aside` across it
  const part = (shape, color, down, [wide, high, deep], aside = 0) => {
    const out = lying ? down : 0,
      place = TRS(x + aside * cos + out * sin, lying ? y + 0.1 : y - down - high, z - aside * sin + out * cos, wide, high, deep, turn, tip);
    builder.add(shape, color, place);
  };
  builder.add(shapes.sph, skin, TRS(x, y - 0.1, z, 0.19, 0.22, 0.2));
  part(shapes.box, rag, 0.16, [0.3, 0.56, 0.15]);
  for (const side of [-1, 1]) {
    part(shapes.cyl6, skin, 0.2, [0.06, 0.58, 0.06], side * 0.2);
    part(shapes.cyl6, skin, 0.72, [0.08, 0.8, 0.08], side * 0.08);
  }
}

/**
 * One that lies on what it fell across, its neck at the place, along its turn.
 * @param {{ add: Function }} builder
 * @param {{ sph: object, box: object, cyl6: object }} shapes Unit shapes (`createUnitShapes`).
 * @param {{ x: number, y: number, z: number, turn?: number, seed?: number, look?: Partial<typeof DRIED_BODY> }} told Metres, radians.
 */
export const layDriedBody = (builder, shapes, told) => body(builder, shapes, told, true);

/**
 * One that hangs by the neck, `drop` metres of line under the place.
 * @param {{ add: Function }} builder
 * @param {{ sph: object, box: object, cyl6: object }} shapes
 * @param {{ x: number, y: number, z: number, drop: number, turn?: number, seed?: number, look?: Partial<typeof DRIED_BODY> }} told
 */
export function hangDriedBody(builder, shapes, { drop, ...told }) {
  const { line, lineThick } = { ...DRIED_BODY, ...told.look },
    { x, y, z } = told;
  stick(builder, [x, y, z], [x, y - drop, z], lineThick, C(line));
  body(builder, shapes, { ...told, y: y - drop }, false);
}
