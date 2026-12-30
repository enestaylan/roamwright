/**
 * What an old town's houses are made of where the street is narrow and the ground falls: a ground floor of rubble with courses of brick and barred
 * windows; timber storeys thrust out over the street on brackets, each farther than the one below, boarded or plastered, with a bay, rows of tall
 * windows, lattices and shutters; and a low roof whose broad eaves sag a little. Any of them stands by itself or in a recipe of your own;
 * `OVERHUNG_HOUSES` puts them together as kinds. At `detail: 1` each is plain enough to stand by the hundred across a valley. Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { overhungStorey, ridgedRoof, rubbleStorey } from 'roamwright/geometry/towns/overhung-parts.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const into = houses.site(houses.kitNew(), { seed: 4 });
 * const { eaves } = rubbleStorey(into, { wide: 7, deep: 8, high: 3 });
 * const upper = overhungStorey(into, { at: eaves.at, fits: eaves, out: 0.8, bay: { wide: 2.8, out: 0.6 }, lattice: 0.5 });
 * ridgedRoof(into, { at: upper.eaves.at, fits: upper.eaves, over: 0.8 });
 * ```
 *
 * @level part
 * @need an upper floor of timber that leans out over the street on brackets or struts
 * @need a stone ground floor with barred windows, for a house on falling ground
 * @need a low hipped or gabled roof with a ridge that sags and broad eaves
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { lerp } from '../../math/numbers/scalar.js';
import { Vector3 } from 'three';
import { inFrame } from '../builder/assemble.js';
import { placedPart } from '../builder/placed-part.js';
import { paint } from '../builder/stuff.js';
import { bentTimber, timber as sawn } from '../props/timber.js';
import { workedStone } from '../props/worked-stone.js';
import { leafDoor, windowRows, woodOf } from './front-parts.js';
import { colorOf, uprightJoint } from './house-parts.js';
import { rampart } from './rampart.js';
import { ridgedCover } from './ridged-cover.js';
import { shaded, stoneOf } from './stonework-parts.js';

const TILE = 0x97573f,
  LINTEL = 0x8d8475, // the stone over a window and beside a door, where none is told
  JAMB = 0x9d937f,
  BOARDS = 0x8a7f72,
  PLAIN = 1, // the detail of a house across a valley: its walls, roof and panes, a hundredth of the points
  FAR = 2; // and of one that is only a few blocks

// Windows as bare panes on a joint, some lit.
function panes(into, { at }, { bone, columns, sills, wide, high, lit, chance }) {
  inFrame(into, { at, bone }, () => {
    for (const x of columns)
      for (const up of sills) {
        const { lamplight, dark } = into.tools,
          color = chance() < lit ? lamplight[Math.floor(chance() * lamplight.length)] : dark,
          [left, right, top] = [x - wide / 2, x + wide / 2, up + high];
        for (const [px, py] of [[left, up], [right, up], [right, top], [left, up], [right, top], [left, top]]) into.glass.raw(px, py, 0.03, 0, 0, 1, ...color); // prettier-ignore
      }
  });
}

// The four faces of a box, each a joint at its foot that looks out.
const facesOf = (own, wide, deep, up = 0) => ({
  front: uprightJoint(own, [0, up, deep / 2], { wide }),
  back: uprightJoint(own, [0, up, -deep / 2], { wide }, Math.PI),
  right: uprightJoint(own, [wide / 2, up, 0], { wide: deep }, Math.PI / 2),
  left: uprightJoint(own, [-wide / 2, up, 0], { wide: deep }, -Math.PI / 2),
});
// How many windows a face has room for.
const countFor = (wide, apart) => Math.max(0, Math.floor((wide - 0.7) / apart));

/**
 * The walls of a stone ground floor, or of a whole stone house of several, a little uneven. Joints: `eaves`, its head; `front`, `back`, `left`, `right`; and
 * `solids`.
 */
export const rubbleStorey = placedPart(
  'rubbleStorey',
  {
    wide: [7, 1, 100, 'm'],
    deep: [8, 1, 100, 'm'],
    high: [3, 0.5, 100, 'm'],
    storeys: [1, 1, 20],
    sunk: [3, 0, 60, 'm'], // how far it goes down on falling ground
    courses: [{ from: 1.1, every: 1.5, high: 0.28 }], // of brick (`rampart`); `{ whole: 0 }` for none
    coat: [null], // of plaster over its stone from a foot up: `{ from, color }` (`rampart`); null for bare stone
    apart: [2.3, 0.6, 30, 'm'], // from one window to the next, about
    windowWide: [0.7, 0.2, 6, 'm'],
    windowHigh: [1, 0.3, 8, 'm'],
    sills: [1.5, 0.2, 10, 'm'], // over each floor
    arched: [false],
    bars: [true], // of iron, before the lowest windows
    sides: [0.5, 0, 1], // the share of windows its sides and back have of what they have room for
    bare: [false], // no curtain behind its windows
    lit: [0.35, 0, 1],
    door: [1.15, 0, 10, 'm'], // how wide; 0 for none
    doorHigh: [2.05, 0.5, 10, 'm'],
    doorAside: [0, -50, 50, 'm'],
    leaf: [null], // the colour of its door; null, dark oak
    wall: [null],
    trim: [null],
    wood: [null], // of its windows' frames; null, the kit's
    iron: [0x26231f],
    stuff: ['rubble'],
    solid: [true],
  },
  (into, own) => {
    const { wide, deep, high, storeys, at, bone, seed, wall, trim, stuff, windowWide, windowHigh } = own,
      total = high * storeys,
      faces = facesOf(own, wide, deep),
      eaves = uprightJoint(own, [0, total, 0], { wide, deep }),
      solids = own.solid ? [uprightJoint(own, [0, 0, 0], { wide, deep, high: total })] : [];
    if (own.detail === FAR && into.far) {
      inFrame(into, own, () =>
        into.far.add('box', {
          y: -own.sunk,
          wide,
          high: total + own.sunk,
          deep,
          color: own.coat ? paint(into, own.coat.color) : stoneOf(into, wall),
        }),
      );
      return { ...faces, eaves, solids };
    }
    const chance = mulberry32(seed + 11);
    if (own.detail === PLAIN) {
      const foot = own.coat ? own.coat.from : total;
      inFrame(into, own, () => {
        into[stuff].box(0, -own.sunk, 0, wide, foot + own.sunk, deep, stoneOf(into, wall));
        if (own.coat) into.wall.box(0, foot, 0, wide, total - foot, deep, paint(into, own.coat.color));
      });
      for (const [name, face] of Object.entries(faces)) {
        const count = countFor(face.wide, own.apart),
          columns = Array.from({ length: count }, (_, i) => ((i + 0.5) / count - 0.5) * face.wide),
          sills = Array.from({ length: storeys }, (_, row) => row * high + own.sills);
        if (name === 'front' || chance() < own.sides) panes(into, face, { bone, columns, sills, wide: windowWide, high: windowHigh, lit: own.lit, chance }); // prettier-ignore
      }
      return { ...faces, eaves, solids };
    }
    const thick = 0.5,
      [x, z] = [(wide - thick) / 2, (deep - thick) / 2],
      line = [
        [-x, -z],
        [-x, z],
        [x, z],
        [x, -z],
      ];
    rampart(into, { at, bone, seed, line, closed: true, high: total, level: total, thick, sunk: own.sunk, batter: 0.004, uneven: 0.02, evens: 0, courses: own.courses, coat: own.coat, parapet: 'none', wall, stuff, solid: false }); // prettier-ignore
    for (const [name, face] of Object.entries(faces)) {
      const count = countFor(face.wide, own.apart),
        apart = face.wide / Math.max(1, count),
        columns = Array.from({ length: count }, (_, i) => (i - (count - 1) / 2) * apart),
        isFront = name === 'front',
        but = columns.flatMap((column, i) =>
          Array.from({ length: storeys }, (_, row) => [i, row]).filter(
            ([, row]) =>
              (isFront && row === 0 && own.door && Math.abs(column - own.doorAside) < own.door / 2 + windowWide / 2 + 0.25) ||
              (!isFront && chance() > own.sides),
          ),
        ),
        sills = Array.from({ length: storeys }, (_, row) => row * high + own.sills);
      if (!count) continue;
      windowRows(into, { at: face.at, bone, seed, columns, sills, but, wide: windowWide, high: windowHigh, arched: own.arched, lit: own.lit, bare: own.bare, frame: own.wood, sill: trim, lintel: trim ?? LINTEL }); // prettier-ignore
      if (own.bars)
        inFrame(into, { at: face.at, bone }, () => {
          const iron = paint(into, own.iron);
          columns.forEach((column, i) => {
            if (but.some(([c, row]) => c === i && row === 0)) return;
            for (let k = 0; k < 4; k++) into.trim.box(column + (k / 3 - 0.5) * (windowWide - 0.1), own.sills, 0.12, 0.025, windowHigh, 0.025, iron); // prettier-ignore
            for (const share of [0.25, 0.6])
              into.trim.box(column, own.sills + windowHigh * share, 0.12, windowWide + 0.06, 0.03, 0.03, iron);
          });
        });
    }
    if (own.door)
      leafDoor(into, { at: faces.front.at, bone, seed, aside: own.doorAside, leaves: own.door > 1.6 ? 2 : 1, wide: own.door, high: own.doorHigh, out: 0.04, jamb: 0.2, jambDeep: 0.15, blocks: 6, lintel: 0.24, past: 0.1, step: 0.34, stuff: 'stone', stone: trim ?? JAMB, wood: own.leaf }); // prettier-ignore
    return { ...faces, eaves, solids };
  },
);

/**
 * One storey of timber or more over a lower one, thrust out to the front, and to a side if told. Joints: `eaves`, its head, its middle where that has moved
 * to; `front`, `back`, `left` and `right`.
 */
export const overhungStorey = placedPart(
  'overhungStorey',
  {
    wide: [null, 1, 100, 'm'], // of what it stands on; null, as that is
    deep: [null, 1, 100, 'm'],
    high: [2.7, 1, 20, 'm'], // one storey
    storeys: [1, 1, 10],
    out: [0.7, 0, 5, 'm'], // how far the first stands out to the front
    more: [0.25, 0, 5, 'm'], // and each above it farther still
    flanks: [0, 0, 5, 'm'], // how far it stands out at either side
    bay: [null], // a part of its front that stands out farther: `{ wide, out, aside }`, metres; null for none
    struts: ['curved'], // `curved`, `straight` or `beams`, only the ends of its joists
    strutsApart: [1.5, 0.3, 20, 'm'],
    clad: ['boards'], // `boards` laid across, `upright` or `plaster`
    board: [0.2, 0.05, 2, 'm'], // how broad one is
    apart: [1.25, 0.5, 20, 'm'], // from one window to the next, about
    windowWide: [0.75, 0.2, 6, 'm'],
    windowHigh: [1.45, 0.3, 8, 'm'],
    sills: [0.75, 0, 8, 'm'],
    bare: [false], // windows without a curtain behind their glass, as before curtains were common
    lattice: [0.35, 0, 1], // the share of its windows behind one
    shutters: [null], // their colour; null for none
    sides: [0.45, 0, 1],
    lit: [0.4, 0, 1],
    wall: [BOARDS], // the boards' or the plaster's colour
    wood: [null], // of posts, brackets and lattices
    vary: [0.08, 0, 1],
  },
  (into, own) => {
    const { fits, high, storeys, out, more, flanks, bay, bone, seed, wood: told, vary } = own,
      wide = (own.wide ?? fits?.wide ?? 7) + flanks * 2,
      depth = own.deep ?? fits?.deep ?? 7,
      chance = mulberry32(seed),
      timber = told === null ? dim(woodOf(into, null), 0.95) : paint(into, told),
      wall = colorOf(into, own.wall, null, BOARDS),
      isPlaster = own.clad === 'plaster',
      builder = isPlaster ? into.wall : into.wood,
      reachOf = storey => out + storey * more,
      top = reachOf(storeys - 1);
    if (!['boards', 'upright', 'plaster'].includes(own.clad))
      throw new Error(`A storey is clad in boards, upright or plaster, not "${own.clad}"`);
    if (!['curved', 'straight', 'beams'].includes(own.struts))
      throw new Error(`Its struts are curved, straight or beams, not "${own.struts}"`);
    const deep = depth + top,
      ahead = top / 2,
      eaves = uprightJoint(own, [0, high * storeys, ahead], { wide, deep }),
      outer = facesOf({ ...own, at: uprightJoint(own, [0, 0, ahead]).at }, wide, deep);
    if (own.detail === FAR && into.far) {
      inFrame(into, own, () => into.far.add('box', { z: ahead, y: 0, wide, high: high * storeys, deep, color: wall }));
      return { ...outer, eaves };
    }
    if (own.detail === PLAIN) {
      for (let storey = 0; storey < storeys; storey++) {
        const reach = reachOf(storey),
          foot = uprightJoint(own, [0, storey * high, reach / 2]);
        inFrame(into, { at: foot.at, bone }, () => {
          builder.box(0, 0.02, 0, wide, high - 0.02, depth + reach, wall); // over the underside of the beams, which is seen from the lane
          into.wood.box(0, 0, 0, wide + 0.08, 0.16, depth + reach + 0.08, timber);
        });
        for (const [name, face] of Object.entries(facesOf({ ...own, at: foot.at }, wide, depth + reach))) {
          const count = countFor(face.wide, own.apart),
            columns = Array.from({ length: count }, (_, i) => ((i + 0.5) / count - 0.5) * face.wide);
          if (name === 'front' || chance() < own.sides) panes(into, face, { bone, columns, sills: [own.sills], wide: own.windowWide, high: own.windowHigh, lit: own.lit, chance }); // prettier-ignore
        }
      }
      return { ...outer, eaves };
    }
    for (let storey = 0; storey < storeys; storey++) {
      const reach = reachOf(storey),
        before = storey ? reachOf(storey - 1) : 0,
        middle = reach / 2,
        foot = uprightJoint(own, [0, storey * high, middle]),
        size = [wide, depth + reach];
      body(foot, size);
      if (reach > before) carry(uprightJoint(own, [0, storey * high, depth / 2 + before]), wide, reach - before);
      dress(foot, size, storey);
      if (bay) {
        const deepBay = bay.out + 0.3,
          at = uprightJoint(own, [bay.aside ?? 0, storey * high, depth / 2 + reach - 0.3 + deepBay / 2]);
        body(at, [bay.wide, deepBay]);
        if (!storey) carry(uprightJoint(own, [bay.aside ?? 0, 0, depth / 2 + reach]), bay.wide, bay.out);
        dress(at, [bay.wide, deepBay], storey, true);
      }
    }
    return { ...outer, eaves };

    // a post or a joist between two points, its edges worn
    function hewn(from, to, broad, thick, vary) {
      sawn(into.wood, from, to, { wide: broad, thick, ease: 0.012, step: Infinity, seed: from[0] + to[2] }, shaded(timber, vary, chance));
    }
    // its walls, boarded one board over another or side by side, with posts at the corners and beams at foot and head
    function body({ at }, [broad, long]) {
      inFrame(into, { at, bone }, () => {
        builder.box(0, 0.02, 0, broad - 0.05, high - 0.04, long - 0.05, isPlaster ? wall : dim(wall, 0.8));
        for (const side of [-1, 1])
          for (const end of [-1, 1])
            hewn([(side * broad) / 2, 0, (end * long) / 2], [(side * broad) / 2, high, (end * long) / 2], 0.15, 0.15, 0.08);
        for (const up of [0, high - 0.16])
          workedStone(into.wood, [0, up, 0], [broad + 0.07, 0.16, long + 0.07], { ease: 0.012 }, shaded(timber, 0.08, chance));
        if (isPlaster) return;
        for (const [across, away, turn] of [
          [broad, long / 2, 0],
          [broad, long / 2, Math.PI],
          [long, broad / 2, Math.PI / 2],
          [long, broad / 2, -Math.PI / 2],
        ]) {
          const [sine, cosine] = [Math.sin(turn), Math.cos(turn)],
            lies = own.clad === 'boards',
            room = lies ? high - 0.32 : across - 0.12,
            count = Math.round(room / own.board),
            each = room / count;
          for (let k = 0; k < count; k++) {
            const at0 = (k + 0.5) * each,
              tone = shaded(wall, vary, chance),
              lift = away - 0.02 + chance() * 0.012;
            // a lying board leans out a little at its foot, over the one beneath
            if (lies) into.wood.box(sine * lift, 0.16 + at0 - each / 2, cosine * lift, across - 0.1, each + 0.02, 0.03, tone, turn, 0.07);
            else
              into.wood.box(
                sine * lift + cosine * (at0 - room / 2),
                0.16,
                cosine * lift - sine * (at0 - room / 2),
                each - 0.012,
                high - 0.32,
                0.03,
                tone,
                turn,
              );
          }
        }
      });
    }
    // what carries it: joists' ends, and struts from the wall below up to its outer edge
    function carry({ at }, broad, reach) {
      if (reach < 0.08) return;
      const count = Math.max(2, Math.round(broad / own.strutsApart) + 1),
        joists = Math.max(count, Math.round(broad / 0.55));
      inFrame(into, { at, bone }, () => {
        for (let k = 0; k < joists; k++)
          hewn([(k / (joists - 1) - 0.5) * (broad - 0.16), -0.085, -0.24], [(k / (joists - 1) - 0.5) * (broad - 0.16), -0.085, reach + 0.04], 0.12, 0.17, 0.1); // prettier-ignore
        if (own.struts === 'beams') return;
        const drop = Math.min(1.25, reach * 1.25 + 0.15),
          pieces = own.struts === 'curved' ? 8 : 1,
          // out of the wall and up, hollow towards the street
          [forth, down] = pieces > 1 ? [turn => 1 - Math.cos(turn), turn => 1 - Math.sin(turn)] : [turn => turn / (Math.PI / 2), turn => 1 - turn / (Math.PI / 2)]; // prettier-ignore
        for (let k = 0; k < count; k++) {
          const x = (k / (count - 1) - 0.5) * (broad - 0.2),
            points = Array.from({ length: pieces + 1 }, (_, i) => {
              const turn = (i / pieces) * (Math.PI / 2);
              return [x, -0.17 - drop * down(turn), 0.02 + (reach - 0.06) * forth(turn)];
            });
          bentTimber(
            into.wood,
            points,
            { wide: 0.11, thick: 0.13, across: [1, 0, 0], ease: 0.012, seed: k + 1 },
            shaded(timber, 0.1, chance),
          );
        }
      });
    }
    function dress({ at }, [broad, long], storey, isBay = false) {
      const faces = facesOf({ at, bone }, broad, long),
        lights = isBay ? { front: faces.front } : faces;
      for (const [name, face] of Object.entries(lights)) {
        const count = countFor(face.wide + (isBay ? 0.3 : 0), own.apart),
          apart = (face.wide - 0.3) / Math.max(1, count),
          columns = Array.from({ length: count }, (_, i) => (i - (count - 1) / 2) * apart).filter(
            column =>
              (name === 'front' && !(bay && !isBay && Math.abs(column - (bay.aside ?? 0)) < bay.wide / 2 + own.windowWide / 2 + 0.1)) ||
              (name !== 'front' && chance() < own.sides),
          );
        if (!columns.length) continue;
        windowRows(into, { at: face.at, bone, seed: seed + storey * 7 + name.length, columns, ahead: 0.02, sills: [own.sills], wide: own.windowWide, high: own.windowHigh, lit: own.lit, frame: told, wood: told, shutters: own.shutters, bare: own.bare }); // prettier-ignore
        for (const column of columns) if (chance() < own.lattice) lattice(face, column);
      }
    }
    // a screen of crossed laths before the lower two thirds of a window, in a shallow box of its own
    function lattice({ at }, column) {
      const [broad, tall, away] = [own.windowWide + 0.12, own.windowHigh * 0.68, 0.17],
        bars = Math.round(broad / 0.075),
        rows = Math.round(tall / 0.075),
        tone = shaded(timber, 0.12, chance);
      inFrame(into, { at, bone }, () => {
        const box = (x, up, z, ...size) => into.trim.box(column + x, own.sills + up, z, ...size, tone);
        for (const up of [-0.05, tall]) box(0, up, away / 2, broad + 0.06, 0.05, away + 0.05);
        for (const side of [-1, 1]) box((side * broad) / 2, 0, away / 2, 0.04, tall, away);
        for (let k = 1; k < bars; k++) box((k / bars - 0.5) * broad, 0, away, 0.018, tall, 0.016);
        for (let k = 1; k < rows; k++) box(0, (k / rows) * tall, away + 0.012, broad, 0.018, 0.016);
      });
    }
  },
);

/** A low roof with a ridge along its longer side, hipped or gabled, on walls or by itself. Joints: `ridge`, its middle; `slope`, before it, for a chimney; and `covers`, what of it stops a flyer, for `addHouses`. */
export const ridgedRoof = placedPart(
  'ridgedRoof',
  {
    wide: [null, 1, 200, 'm'], // the walls'; null, of what it stands on
    deep: [null, 1, 200, 'm'],
    pitch: [0.42, 0.05, 1.4, 'rad'],
    over: [0.7, 0, 5, 'm'], // how far its eaves stand out
    hipped: [1, 0, 1], // how far its ends lean in: 1, as steep as its sides; 0, two gables
    sag: [0.1, 0, 2, 'm'], // how deep its ridge and its eaves hang between their ends
    boards: [0.07, 0, 1, 'm'], // the edge of the boards under its tiles
    ridgeTiles: [true],
    roof: [null], // its tiles' colour; null, the house's or that of clay
    wood: [null],
    gable: [null], // the colour of the wall in a gable; null, that of boards
    vary: [0.07, 0, 1],
    patched: [0, 0, 1, 'share'], // of its tiles laid anew, in patches lighter or darker than the rest
    moss: [0, 0, 1], // how far moss has grown over it from the eaves up
    mossColour: [0x5f6640],
    stuff: ['roof'],
  },
  (into, own) => {
    const { fits, pitch, over, hipped, sag, boards, vary } = own,
      wide = own.wide ?? fits?.wide ?? 7,
      deep = own.deep ?? fits?.deep ?? 7,
      isAlong = wide >= deep, // the ridge runs across the front
      [long, broad] = (isAlong ? [wide, deep] : [deep, wide]).map(size => size + over * 2),
      rise = (broad / 2) * Math.tan(pitch),
      lean = Math.min(long / 2 - 0.05, (broad / 2) * hipped), // how far in from the end the ridge begins
      foot = sag * 0.6 + 0.03 - over * Math.tan(pitch), // so that it lies on the walls' heads where its eaves hang lowest
      chance = mulberry32(own.seed),
      color = colorOf(into, own.roof, into.house.rc, TILE),
      timber = woodOf(into, own.wood),
      builder = into[own.stuff],
      place = (along, up, across) => (isAlong ? [along, up, across] : [across, up, along]),
      hang = share => -sag * (1 - (2 * share - 1) ** 2),
      eave = (along, side) => place(along, foot + hang(along / long + 0.5) * 0.5, (side * broad) / 2),
      crest = along => place(along, foot + rise + hang(along / long + 0.5), 0);
    // three corners that look up, or out, of one tone or each of its own
    function corner3(target, a, b, c, tone, look) {
      const [ux, uy, uz, vx, vy, vz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2], c[0] - a[0], c[1] - a[1], c[2] - a[2]],
        normal = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx],
        size = Math.hypot(...normal) || 1,
        turned = normal[0] * look[0] + normal[1] * look[1] + normal[2] * look[2] < 0 ? -1 : 1;
      for (const k of turned < 0 ? [0, 2, 1] : [0, 1, 2]) target.raw(...[a, b, c][k], ...normal.map(n => (n * turned) / size), ...(Array.isArray(tone[0]) ? tone[k] : tone)); // prettier-ignore
    }
    const quad = (target, a, b, c, d, tone, look) => {
      corner3(target, a, b, c, tone, look);
      corner3(target, a, c, d, tone, look);
    };
    // A slope from its foot (`low(share)`, along it) to its head, cut into patches: some laid anew, and moss that thins out upward.
    const isAged = own.patched > 0 || own.moss > 0,
      green = paint(into, own.mossColour);
    function agedSlope(low, head, columns) {
      const rows = Math.max(2, Math.round(broad / 2 / Math.cos(pitch) / 0.75)),
        at = (i, j) => low(i / columns).map((v, k) => lerp(v, head(i / columns)[k], j / rows)),
        grown = Array.from(
          { length: (columns + 1) * (rows + 1) },
          (_, n) => own.moss * Math.max(0, 1.15 - Math.floor(n / (columns + 1)) / rows) * chance() ** 1.5,
        );
      for (let j = 0; j < rows; j++)
        for (let i = 0; i < columns; i++) {
          const isNew = chance() < own.patched,
            base = shaded(isNew ? dim(color, chance() < 0.6 ? 1.35 : 0.7) : color, vary, chance),
            corners = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], // prettier-ignore
            [a, b, c, d] = corners.map(([x, y]) => at(x, y)),
            tones = corners.map(([x, y]) =>
              isNew ? base : base.map((v, k) => lerp(v, green[k], Math.min(0.85, grown[y * (columns + 1) + x]))),
            );
          corner3(builder, a, b, c, [tones[0], tones[1], tones[2]], [0, 1, 0]);
          corner3(builder, a, c, d, [tones[0], tones[2], tones[3]], [0, 1, 0]);
        }
    }
    inFrame(into, own, () => {
      if (own.detail === FAR && into.far) {
        into.far.add('pyr', { y: foot, wide: isAlong ? long : broad, high: rise, deep: isAlong ? broad : long, color });
        return;
      }
      const isPlain = own.detail === PLAIN,
        pieces = isPlain ? 1 : Math.max(4, Math.round(long / 1.2)),
        onCrest = along => Math.max(-long / 2 + lean, Math.min(long / 2 - lean, along)),
        up = [0, 1, 0],
        thick = point => [point[0], point[1] - boards, point[2]];
      for (let k = 0; k < pieces; k++) {
        const [from, to] = [(k / pieces - 0.5) * long, ((k + 1) / pieces - 0.5) * long];
        for (const side of [-1, 1]) {
          const tone = shaded(color, vary, chance),
            [a, b, c, d] = [eave(from, side), eave(to, side), crest(onCrest(to)), crest(onCrest(from))];
          if (isPlain || !isAged) quad(builder, a, b, c, d, tone, up);
          if (!boards || isPlain) continue;
          quad(into.wood, thick(a), thick(b), thick(c), thick(d), dim(timber, 0.7), [0, -1, 0]);
          quad(into.wood, thick(a), thick(b), b, a, timber, place(0, 0, side));
        }
      }
      if (isAged && !isPlain)
        for (const side of [-1, 1])
          agedSlope(
            share => eave((share - 0.5) * long, side),
            share => crest(onCrest((share - 0.5) * long)),
            pieces,
          );
      for (const end of [-1, 1]) {
        const [left, right, tip] = [eave((end * long) / 2, -1), eave((end * long) / 2, 1), crest(end * (long / 2 - lean))],
          out = place(end, 0.01, 0);
        if (hipped > 0.05) {
          if (isPlain || !isAged) corner3(builder, left, right, tip, shaded(color, vary, chance), up);
          else agedSlope(share => left.map((v, k) => lerp(v, right[k], share)), () => tip, Math.max(2, Math.round(broad / 1.2))); // prettier-ignore
          if (boards) corner3(into.wood, thick(left), thick(right), thick(tip), dim(timber, 0.7), [0, -1, 0]);
          if (boards) quad(into.wood, thick(left), thick(right), right, left, timber, out);
        } else {
          const wall = own.gable === null ? { color: timber, target: into.wood } : { color: paint(into, own.gable), target: into.wall },
            inward =
              along =>
              ([x, y, z]) =>
                isAlong ? [x - end * along, y, z] : [x, y, z - end * along];
          corner3(wall.target, ...[left, right, tip].map(inward(over)), wall.color, out);
          for (const edge of [left, right]) quad(into.wood, thick(edge), thick(tip), tip, edge, timber, out);
        }
      }
      if (own.ridgeTiles && !isPlain) caps();
    });
    // half-round tiles laid over the ridge and down the hips, none quite in line
    function caps() {
      const ends = [-1, 1].map(end => crest(end * (long / 2 - lean))),
        lines = [[ends[0], ends[1]]];
      if (hipped > 0.05) for (const [i, end] of [-1, 1].entries()) for (const side of [-1, 1]) lines.push([eave((end * long) / 2, side), ends[i]]); // prettier-ignore
      for (const [a, b] of lines) {
        const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
          flat = Math.hypot(dx, dz),
          size = Math.hypot(flat, dy),
          count = Math.max(1, Math.round(size / 0.38));
        for (let k = 0; k < count; k++) {
          const share = (k + 0.5) / count,
            level = a === ends[0] && b === ends[1] ? hang((share - 0.5) * ((long - 2 * lean) / long) + 0.5) - hang(lean / long) : 0;
          builder.box(lerp(a[0], b[0], share), lerp(a[1], b[1], share) + level - 0.03, lerp(a[2], b[2], share), 0.2 + chance() * 0.03, 0.1, size / count + 0.04, shaded(dim(color, 0.95), 0.12, chance), Math.atan2(dx, dz), -Math.atan2(dy, flat)); // prettier-ignore
        }
      }
    }
    const [x, , z] = place(0, 0, -broad * 0.2),
      isWhole = own.detail < PLAIN,
      inWorld = point => (own.at ? new Vector3(...point).applyMatrix4(own.at).toArray() : point);
    return {
      covers: ridgedCover({
        ...{ long, lean, sags: sag > 0.04 && isWhole, caps: own.ridgeTiles && isWhole },
        eave: (along, side) => inWorld(isWhole ? eave(along, side) : place(along, foot, (side * broad) / 2)), // drawn plainly it hangs nowhere
        crest: along => inWorld(crest(along)),
      }),
      ridge: uprightJoint(own, [0, foot + rise - sag, 0], {}, isAlong ? 0 : Math.PI / 2),
      slope: uprightJoint(own, [x + (isAlong ? long * 0.2 : 0), foot + rise * 0.55, z + (isAlong ? 0 : long * 0.2)], { deep: rise + 0.8 }),
    };
  },
);
