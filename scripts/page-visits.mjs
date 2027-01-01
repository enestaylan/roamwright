// Worlds share separate limits on opening a page and walking through one that already stands.
/** So many places: asked for one, it gives what leaves it again, once one is free. */
function places(many) {
  const waiting = [];
  let free = many;
  return async () => {
    if (free) free--;
    else await new Promise(resolve => waiting.push(resolve));
    let isIn = true;
    return () => {
      if (!isIn) return;
      isIn = false;
      if (waiting.length) waiting.shift()();
      else free++;
    };
  };
}

/** Each return visit starts a fresh page. A walk gives up its opening slot as soon as it can start.
 *
 * @param {string[]} worlds The worlds to visit.
 * @param {number} openings Maximum pages starting together across all worlds.
 * @param {number} walks Maximum simultaneous walks once a page stands.
 * @param {Function} open Opens a world and asks the supplied callback to run its walk.
 * @param {Function} returns Gives the additional visits to run after a world's walk.
 * @returns {Promise<void>} Resolves after all visits finish.
 */
export async function visitPages(worlds, openings, walks, open, returns) {
  const raising = places(openings),
    walking = places(walks);
  await Promise.all(
    worlds.map(async world => {
      const leave = await raising();
      try {
        await open(world, async walk => {
          const done = await walking();
          leave();
          return walk().finally(done);
        });
      } finally {
        leave();
      }
      await Promise.all(
        returns(world).map(async visit => {
          const done = await raising();
          try {
            await visit();
          } finally {
            done();
          }
        }),
      );
    }),
  );
}
