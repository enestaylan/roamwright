/**
 * The labels of a shop's goods, drawn by code from words and colours on one sheet: made-up brands, prices on a shelf's edge, the skin of a fruit.
 *
 * ```js
 * const sheet = createLabelSheet({
 *   honey: { title: 'Dere', words: 'Çam balı', ground: 0xf2c14e, ink: 0x3b2412, picture: 'drop' },
 *   apple: { skin: [0xb3261e, 0xe0a83a] },
 *   price: { price: '24,90' },
 * });
 * sheet.indexOf('honey'); // 1: the first of a sheet is plain
 * ```
 *
 * @level matter
 * @need labels for goods, tins, jars and boxes, without a picture file
 * @module
 */
import { mulberry32, seedOfText } from '../../math/numbers/random.js';
import { canvasTexture } from '../gpu/textures.js';

// What a fish has whatever its kind, and the paper of the sheet where nothing is printed.
const SHINE = 0xffffff,
  EYE = 0xd9d4b8,
  PUPIL = 0x101214,
  PAPER = 0xefece4;

const css = color => `#${color.toString(16).padStart(6, '0')}`,
  FACE = '"Helvetica Neue", Helvetica, Arial, sans-serif',
  TURN = Math.PI * 2;

const spot = (pen, x, y, w, h = w, turn = 0) => {
  pen.beginPath();
  pen.ellipse(x, y, w, h, turn, 0, TURN);
  pen.fill();
};
const leaf = (pen, x, y, long, turn) => {
  pen.save();
  pen.translate(x, y);
  pen.rotate(turn);
  pen.beginPath();
  pen.moveTo(0, 0);
  pen.quadraticCurveTo(long * 0.4, -long * 0.32, long, 0);
  pen.quadraticCurveTo(long * 0.4, long * 0.32, 0, 0);
  pen.fill();
  pen.restore();
};

// Small pictures, each about the middle of a square one long.
const PICTURES = {
  round(pen, [a, b]) {
    pen.fillStyle = a;
    spot(pen, -0.14, 0.06, 0.24);
    spot(pen, 0.18, 0.1, 0.2);
    pen.fillStyle = b;
    leaf(pen, -0.14, -0.16, 0.26, -0.6);
    leaf(pen, 0.18, -0.09, 0.22, -0.5);
  },
  drop(pen, [a, b]) {
    pen.fillStyle = a;
    pen.beginPath();
    pen.moveTo(0, -0.4);
    pen.bezierCurveTo(0.42, 0.1, 0.3, 0.4, 0, 0.4);
    pen.bezierCurveTo(-0.3, 0.4, -0.42, 0.1, 0, -0.4);
    pen.fill();
    pen.fillStyle = b;
    spot(pen, -0.1, 0.16, 0.05, 0.12, 0.3);
  },
  leaf(pen, [a, b]) {
    pen.fillStyle = a;
    for (const turn of [-1.9, -1.2, -2.6, -0.6]) leaf(pen, 0, 0.3, 0.6, turn);
    pen.fillStyle = b;
    leaf(pen, 0, 0.36, 0.42, -1.57);
  },
  wheat(pen, [a]) {
    pen.fillStyle = a;
    for (const lean of [-0.35, 0, 0.35])
      for (let i = 0; i < 5; i++) for (const s of [-1, 1]) leaf(pen, lean * (0.6 + i * 0.16), 0.2 - i * 0.12, 0.15, -1.57 + lean + s * 0.6);
  },
  sun(pen, [a, b]) {
    pen.fillStyle = a;
    for (let i = 0; i < 12; i++) leaf(pen, 0, 0, 0.44, (i / 12) * TURN);
    pen.fillStyle = b;
    spot(pen, 0, 0, 0.2);
  },
  cup(pen, [a, b]) {
    pen.fillStyle = a;
    pen.fillRect(-0.26, -0.08, 0.44, 0.36);
    pen.lineWidth = 0.06;
    pen.strokeStyle = a;
    pen.strokeRect(0.16, -0.02, 0.14, 0.2);
    pen.fillStyle = b;
    for (const x of [-0.16, 0, 0.12]) leaf(pen, x, -0.12, 0.24, -1.4);
  },
  fish(pen, [a, b]) {
    pen.fillStyle = a;
    spot(pen, -0.06, 0, 0.32, 0.15);
    pen.beginPath();
    pen.moveTo(0.18, 0);
    pen.lineTo(0.42, -0.18);
    pen.lineTo(0.42, 0.18);
    pen.fill();
    pen.fillStyle = b;
    spot(pen, -0.24, -0.03, 0.03);
  },
  hill(pen, [a, b]) {
    pen.fillStyle = a;
    pen.beginPath();
    pen.moveTo(-0.46, 0.3);
    pen.lineTo(-0.12, -0.3);
    pen.lineTo(0.08, 0.04);
    pen.lineTo(0.2, -0.12);
    pen.lineTo(0.46, 0.3);
    pen.fill();
    pen.fillStyle = b;
    pen.beginPath();
    pen.moveTo(-0.12, -0.3);
    pen.lineTo(-0.02, -0.12);
    pen.lineTo(-0.2, -0.14);
    pen.fill();
  },
  bubbles(pen, [a, b]) {
    for (const [i, [x, y, r]] of [
      [-0.2, 0.1, 0.2],
      [0.14, -0.1, 0.16],
      [0.2, 0.22, 0.11],
      [-0.08, -0.26, 0.09],
    ].entries()) {
      // prettier-ignore
      pen.fillStyle = i % 2 ? b : a;
      spot(pen, x, y, r);
    }
  },
  star(pen, [a]) {
    pen.fillStyle = a;
    pen.beginPath();
    for (let i = 0; i < 10; i++)
      pen.lineTo(Math.sin((i / 10) * TURN) * (i % 2 ? 0.17 : 0.42), -Math.cos((i / 10) * TURN) * (i % 2 ? 0.17 : 0.42));
    pen.fill();
  },
};
/** The small pictures a label may have. */
export const LABEL_PICTURES = Object.freeze(Object.keys(PICTURES));

// Words set as large as their room allows.
function set(pen, text, x, y, wide, high, weight = 700) {
  pen.font = `${weight} ${high}px ${FACE}`;
  const long = pen.measureText(text).width;
  pen.save();
  pen.translate(x, y);
  if (long > wide) pen.scale(wide / long, Math.max(0.72, wide / long));
  pen.fillText(text, 0, 0);
  pen.restore();
}

const DRAWN = {
  // the skin of what has no label: its colours in spots
  skin(pen, { skin }, [wide, high], chance) {
    pen.fillStyle = css(skin[0]);
    pen.fillRect(0, 0, wide, high);
    for (let i = 0; i < 260; i++) {
      pen.globalAlpha = 0.05 + 0.13 * chance();
      pen.fillStyle = css(skin[Math.floor(chance() * skin.length)]);
      spot(pen, chance() * wide, chance() * high, (0.02 + 0.09 * chance()) * wide, (0.02 + 0.12 * chance()) * high, chance() * 3);
    }
    pen.globalAlpha = 1;
  },
  // a fish on its side, its head at the foot of the cell: dark back, pale belly, an eye, the edge of its gill, fins
  fish(pen, { fish: [back, belly, fin = back] }, [wide, high], chance) {
    const shades = pen.createLinearGradient(0, 0, wide, 0);
    for (const [at, color] of [[0, back], [0.3, back], [0.58, belly], [1, belly]]) shades.addColorStop(at, css(color)); // prettier-ignore
    pen.fillStyle = shades;
    pen.fillRect(0, 0, wide, high);
    pen.fillStyle = css(SHINE);
    for (let i = 0; i < 420; i++) {
      pen.globalAlpha = 0.05 + 0.1 * chance();
      spot(pen, chance() * wide, high * 0.8 * chance(), 0.016 * wide, 0.007 * high);
    }
    pen.fillStyle = css(fin);
    pen.globalAlpha = 0.55;
    pen.fillRect(0, 0, wide, high * 0.13); // its tail
    leaf(pen, wide * 0.52, high * 0.74, high * 0.13, -1.8);
    pen.globalAlpha = 0.5;
    pen.lineWidth = wide * 0.025;
    pen.strokeStyle = css(fin);
    pen.beginPath();
    pen.ellipse(wide * 0.5, high * 0.93, wide * 0.46, high * 0.15, 0, Math.PI * 1.08, Math.PI * 1.92);
    pen.stroke();
    pen.globalAlpha = 1;
    pen.fillStyle = css(EYE);
    spot(pen, wide * 0.42, high * 0.9, wide * 0.075, high * 0.02);
    pen.fillStyle = css(PUPIL);
    spot(pen, wide * 0.42, high * 0.9, wide * 0.045, high * 0.012);
  },
  price(pen, { price, ink = 0x1d1f22, ground = 0xffffff, words = '' }, [wide, high]) {
    pen.fillStyle = css(ground);
    pen.fillRect(0, 0, wide, high);
    pen.fillStyle = css(ink);
    set(pen, price, wide / 2, high * 0.62, wide * 0.86, high * 0.56, 800);
    set(pen, words, wide / 2, high * 0.17, wide * 0.86, high * 0.17, 500);
  },
  label(pen, { title = '', words = '', ground = 0xe9e4d6, ink = 0x26292d, band, picture, tones, style = 'band' }, [wide, high]) {
    pen.fillStyle = css(ground);
    pen.fillRect(0, 0, wide, high);
    const across = band ?? ink,
      drawn = (x, y, size, colours) => {
        if (!picture) return;
        if (!PICTURES[picture]) throw new Error(`There is no picture "${picture}" for a label. There are ${LABEL_PICTURES.join(', ')}.`);
        pen.save();
        pen.translate(x, y);
        pen.scale(size, size);
        PICTURES[picture](pen, colours.map(css));
        pen.restore();
      },
      least = Math.min(wide, high),
      coloured = tones ?? [across, ink];
    if (style === 'oval') {
      drawn(wide / 2, high * 0.72, least * 0.5, coloured);
      pen.fillStyle = css(across);
      spot(pen, wide / 2, high * 0.32, wide * 0.42, high * 0.2);
      pen.fillStyle = css(ground);
      set(pen, title, wide / 2, high * 0.32, wide * 0.7, high * 0.2);
      pen.fillStyle = css(ink);
      set(pen, words, wide / 2, high * 0.93, wide * 0.84, high * 0.09, 600);
    } else if (style === 'halves') {
      pen.fillStyle = css(across);
      pen.fillRect(0, high * 0.5, wide, high * 0.5);
      drawn(wide / 2, high * 0.5, least * 0.46, coloured);
      pen.fillStyle = css(ink);
      set(pen, title, wide / 2, high * 0.16, wide * 0.88, high * 0.2);
      pen.fillStyle = css(ground);
      set(pen, words, wide / 2, high * 0.86, wide * 0.86, high * 0.11, 600);
    } else if (style === 'stripes') {
      pen.fillStyle = css(across);
      for (let i = 0; i < 5; i++) pen.fillRect((i * 2 * wide) / 10, 0, wide / 10, high);
      pen.fillStyle = css(ground);
      pen.fillRect(0, high * 0.24, wide, high * 0.42);
      pen.fillStyle = css(ink);
      set(pen, title, wide / 2, high * 0.38, wide * 0.88, high * 0.22);
      set(pen, words, wide / 2, high * 0.57, wide * 0.84, high * 0.11, 500);
      drawn(wide / 2, high * 0.83, least * 0.28, coloured);
    } else {
      pen.fillStyle = css(across);
      pen.fillRect(0, high * 0.08, wide, high * 0.3);
      pen.fillStyle = css(ground);
      set(pen, title, wide / 2, high * 0.235, wide * 0.88, high * 0.25);
      pen.fillStyle = css(ink);
      set(pen, words, wide / 2, high * 0.46, wide * 0.86, high * 0.1, 600);
      drawn(wide / 2, high * 0.75, least * 0.42, coloured);
    }
  },
};

const KINDS = ['skin', 'fish', 'price'];

/**
 * Draws a sheet.
 *
 * @param {Record<string, object>} labels By name, each one of: `{ title, words, ground, ink, band, picture, tones, style, shape }`, a printed label in a `style` of 'band', 'oval', 'halves' or
 *   'stripes', with one of {@link LABEL_PICTURES} in its `tones`; `{ skin: [colours] }`, what has no label; `{ fish: [back, belly, fins] }`, a fish on its side; `{ price, words, ground, ink }`, the ticket on a shelf's edge. `shape` is how wide it is for its height on the
 *   good, so that its letters are not drawn out (1).
 * @param {object} [o]
 * @param {number} [o.size=2048] Pixels along the sheet's side.
 * @returns {{ texture: import('three').CanvasTexture, across: number, indexOf: (name: string | null) => number, dispose: () => void }} The sheet is `across` cells wide and high; cell 0 is plain.
 */
export function createLabelSheet(labels, { size = 2048 } = {}) {
  const names = Object.keys(labels),
    places = new Map(names.map((name, i) => [name, i + 1])),
    across = Math.ceil(Math.sqrt(names.length + 1)),
    each = size / across,
    canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const pen = canvas.getContext('2d');
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.fillStyle = css(PAPER);
  pen.fillRect(0, 0, size, size);
  names.forEach((name, i) => {
    const told = labels[name],
      { shape = 1 } = told,
      box = shape > 1 ? [each, each / shape] : [each * shape, each];
    pen.save();
    pen.beginPath();
    pen.rect(((i + 1) % across) * each, Math.floor((i + 1) / across) * each, each, each);
    pen.clip();
    pen.translate(((i + 1) % across) * each, Math.floor((i + 1) / across) * each);
    pen.scale(each / box[0], each / box[1]);
    DRAWN[KINDS.find(kind => told[kind]) ?? 'label'](pen, told, box, mulberry32(seedOfText(name)));
    pen.restore();
  });
  const texture = canvasTexture(canvas, { clamp: true, aniso: 8 });
  texture.flipY = false; // a cell's own top is up
  texture.onUpdate = () => void (canvas.width = canvas.height = 0); // it is on the card now
  return {
    texture,
    across,
    indexOf(name) {
      if (name === null) return 0;
      if (!places.has(name)) throw new Error(`The sheet has no label "${name}".`);
      return places.get(name);
    },
    dispose: () => texture.dispose(),
  };
}
