/**
 * The rock a port stands in, built into the town's kit: the harbour that is a cleft cut through its cliff in place of a quay (geometry/towns/cleft-harbour.js),
 * with the net slung over it, and the sea cliff along its front. The faces go into builders of their own (`kit.strata`, `kit.cliff`), to be drawn as the
 * land's rock and not the town's stone; the hawsers and what hangs on them into `kit.rig`, drawn near and far alike.
 *
 * ```js
 * import { raiseCleftHarbour, raiseTownCliff } from 'roamwright/geometry/towns/town-cliffs.js';
 *
 * raiseCleftHarbour(city, groundAt); // `city`, the town's kit; the ground's height there before the cleft was cut
 * raiseTownCliff(city);
 * ```
 *
 * The town's `kit` holds its plan `p` (`cleft`, `cliff`, `waterline`), its frame `f` (`world(u, v)`, `yaw`, `water`), its builders `stone` and `rock`, both in
 * the town's frame, `G(u, v)`, the ground its works stand on, and `sp.decks`, the land's list of raised floors.
 *
 * @level place
 * @need a port in a cleft of a cliff, or the sea cliff a whole town stands on
 * @module
 */
import { Vector3 } from 'three';
import { GeometryBuilder as GB } from '../builder/builder.js';
import { C, TRS } from '../builder/primitives.js';
import { buildShoreCliff } from '../land/shore-cliff.js';
import { buildCleftHarbour, CLEFT_HARBOUR_DEFAULTS, cleftNet } from './cleft-harbour.js';
import { createCleft } from './cleft-plan.js';
import { netSheets } from './cleft-rigging.js';

/**
 * Finds, or makes, a town's builder of rock drawn apart from its own.
 *
 * @param {object} kit The town's.
 * @param {string} name `'cliff'`, or `'strata'` for bedded rock.
 * @returns {import('../builder/builder.js').GB}
 */
export function rockOf(kit, name) {
  if (!kit[name]) {
    kit[name] = new GB();
    kit[name].M = kit.rock.M; // in the town's frame, as the kit's own builders are
  }
  return kit[name];
}

// The nets' sheets between the hawsers, one geometry's arrays in the builders' frame: positions, distances in metres (uv) and
// triangles.
function netSheet(kit, cleft, at) {
  const sheets = netSheets(cleftNet(cleft, at));
  if (!sheets.length) return null;
  const count = sheets.reduce((n, s) => n + s.position.length / 3, 0),
    position = new Float32Array(count * 3),
    uv = new Float32Array(count * 2),
    index = new Uint32Array(sheets.reduce((n, s) => n + s.index.length, 0)),
    p = new Vector3();
  let base = 0,
    tri = 0;
  for (const s of sheets) {
    for (let k = 0; k < s.position.length; k += 3) {
      p.fromArray(s.position, k);
      if (kit.rock.M) p.applyMatrix4(kit.rock.M);
      p.toArray(position, base * 3 + k);
    }
    uv.set(s.uv, base * 2);
    for (let k = 0; k < s.index.length; k++) index[tri + k] = s.index[k] + base;
    base += s.position.length / 3;
    tri += s.index.length;
  }
  return { position, uv, index };
}

/**
 * Builds the harbour in the cleft of a town whose plan has one, with its nets, and tells the land its floors. What is built along the cut after it stands
 * on the level its works give the ground there (`kit.G`).
 *
 * @param {object} kit The town's; it is given `rig` and `net`, `{ position, uv, index }` or null.
 * @param {(u: number, v: number) => number} groundBefore The ground's height there before the cleft was cut.
 */
export function raiseCleftHarbour(kit, groundBefore) {
  const { cleft } = kit.p,
    cut = createCleft(cleft),
    drawn = kit.G,
    level = groundBefore;
  kit.rig = new GB();
  kit.rig.M = kit.rock.M; // in the town's frame, as the kit's own builders are
  const at = { level, water: kit.f.water, look: cleft.look },
    { decks } = buildCleftHarbour({ face: rockOf(kit, 'strata'), stone: kit.stone, wood: kit.rig }, cut, {
      ...at,
      ground: drawn,
      color: C,
      transform: TRS,
    });
  kit.net = netSheet(kit, cut, at);
  for (const d of decks) {
    const [x, z] = kit.f.world(d.u, d.v),
      yaw = kit.f.yaw + d.turn;
    kit.sp.decks.push({ surface: 'stone', x, z, hx: d.along, hz: d.across, c: Math.cos(yaw), s: Math.sin(yaw), y: d.y });
  }
  // what is built along the cut after it stands on the level its works give the ground there
  kit.G = (u, v) => {
    const { outside } = cut.measure(u, v);
    return outside > 0 && outside < CLEFT_HARBOUR_DEFAULTS.clear ? Math.max(level(u, v), drawn(u, v)) : drawn(u, v);
  };
}

/**
 * The cliff along the front of a port (its plan's `cliff`): rock from under the water to the town's edge along its waterline, and `on` along the points
 * `[u, v]` past the waterline's end. Its foot is set `off` metres out to sea so the face stands before the slope the land's cells make there, and its lip
 * reaches back over it. It is left out at the cleft's mouth, whose own faces stand there, and along the plan's `gaps` (`[u0, u1]` out past v -30), where a
 * building stands in the face instead, and it stands only within its `reach` along u. A cliff of `stone: 'limestone'` or `'strata'` is built apart.
 *
 * @param {object} kit The town's.
 */
export function raiseTownCliff(kit) {
  const { cliff, waterline } = kit.p,
    cleft = kit.p.cleft && createCleft(kit.p.cleft),
    off = cliff.off ?? 7,
    reach = cliff.reach ?? [-Infinity, Infinity],
    pts = [...waterline, ...(cliff.on ?? [])].reverse(), // walked south along the front, the sea on the left
    line = pts.map((p, i) => {
      const [au, av] = pts[Math.max(0, i - 1)],
        [bu, bv] = pts[Math.min(pts.length - 1, i + 1)],
        l = Math.hypot(bu - au, bv - av),
        nu = -(bv - av) / l,
        nv = (bu - au) / l; // the way out to sea
      return [p[0] + nu * off, -(p[1] + nv * off)]; // kit space: x = u, z = -v
    });
  buildShoreCliff({ limestone: () => rockOf(kit, 'cliff'), strata: () => rockOf(kit, 'strata') }[cliff.stone]?.() ?? kit.rock, line, {
    top: (x, z) => kit.G(x, -z),
    water: kit.f.water,
    look: { lip: off + 6, read: off + 7, ...cliff.look },
    skip: (x, z) =>
      x < reach[0] ||
      x > reach[1] ||
      (cleft && cleft.measure(x, -z).outside < 3) ||
      (cliff.gaps ?? []).some(([u0, u1]) => x > u0 && x < u1 && -z < -30),
    color: C,
  });
}
