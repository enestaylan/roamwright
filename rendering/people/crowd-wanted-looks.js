/**
 * The looks a crowd is waiting for: which people's bodies are wanted, how near whoever wears them is, and which of them the workers have
 * been asked for. Whoever may be seen wants theirs, but only so many are out with the workers at once, the nearest first: what else is
 * asked of the workers meanwhile, as the head of somebody near (crowd-heads.js), would otherwise wait until all have been made.
 *
 * @level place
 * @module
 */
import { pending } from '../../runtime/workers/figure-orders.js';

const HERE = Object.freeze({ bodies: null, failed: true, done: null }); // no worker makes it: whoever draws it does

/**
 * @param {object} options
 * @param {((variant: object) => object | null) | null} options.order Asks the workers for a look, as `createBodyOrders` does
 *   (runtime/workers/figure-orders.js): the order, or null where there are none. Left out, every look is made where it is drawn.
 * @param {(i: number) => boolean} options.isMade Whether look number i stands already.
 * @param {() => number} [options.getAtOnce] How many may be out at once.
 */
export function createWantedLooks({ order, isMade, getAtOnce = () => Infinity }) {
  const orders = [],
    wanted = new Map(); // and how far off the nearest who wears it was, squared

  function send(variant) {
    if (!order || isMade(variant.i) || orders[variant.i]) return;
    const sent = (orders[variant.i] = order(variant) ?? HERE);
    // the next goes as it comes, and not with the next frame: a page that opens draws none for seconds
    sent.done?.then(sendMore);
  }

  /** Sends as many more as may be out, the nearest first. */
  function sendMore() {
    let room = getAtOnce();
    for (const { i } of wanted.keys()) if (pending(orders[i])) room--;
    for (; room > 0; room--) {
      let next = null;
      for (const [variant, away] of wanted)
        if (!orders[variant.i] && !isMade(variant.i) && (!next || away < wanted.get(next))) next = variant;
      if (!next) return;
      send(next);
    }
  }

  return {
    send,
    /**
     * @param {object} variant The look.
     * @param {number} [away] How far off somebody who wears it is, squared; left out, nobody is near.
     */
    want(variant, away = Infinity) {
      if (!(away >= wanted.get(variant))) wanted.set(variant, away);
      if (getAtOnce() === Infinity) send(variant); // (none waits for another: each goes as soon as it is wanted)
    },
    /** The next that can be raised: its bodies have come, or no worker makes them; null while all are waited for. */
    due() {
      if (!wanted.size) return null;
      if (order) sendMore();
      for (const variant of wanted.keys())
        if (!order || isMade(variant.i) || (orders[variant.i] && !pending(orders[variant.i]))) return variant;
      return null;
    },
    /** Sends all that are wanted, and is kept once every one has come. */
    async allMade() {
      const all = [...wanted.keys()];
      for (const variant of all) send(variant);
      await Promise.all(all.map(({ i }) => orders[i]?.done));
      return all.filter(variant => wanted.has(variant));
    },
    /** Whether any is wanted that is not drawn yet. */
    waits: () => wanted.size > 0,
    orderOf: i => orders[i],
    /** Forgets a look's order, whose bodies are drawn now. */
    settle: i => (orders[i] = null),
    drop: variant => wanted.delete(variant),
    clear: () => wanted.clear(),
  };
}
