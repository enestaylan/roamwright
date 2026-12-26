/**
 * Tools and weapons out of their owners' hands: hung up by their guards on the pegs of a rack or a rail (`armsFrame`, arms-parts.js), lying on
 * a table or the ground, or leaning on a wall.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { looseTool } from 'roamwright/geometry/props/hung-tools.js';
 *
 * const into = new GeometryBuilder();
 * looseTool(into, { tool: 'axe' }); // lying flat
 * looseTool(into, { tool: 'spear', leans: 1.3 }); // its butt on the ground, its head on what is before it
 * looseTool(into, { tool: 'sword', leans: 1.2, down: 'head' }); // on its point
 * ```
 *
 * @level whole
 * @need a sword on a table, a spear leaning on a wall, tools on their pegs
 * @module
 */
import { Matrix4, Vector3 } from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { GB } from '../builder/builder.js';
import { standAt, within } from './craft.js';
import { buildTool, lyingFlat, toolOf } from './build-tool.js';

// its point down, its guard along the rail
const HUNG = new Matrix4().makeRotationX(Math.PI / 2).multiply(new Matrix4().makeRotationZ(Math.PI / 2));

// Those of the words a tool's parts take, so that a spear is not told what a guard is made of.
const wordsFor = (name, words) => {
  const takes = Object.values(toolOf(name).recipe).flatMap(part => (part ? Object.keys(part.part.takes) : []));
  return Object.fromEntries(Object.entries(words).filter(([word, told]) => told !== null && takes.includes(word)));
};

/**
 * A tool or a weapon hung by its guard on a pair of pegs, its point down (`on: 'frame.pegs'`, one for each). `tools` is a row of names for each
 * rail, taken in turn; an empty name leaves its pegs bare.
 */
export const hungTool = definePart(
  'hungTool',
  {
    tools: [[['sword']]],
    size: [1, 0.2, 4],
    uneven: [0.08, 0, 0.5], // how much longer or shorter one is than the next
    steels: [[0xabb2af, 0x978467, 0x858a89, 0xb2a088, 0xc1bdb1]], // taken in turn
    fittings: [0x876d43], // the colour of its guard and pommel
    grip: [0x55372a],
    but: [null], // what differs of one, by its place on the rail from the left: `{ 3: { size: 1.3, steel: 0x78bdbe } }`
    over: [0.06, -0.2, 0.2, 'm'], // how far its grip begins over the pegs
  },
  (into, own) => {
    const { tools, size, uneven, steels, fittings, grip, over, but, seed, detail, fits } = own,
      { rail = 0, nth = 0 } = fits ?? {},
      row = tools[rail % tools.length],
      name = row[nth % row.length];
    if (!name) return {};
    const its = but?.[nth] ?? {},
      long = its.size ?? size * (1 + (mulberry32(seed)() - 0.5) * 2 * uneven),
      words = wordsFor(name, { steel: its.steel ?? steels[(nth * 7 + rail * 3) % steels.length], iron: fittings, leather: grip }),
      at = (own.at ? own.at.clone() : new Matrix4())
        .multiply(new Matrix4().makeTranslation(0, over, 0))
        .multiply(HUNG)
        .scale(new Vector3(1, 1, long));
    // a tool's parts are told their whole frame, that of the builder too: they do not stand within it by themselves
    within(into, 'iron', { at, bone: own.bone }, builder => buildTool(builder, name, { ...words, at: builder.M, detail }));
    return {};
  },
);

/**
 * A tool or a weapon nobody holds: flat on what it lies on, its head to the front, or leaning forward on what is before it, its lowest point on
 * the joint. Its colours are its own unless told.
 */
export const looseTool = definePart(
  'looseTool',
  {
    tool: ['sword'],
    size: [1, 0.1, 6],
    leans: [0, 0, 1.57, 'rad'], // how steeply it stands against what is before it; 0, it lies
    down: ['butt'], // which end is on the ground where it leans: 'butt' or 'head'
    steel: [null],
    iron: [null],
    leather: [null],
    wood: [null],
  },
  (into, own) => {
    const { tool, size, leans, down, steel, iron, leather, wood, detail } = own;
    if (!['butt', 'head'].includes(down)) throw new Error(`A tool leans with its butt or its head down, not "${down}"`);
    const words = wordsFor(tool, { steel, iron, leather, wood }),
      // laid flat its head is to +z; raised, that end is up, or the other
      laid = new Matrix4().makeRotationX(down === 'head' && leans ? leans : -leans);
    if (down === 'head' && leans) laid.multiply(new Matrix4().makeRotationY(Math.PI));
    laid.multiply(lyingFlat()).scale(new Vector3(size, size, size));
    // where its lowest point is: what a tool measures is known once it is made
    const trial = new GB();
    buildTool(trial, tool, { ...words, at: laid, detail });
    const { position } = trial.parts(false),
      spans = [1, 2].map(axis => position.filter((_, i) => i % 3 === axis).reduce(([low, high], v) => [Math.min(low, v), Math.max(high, v)], [Infinity, -Infinity])); // prettier-ignore
    const set = new Matrix4().makeTranslation(0, -spans[0][0], leans ? -spans[1][0] : 0).multiply(laid);
    within(into, 'iron', { at: own.at ? own.at.clone().multiply(set) : set, bone: own.bone }, builder =>
      buildTool(builder, tool, { ...words, at: builder.M, detail }),
    );
    return { top: standAt(own, [0, spans[0][1] - spans[0][0], 0]) };
  },
);
