/**
 * The recipes of what stands in a guards' hall, an armoury and a tomb: a rack with its swords, a shield, a post to strike at, a fireplace,
 * a coffin of stone and the dead in a shroud.
 *
 * @level whole
 * @module
 */
import { armsFrame, practicePost } from './arms-parts.js';
import { chimneyBreast } from './chimney-parts.js';
import { coals } from './fire-parts.js';
import { hungTool, looseTool } from './hung-tools.js';
import { shield } from './shield-parts.js';
import { firewood } from './small-parts.js';
import { FIRE } from './street-kinds.js';
import { stoneCoffin } from './tomb-parts.js';

/** @type {Object<string, { title: string, usual?: object, recipe: object }>} By name, as `buildThing` takes them. */
export const HALL = {
  armsRack: { title: 'Rack of arms', recipe: { frame: { part: armsFrame }, arms: { part: hungTool, on: 'frame.pegs' } } },
  pegRail: {
    title: 'Rail of pegs',
    usual: { wide: 1.6 },
    recipe: { rail: { part: armsFrame, posts: 0, rails: [], hung: [0.5], high: 0.1, rail: 0.1, deep: 0.04, peg: 0.12, gap: 0, count: 6 } },
  },
  looseTool: { title: 'Tool out of hand', usual: { tool: 'huntingSpear' }, recipe: { tool: { part: looseTool } } },
  shield: { title: 'Shield', recipe: { shield: { part: shield } } },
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
