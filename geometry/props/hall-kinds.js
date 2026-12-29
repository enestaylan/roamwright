/**
 * The recipes of what stands in a guards' hall, an armoury and a tomb: a rack with its swords, a shield, a helmet, a post to strike at, a fireplace,
 * a coffin of stone and the dead in a shroud.
 *
 * @level whole
 * @module
 */
import { plankLeaf } from './door-leaf.js';
import { armsFrame, practicePost } from './arms-parts.js';
import { chimneyBreast } from './chimney-parts.js';
import { coals } from './fire-parts.js';
import { hungTool, looseTool } from './hung-tools.js';
import { shield } from './shield-parts.js';
import { firewood } from './small-parts.js';
import { FIRE } from './street-kinds.js';
import { stoneCoffin } from './tomb-parts.js';
import { vessel } from './vessel-parts.js';

/**
 * The recipes of what stands in a guards' hall, an armoury and a tomb, by name, as `buildThing` takes them.
 * @type {Object<string, { title: string, usual?: object, recipe: object }>}
 */
export const HALL = {
  armsRack: { title: 'Rack of arms', recipe: { frame: { part: armsFrame }, arms: { part: hungTool, on: 'frame.pegs' } } },
  pegRail: {
    title: 'Rail of pegs',
    usual: { wide: 1.6 },
    recipe: { rail: { part: armsFrame, posts: 0, rails: [], hung: [0.5], high: 0.1, rail: 0.1, deep: 0.04, peg: 0.12, gap: 0, count: 6 } },
  },
  looseTool: { title: 'Tool out of hand', usual: { tool: 'huntingSpear' }, recipe: { tool: { part: looseTool } } },
  looseDoor: { title: 'Door off its hinges', bars: false, recipe: { leaf: { part: plankLeaf } } },
  shield: { title: 'Shield', recipe: { shield: { part: shield } } },
  // put down on its rim, or on whatever stands under it
  helmet: {
    title: 'Helmet out of use',
    usual: { wide: 0.3, high: 0.24, color: 0x8b8e91 },
    recipe: {
      bowl: {
        part: vessel,
        closed: true,
        of: 'iron',
        outline: [
          [1, 0],
          [0.97, 0.1],
          [0.79, 0.14],
          [0.8, 0.45],
          [0.66, 0.76],
          [0.36, 0.95],
          [0.02, 1],
        ],
      },
    },
  },
  practicePost: { title: 'Practice post', recipe: { post: { part: practicePost } } },
  fireplace: {
    title: 'Fireplace',
    flame: FIRE,
    recipe: {
      breast: { part: chimneyBreast },
      logs: { part: firewood, on: 'breast.logs', wide: 0.72, deep: 0.3, count: 5, thick: 0.11 },
      coals: { part: coals, on: 'breast.hearth', wide: 0.66, heap: 0.1, count: 14, over: 0.16 },
    },
  },
  stoneCoffin: { title: 'Stone coffin', recipe: { coffin: { part: stoneCoffin } } },
};
