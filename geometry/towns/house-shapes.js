/**
 * A house of a recipe in all the ways it is asked for: built near, told as a few blocks for the distance, measured where it stands on the
 * ground, and with its moving parts by themselves. `createHouseKit` hands these on. Worker-safe.
 *
 * @level whole
 * @module
 */
import { Matrix4, Vector3 } from 'three';
import { TRS } from '../builder/primitives.js';
import { buildHouse, overUsual, placeWords } from './house-kinds.js';
import { farBlocks, houseSite } from './house-site.js';
import { KIT_KEYS } from '../builder/house-kit-palette.js';

const GROUNDED = 1; // metres over the floor under which a block's foot stands on the ground
const corner = new Vector3();

// What a part that tells no blocks is far away: one box round what it builds near, in the mean of its colors.
function fitted(built, frame, far) {
  const back = new Matrix4().copy(frame).invert(),
    low = new Vector3(Infinity, Infinity, Infinity),
    high = new Vector3(-Infinity, -Infinity, -Infinity),
    color = [0, 0, 0];
  let count = 0;
  for (const kind of KIT_KEYS) {
    const { p: positions, c: colors } = built[kind];
    for (let i = 0; i < positions.length; i += 3) {
      corner.fromArray(positions, i).applyMatrix4(back);
      low.min(corner);
      high.max(corner);
      for (let c = 0; c < 3; c++) color[c] += colors[i + c];
      count++;
    }
  }
  if (!count) return;
  far.add('box', {
    x: (low.x + high.x) / 2,
    y: low.y,
    z: (low.z + high.z) / 2,
    wide: high.x - low.x,
    high: high.y - low.y,
    deep: high.z - low.z,
    color: color.map(sum => sum / count),
  });
}

/**
 * @param {object} o
 * @param {object} o.frame The kit's frame (`createKitFrame`).
 * @param {object} o.shapes The unit shapes.
 * @param {object} o.tools What the kit builds by itself.
 * @param {{ body: Function, court: Function, drum: Function }} o.dresses How windows are written for a far wall.
 * @param {(spec: object) => object} o.houseFor The house of a spec: its style, colors and chance.
 * @param {boolean} o.movingApart Moving parts are left out of what is built and told, since something else draws them.
 */
export function createHouseShapes({ frame, shapes, tools, dresses, houseFor, movingApart }) {
  const { kitFrame, kitNew } = frame;
  // What a spec says to the parts of its house: in the words of the kind's own, or as all houses are told. It may draw from the house's
  // chance, so it is asked once for each time a house is built.
  const wordsOf = ({ words = placeWords, usual }, spec, house) => overUsual(usual, words(spec, house, tools));
  let nowhere = null; // a kit that keeps nothing: a part is built into it for its joints alone
  const site = (kit, house, more) => houseSite({ kit, house, kitFrame, shapes, tools, ...more });

  // With the kit's frame at a house's place, whatever a builder had moved it to; and put back.
  function standingAt({ x = 0, y = 0, z = 0, rot = 0 }, build) {
    const before = kitFrame.clone();
    kitFrame.copy(TRS(x, y, z, 1, 1, 1, rot));
    try {
      return build();
    } finally {
      kitFrame.copy(before);
    }
  }
  // A part built for its joints alone. A lit window of it throws no light.
  function joints(part, house, told, from, running) {
    nowhere ??= kitNew(false, 0);
    const lit = tools.litWindowCount(),
      into = site(nowhere, house, { running });
    kitFrame.copy(from);
    const made = part(into, told);
    tools.takeLitWindows(lit);
    return made;
  }

  function near(kit, house, spec, row) {
    const { recipe, moves = {}, oneStream: running } = row,
      from = kitFrame.clone(),
      each = (name, part, into, told) => (name in moves ? joints(part, house, told, from, running) : part(into, told)),
      words = wordsOf(row, spec, house);
    return buildHouse(site(kit, house, { running }), recipe, spec, { detail: kit.lean ? 1 : 0, words, each: movingApart ? each : null });
  }

  function far(town, spec, place, row) {
    const { recipe, moves = {}, oneStream: running } = row;
    return standingAt(place, () => {
      const house = houseFor(spec),
        words = wordsOf(row, spec, house),
        blocks = farBlocks({ town, kitFrame, dresses }),
        from = kitFrame.clone();
      const each = (name, part, _, told) => {
        if (movingApart && name in moves) return joints(part, house, told, from, running);
        const { count } = blocks,
          lit = tools.litWindowCount(),
          kit = kitNew();
        kitFrame.copy(from);
        const into = site(kit, house, { far: blocks, running }),
          made = part(into, told);
        tools.takeLitWindows(lit);
        if (blocks.count === count) {
          if (told.at) kitFrame.multiply(told.at);
          fitted(kit, kitFrame, blocks);
          kitFrame.copy(from);
        }
        return made;
      };
      buildHouse(site(kitNew(false, 0), house, { running }), recipe, spec, { detail: 2, words, each });
      return blocks.ids;
    });
  }

  // How wide and how deep a house of a recipe stands on the ground, how high it is, and whether it is round.
  function footprint(spec, row) {
    const found = { wide: 0, deep: 0, high: 0, round: true },
      measure = (type, x, y, z, sx, sy, sz) => {
        found.high = Math.max(found.high, y + sy);
        if (y > GROUNDED) return;
        found.wide = Math.max(found.wide, (Math.abs(x) + sx / 2) * 2);
        found.deep = Math.max(found.deep, (Math.abs(z) + sz / 2) * 2);
        found.round &&= type.startsWith('cyl');
      };
    far({ add: measure }, spec, {}, row);
    return found;
  }

  // The parts that move, each with its frame in the world and what builds its shape at the origin.
  function movingParts(spec, row) {
    const { recipe, moves = {}, oneStream: running } = row;
    return standingAt(spec, () => {
      const house = houseFor(spec),
        words = wordsOf(row, spec, house),
        from = kitFrame.clone(),
        found = [];
      const each = (name, part, _, told) => {
        if (name in moves) {
          const { at, fits, seed, ...words } = told,
            shape = { ...words, seed: 0, fits: fits && { wide: fits.wide, deep: fits.deep } };
          found.push({
            key: `${spec.form}.${name} ${spec.style ?? ''} ${JSON.stringify(shape)}`, // houses with the same key can share one shape
            at: at ? from.clone().multiply(at) : from.clone(),
            seed,
            high: words.high ?? fits?.deep,
            moves: moves[name],
            build: kit => standingAt({}, () => part(site(kit, house), { ...shape, fits, at: null, seed })),
          });
        }
        return joints(part, house, told, from, running);
      };
      buildHouse(site(kitNew(false, 0), house, { running }), recipe, spec, { words, each });
      return found;
    });
  }

  return { site, near, far, footprint, movingParts };
}
