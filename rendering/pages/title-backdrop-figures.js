/**
 * Far things to set in a title backdrop's picture (`createTitleBackdrop`): a column of dust climbing from a desert, a shore of
 * dunes with glittering water beside it, a ship under sail, a mountain adrift in the air, and a winged beast that beats and glides.
 * The first four are painted once, each on a canvas of its own; the beast is drawn anew each frame.
 *
 * ```js
 * const pen = canvas.getContext('2d');
 * drawWingedBeast(pen, { x: 300, y: 120, span: 80, flap: 0.4, bend: 0.2 });
 * ```
 *
 * @level page
 * @need a far ship, a dragon or a floating mountain on the title's sky
 * @module
 */

import { createCanvasSprite } from './title-backdrop-sprites.js';

const rgba = ([red, green, blue], alpha) => `rgba(${red},${green},${blue},${alpha})`,
  shadeDown = (gradient, stops) => {
    for (const [at, colour] of stops) gradient.addColorStop(at, colour);
    return gradient;
  };

/**
 * A column of dust or smoke, widening as it climbs, its edges billowing and its top lost in the haze.
 * @param {number} width The picture's size in pixels, as `height`.
 * @param {number} height
 * @param {() => number} random Its random stream.
 * @param {object} [options]
 * @param {Array<[number, string]>} [options.body] The colours of its body from its foot, 0, to its top, 1.
 * @param {number[]} [options.puff=[206, 168, 118]] The billows' colour, red, green and blue to 255.
 * @param {number} [options.puffs=90] How many billows.
 * @param {number[]} [options.light=[255, 232, 196]] The light on its left side.
 * @param {Function} [options.createSprite=createCanvasSprite] Makes the canvas: `(width, height, paint)`, as for all here.
 * @returns {HTMLCanvasElement}
 */
export function paintDustColumn(width, height, random, options = {}) {
  const {
    body = [
      [0, 'rgba(184,140,92,0.62)'],
      [0.55, 'rgba(198,160,112,0.34)'],
      [1, 'rgba(214,190,150,0)'],
    ],
    puff = [206, 168, 118],
    puffs = 90,
    light = [255, 232, 196],
    createSprite = createCanvasSprite,
  } = options;
  return createSprite(width, height, (pen, wide, high) => {
    const fill = shadeDown(pen.createLinearGradient(0, high, 0, 0), body),
      sideAt = (up, side) => wide / 2 + side * wide * (0.1 + 0.36 * Math.pow(up, 0.8)) + Math.sin(up * 11 + side) * wide * 0.02;
    pen.beginPath();
    for (let k = 0; k <= 40; k++) pen.lineTo(sideAt(k / 40, -1), high * (1 - k / 40));
    for (let k = 40; k >= 0; k--) pen.lineTo(sideAt(k / 40, 1), high * (1 - k / 40));
    pen.closePath();
    pen.fillStyle = fill;
    pen.fill();
    for (let i = 0; i < puffs; i++) {
      const up = random(),
        side = random() < 0.5 ? -1 : 1,
        x = sideAt(up, side * (0.6 + random() * 0.5)),
        y = high * (1 - up),
        radius = wide * (0.05 + random() * 0.08) * (0.5 + up);
      pen.fillStyle = shadeDown(pen.createRadialGradient(x, y, 0, x, y, radius), [
        [0, rgba(puff, 0.22 * (1 - up * 0.6))],
        [1, rgba(puff, 0)],
      ]);
      pen.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }
    pen.globalCompositeOperation = 'source-atop';
    pen.fillStyle = shadeDown(pen.createLinearGradient(0, 0, wide, 0), [
      [0, rgba(light, 0.3)],
      [0.5, rgba(light, 0)],
    ]);
    pen.fillRect(0, 0, wide, high);
  });
}

/**
 * A low band of land and water for the foot of the picture: dunes on the left, open water glittering in the sun on the right.
 * @param {number} width The picture's size in pixels, as `height`.
 * @param {number} height
 * @param {() => number} random Its random stream.
 * @param {object} [options]
 * @param {string[]} [options.water=['#b9cbd2', '#7f9aa6']] The water's colour far off and near.
 * @param {string} [options.glint='rgba(255,248,226,0.5)'] The sun's glitter on it.
 * @param {string[]} [options.sand=['#dcc39c', '#bf9f74']] The dunes' colour above and below.
 * @param {number[]} [options.crest=[255, 240, 214]] The lit side of a dune's crest, red, green and blue to 255.
 * @param {number[]} [options.lee=[150, 110, 70]] The side in shade.
 * @param {Function} [options.createSprite=createCanvasSprite] Makes the canvas.
 * @returns {HTMLCanvasElement}
 */
export function paintDuneShore(width, height, random, options = {}) {
  const {
    water = ['#b9cbd2', '#7f9aa6'],
    glint = 'rgba(255,248,226,0.5)',
    sand = ['#dcc39c', '#bf9f74'],
    crest = [255, 240, 214],
    lee = [150, 110, 70],
    createSprite = createCanvasSprite,
  } = options;
  return createSprite(width, height, (pen, wide, high) => {
    const down = ([above, below]) =>
      shadeDown(pen.createLinearGradient(0, 0, 0, high), [
        [0, above],
        [1, below],
      ]);
    pen.fillStyle = down(water);
    pen.fillRect(wide * 0.42, high * 0.3, wide, high);
    pen.fillStyle = glint;
    for (let i = 0; i < 140; i++) {
      const y = high * (0.32 + random() * 0.6),
        x = wide * (0.45 + random() * 0.5);
      pen.fillRect(x, y, wide * (0.004 + random() * 0.012) * (y / high), Math.max(1, high * 0.006));
    }
    pen.fillStyle = down(sand);
    pen.beginPath();
    pen.moveTo(0, high);
    for (let x = 0; x <= wide * 0.56; x += wide / 200) {
      const fall = Math.max(0, (x - wide * 0.36) / (wide * 0.2));
      pen.lineTo(x, high * (0.24 + 0.06 * Math.sin(x * 0.013) + 0.03 * Math.sin(x * 0.041) + fall * fall * 0.7));
    }
    pen.lineTo(wide * 0.56, high);
    pen.closePath();
    pen.fill();
    pen.save();
    pen.clip();
    for (let i = 0; i < 26; i++) {
      const x = wide * random() * 0.5,
        y = high * (0.35 + random() * 0.6),
        long = wide * (0.04 + random() * 0.08);
      pen.fillStyle = shadeDown(pen.createLinearGradient(0, y - high * 0.03, 0, y + high * 0.05), [
        [0, rgba(crest, 0)],
        [0.45, rgba(crest, 0.35)],
        [0.55, rgba(lee, 0.25)],
        [1, rgba(lee, 0)],
      ]);
      pen.beginPath();
      pen.ellipse(x, y, long, high * 0.05, -0.05, 0, Math.PI * 2);
      pen.fill();
    }
    pen.restore();
  });
}

/**
 * A ship under square sail, seen from the side and far off, with one mast or two.
 * @param {number} width The picture's width in pixels; it is 0.9 of that high.
 * @param {() => number} random Its random stream.
 * @param {object} [options]
 * @param {string} [options.hull='#4a4440'] The hull's and the masts' colour.
 * @param {string[]} [options.sails=['#f4ead8', '#efe3cf']] The first mast's sail and the second's.
 * @param {string} [options.shade='rgba(120,110,100,0.18)'] The shade laid over a sail.
 * @param {Function} [options.createSprite=createCanvasSprite] Makes the canvas.
 * @returns {HTMLCanvasElement}
 */
export function paintFarShip(width, random, options = {}) {
  const { hull = '#4a4440', sails = ['#f4ead8', '#efe3cf'], shade = 'rgba(120,110,100,0.18)', createSprite = createCanvasSprite } = options;
  return createSprite(width, width * 0.9, (pen, wide, high) => {
    const masts = random() < 0.5 ? 1 : 2,
      deck = high * 0.78;
    pen.fillStyle = hull;
    pen.beginPath();
    pen.moveTo(wide * 0.05, deck);
    pen.lineTo(wide * 0.95, deck - high * 0.04);
    pen.lineTo(wide * 0.82, high * 0.92);
    pen.lineTo(wide * 0.18, high * 0.92);
    pen.closePath();
    pen.fill();
    for (let mast = 0; mast < masts; mast++) {
      const x = wide * (masts === 1 ? 0.5 : 0.36 + mast * 0.3),
        top = high * (0.08 + mast * 0.06);
      pen.fillStyle = hull;
      pen.fillRect(x - wide * 0.012, top, wide * 0.024, deck - top);
      pen.fillStyle = sails[mast];
      pen.beginPath();
      pen.moveTo(x - wide * 0.2, top + high * 0.06);
      pen.quadraticCurveTo(x, top + high * 0.02, x + wide * 0.2, top + high * 0.06);
      pen.lineTo(x + wide * 0.17, deck - high * 0.12);
      pen.quadraticCurveTo(x, deck - high * 0.2, x - wide * 0.17, deck - high * 0.12);
      pen.closePath();
      pen.fill();
      pen.fillStyle = shade;
      pen.fill();
    }
  });
}

/**
 * A mountain adrift in the air: a broad crown broken into spires, a long jagged keel under it, softened by the air between, the
 * sun along its upper edges.
 * @param {number} width The picture's width in pixels; it is 0.9 of that high.
 * @param {() => number} random Its random stream.
 * @param {object} [options]
 * @param {Array<[number, string]>} [options.rock] Its colours from the spires, 0, to the keel's foot, 1.
 * @param {string} [options.seam='rgba(40,46,58,0.16)'] The cracks down its face.
 * @param {string} [options.edge='rgba(255,232,196,0.7)'] The light along its crown.
 * @param {Function} [options.createSprite=createCanvasSprite] Makes the canvas.
 * @param {() => Path2D} [options.createPath] Makes a path.
 * @returns {HTMLCanvasElement}
 */
export function paintFloatingMountain(width, random, options = {}) {
  const {
    rock = [
      [0, '#6c7584'],
      [0.4, '#555d6b'],
      [1, '#7c8590'],
    ],
    seam = 'rgba(40,46,58,0.16)',
    edge = 'rgba(255,232,196,0.7)',
    createSprite = createCanvasSprite,
    createPath = () => new Path2D(),
  } = options;
  return createSprite(width, width * 0.9, (pen, wide, high) => {
    const top = high * 0.34,
      crown = crownOf(wide, high, top, random),
      body = createPath(),
      outline = [...crown, ...keelOf(wide, high, top, random)];
    body.moveTo(...outline[0]);
    for (const point of outline) body.lineTo(...point);
    body.closePath();
    pen.fillStyle = shadeDown(pen.createLinearGradient(0, top - high * 0.2, 0, high), rock);
    pen.fill(body);
    pen.save();
    pen.clip(body);
    pen.strokeStyle = seam;
    pen.lineWidth = Math.max(1, wide * 0.003);
    for (let i = 0; i < 26; i++) {
      const x = wide * (0.1 + random() * 0.8),
        y = top + high * random() * 0.5;
      pen.beginPath();
      pen.moveTo(x, y);
      pen.lineTo(x + (random() - 0.5) * wide * 0.1, y + high * (0.08 + random() * 0.2));
      pen.stroke();
    }
    pen.restore();
    pen.strokeStyle = edge;
    pen.lineWidth = Math.max(1, wide * 0.005);
    pen.beginPath();
    crown.forEach((point, i) => (i ? pen.lineTo(...point) : pen.moveTo(...point)));
    pen.stroke();
  });
}

// The crown's outline from left to right, with spires standing here and there, more of them toward the middle.
function crownOf(wide, high, top, random) {
  const points = 40,
    crown = [];
  for (let i = 0; i <= points; i++) {
    const x = wide * (0.03 + (0.94 * i) / points),
      middle = Math.sin((Math.PI * i) / points),
      spire = random() < 0.24 * middle ? (0.03 + random() * 0.12) * high * middle : 0;
    crown.push([x, top - middle * high * 0.05 + random() * high * 0.025]);
    if (spire) {
      const base = top - middle * high * 0.05,
        broad = wide * (0.018 + random() * 0.014);
      crown.push([x, base - spire * 0.8], [x + broad / 2, base - spire], [x + broad, base - spire * 0.8], [x + broad, base]);
    }
  }
  return crown;
}

// The keel's outline from right to left, deepest a little off the middle, its crags uneven.
function keelOf(wide, high, top, random) {
  const points = 34,
    keel = [];
  for (let i = 0; i <= points; i++) {
    const along = 1 - i / points,
      x = wide * (0.03 + 0.94 * along),
      depth = Math.pow(Math.sin(Math.PI * Math.pow(along, 1.15)), 1.6),
      crag = random() < 0.22 ? 1 + random() * 0.1 : 0.8 + random() * 0.14;
    keel.push([x + (random() - 0.5) * wide * 0.02, top + high * 0.03 + depth * high * 0.6 * crag]);
  }
  return keel;
}

const easeBetween = (from, to, x) => {
  const share = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return share * share * (3 - 2 * share);
};

/**
 * Where a great winged beast's wings are at a moment: bouts of slow beats, with glides on held wings between.
 * @param {number} t Seconds.
 * @param {object} beast
 * @param {number} beast.beat Beats a second in a bout.
 * @param {number} beast.glide Seconds from one bout to the next.
 * @param {number} [beast.phase=0] What sets it apart from others, radians.
 * @param {number[]} [beast.ease=[0.5, 0.85]] Between which parts of a bout's wave, 0 to 1, its beats swell.
 * @param {number} [beast.raise=0.25] How far it holds its wings up as it glides, as a share of a full beat.
 * @param {number} [beast.lag=0.7] How far the elbows trail the tips, radians, so that the wing bends through the stroke.
 * @returns {{ flap: number, bend: number }} The tips and the elbows, -1 down to 1 up.
 */
export function wingBeat(t, { beat, glide, phase = 0, ease = [0.5, 0.85], raise = 0.25, lag = 0.7 }) {
  const bout = easeBetween(...ease, 0.5 + 0.5 * Math.sin((t / glide) * Math.PI * 2 + phase)),
    stroke = t * beat * Math.PI * 2 + phase;
  return { flap: raise + bout * (Math.sin(stroke) - raise), bend: raise + bout * (Math.sin(stroke - lag) - raise) };
}

/**
 * Draws a winged beast with a long neck and tail far off, flying to the right, as a silhouette in the context's `fillStyle`.
 * @param {CanvasRenderingContext2D} pen The picture's context.
 * @param {object} beast
 * @param {number} beast.x Its shoulders, pixels, as `y`.
 * @param {number} beast.y
 * @param {number} beast.span Its wingspan, pixels.
 * @param {number} beast.flap Where its wings' tips are, -1 down to 1 up; `bend` where their elbows are (`wingBeat`).
 * @param {number} beast.bend
 */
export function drawWingedBeast(pen, { x, y, span, flap, bend }) {
  const lift = flap * span * 0.32,
    elbowLift = bend * span * 0.32,
    body = span * 0.5;
  pen.beginPath();
  pen.moveTo(x - body * 0.95, y + span * 0.05);
  pen.quadraticCurveTo(x - body * 0.4, y - span * 0.01, x, y);
  pen.quadraticCurveTo(x + body * 0.35, y - span * 0.02, x + body * 0.62, y - span * 0.06);
  pen.lineTo(x + body * 0.74, y - span * 0.05);
  pen.lineTo(x + body * 0.62, y - span * 0.02);
  pen.quadraticCurveTo(x + body * 0.3, y + span * 0.03, x, y + span * 0.035);
  pen.quadraticCurveTo(x - body * 0.4, y + span * 0.03, x - body * 0.95, y + span * 0.05);
  pen.fill();
  for (const side of [1, 0.78]) {
    const elbow = [x + span * 0.16, y - elbowLift * 0.55 * side - span * 0.06 * side],
      tip = [x - span * 0.1, y - lift * side - span * 0.1 * side],
      flank = [x - span * 0.2, y + span * 0.02],
      toFlank = share => [tip[0] + (flank[0] - tip[0]) * share, tip[1] + (flank[1] - tip[1]) * share];
    pen.beginPath();
    pen.moveTo(x + span * 0.06, y);
    pen.quadraticCurveTo(x + span * 0.14, y - span * 0.03 * side, ...elbow);
    pen.lineTo(...tip);
    // the skin between the wing's fingers, scalloped
    for (let finger = 1; finger <= 3; finger++) {
      const [betweenX, betweenY] = toFlank(finger / 3 - 1 / 6);
      pen.quadraticCurveTo(betweenX + span * 0.05, betweenY - span * 0.02, ...toFlank(finger / 3));
    }
    pen.closePath();
    pen.fill();
  }
}
