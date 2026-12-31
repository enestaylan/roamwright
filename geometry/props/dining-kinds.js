/**
 * The recipes of what makes one restaurant unlike the next: a booth round its table, bottles and glasses over a bar, a round kitchen under a lit hood.
 *
 * @level whole
 * @module
 */
import { barRack, canopyKitchen, roundBooth } from './dining-parts.js';

// The breadth of a part of a ring and how far it goes back and forth from the middle of it.
const ringRoom = (outer, arc) => {
  const half = arc / 2;
  return {
    wide: 2 * outer * (half < Math.PI / 2 ? Math.sin(half) : 1),
    far: outer,
    near: half < Math.PI / 2 ? 0 : -Math.cos(half) * outer,
  };
};

/**
 * Recipes for a dining room of today, keyed by the names `buildThing` accepts.
 * @type {Object<string, { title: string, usual?: object, hangs?: boolean, takesRoom?: Function, recipe: object }>}
 */
export const DINING = {
  roundBooth: {
    takesRoom: ({ radius = 1.05, arc = 3.9, deep = 0.5, thick = 0.13, high = 0.45, back = 0.62 }) => {
      const { wide, far, near } = ringRoom(radius + deep / 2 + thick + 0.05, arc);
      return { wide, deep: far + near, high: high + back, back: far };
    },
    title: 'Round booth',
    barsBy: 'bench.bars',
    recipe: { bench: { part: roundBooth } },
  },
  barRack: {
    takesRoom: ({ wide = 3, deep = 0.36, drop = 1.5 }) => ({ wide, deep: deep + 0.03, high: drop }),
    title: 'Bottles and glasses over a bar',
    hangs: true,
    bars: false,
    recipe: { rack: { part: barRack } },
  },
  canopyKitchen: {
    takesRoom: ({ radius = 2.2, arc = 4, out = 0.55, head = 4.1 }) => {
      const { wide, far, near } = ringRoom(radius + out, arc);
      return { wide, deep: far + near, high: head, back: near };
    },
    title: 'Round kitchen under a lit hood',
    barsBy: 'counter.bars',
    shades: false,
    recipe: { counter: { part: canopyKitchen } },
  },
};
