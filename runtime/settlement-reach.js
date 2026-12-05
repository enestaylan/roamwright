// Which kinds of a house kit a settlement's block is built in, kept in, or let go of, by how far it is from the viewer: the
// choices of a quarter's stream (`createQuarterStream`), apart from what draws them. Worker-safe: no Three.js and no page.

/** Metres beyond its reach a block's kinds are kept, so that they are not let go and asked for again at the edge. */
export const KEEP = 36;
/** The share of how far the shell's reach goes beyond the small parts' that a block's shell is kept beyond its reach as well,
 * so a flyer coming down does not let go at once. */
export const KEEP_SHARE = 0.3;

/**
 * The kinds of a kit as bits, and the choices made of a block by them.
 * @param {string[]} kinds - The kit's kinds in order (`KIT_KEYS`): bit `i` is kind `kinds[i]`. Its `trim` and `cloth` are its
 * small parts (window frames, shutters, door leaves, finials, awnings, lines), the rest its shell.
 * @returns {object} `SMALL`, `ALL` and `SHELL`, the bits of the small parts, of every kind and of the shell; `KEEP`;
 * `within(quarter, block)`, the kinds within reach of a block: its shell by its distance from the viewer (`block.d`), its small
 * parts by its distance from where a moving viewer will be (`block.rank`), so that a flyer's card holds the small parts of the
 * blocks it is coming to rather than those it is leaving (a quarter's `shellD` and `smallD` are those reaches, in metres);
 * `wanted(quarter, block)`, the kinds to build a block in: those within reach that it lacks (`block.held`) and, in a lean
 * quarter, its whole shell again where the one it holds is the wrong one (lean within the near reach, full once beyond keeping
 * it); `beyond(quarter, block)`, the kinds a block has gone beyond keeping (`quarter.nearD`: the near reach).
 */
export function blockReach(kinds) {
  const SMALL = kinds.reduce((bits, k, i) => (k === 'trim' || k === 'cloth' ? bits | (1 << i) : bits), 0),
    ALL = (1 << kinds.length) - 1,
    SHELL = ALL & ~SMALL;
  function within(q, c) {
    return c.d < q.shellD ? (c.rank < q.smallD ? ALL : SHELL) : 0;
  }
  function wanted(q, c) {
    const reach = within(q, c);
    if (q.lean && c.held & SHELL) {
      if (reach === ALL && c.lean) return ALL;
      if (reach === SHELL && !c.lean && c.rank > q.smallD + KEEP) return SHELL;
    }
    return reach & ~c.held;
  }
  function beyond(q, c) {
    if (c.d > q.shellD + KEEP + KEEP_SHARE * (q.shellD - q.nearD)) return ALL;
    return c.rank > q.smallD + KEEP ? SMALL : 0;
  }
  return { SMALL, ALL, SHELL, KEEP, within, wanted, beyond };
}
