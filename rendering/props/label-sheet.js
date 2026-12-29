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

const css = color => `#${color.toString(16).padStart(6, '0')}`,
  FACE = '"Helvetica Neue", Helvetica, Arial, sans-serif',
  TURN = Math.PI * 2;

const spot = (c, x, y, w, h = w, turn = 0) => {
  c.beginPath();
  c.ellipse(x, y, w, h, turn, 0, TURN);
  c.fill();
};
const leaf = (c, x, y, long, turn) => {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.beginPath();
  c.moveTo(0, 0);
  c.quadraticCurveTo(long * 0.4, -long * 0.32, long, 0);
  c.quadraticCurveTo(long * 0.4, long * 0.32, 0, 0);
  c.fill();
  c.restore();
};

// Small pictures, each about the middle of a square one long.
const PICTURES = {
  round(c, [a, b]) {
    c.fillStyle = a;
    spot(c, -0.14, 0.06, 0.24);
    spot(c, 0.18, 0.1, 0.2);
    c.fillStyle = b;
    leaf(c, -0.14, -0.16, 0.26, -0.6);
    leaf(c, 0.18, -0.09, 0.22, -0.5);
  },
  drop(c, [a, b]) {
    c.fillStyle = a;
    c.beginPath();
    c.moveTo(0, -0.4);
    c.bezierCurveTo(0.42, 0.1, 0.3, 0.4, 0, 0.4);
    c.bezierCurveTo(-0.3, 0.4, -0.42, 0.1, 0, -0.4);
    c.fill();
    c.fillStyle = b;
    spot(c, -0.1, 0.16, 0.05, 0.12, 0.3);
  },
  leaf(c, [a, b]) {
    c.fillStyle = a;
    for (const turn of [-1.9, -1.2, -2.6, -0.6]) leaf(c, 0, 0.3, 0.6, turn);
    c.fillStyle = b;
    leaf(c, 0, 0.36, 0.42, -1.57);
  },
  wheat(c, [a]) {
    c.fillStyle = a;
    for (const lean of [-0.35, 0, 0.35])
      for (let i = 0; i < 5; i++) for (const s of [-1, 1]) leaf(c, lean * (0.6 + i * 0.16), 0.2 - i * 0.12, 0.15, -1.57 + lean + s * 0.6);
  },
  sun(c, [a, b]) {
    c.fillStyle = a;
    for (let i = 0; i < 12; i++) leaf(c, 0, 0, 0.44, (i / 12) * TURN);
    c.fillStyle = b;
    spot(c, 0, 0, 0.2);
  },
  cup(c, [a, b]) {
    c.fillStyle = a;
    c.fillRect(-0.26, -0.08, 0.44, 0.36);
    c.lineWidth = 0.06;
    c.strokeStyle = a;
    c.strokeRect(0.16, -0.02, 0.14, 0.2);
    c.fillStyle = b;
    for (const x of [-0.16, 0, 0.12]) leaf(c, x, -0.12, 0.24, -1.4);
  },
  fish(c, [a, b]) {
    c.fillStyle = a;
    spot(c, -0.06, 0, 0.32, 0.15);
    c.beginPath();
    c.moveTo(0.18, 0);
    c.lineTo(0.42, -0.18);
    c.lineTo(0.42, 0.18);
    c.fill();
    c.fillStyle = b;
    spot(c, -0.24, -0.03, 0.03);
  },
  hill(c, [a, b]) {
    c.fillStyle = a;
    c.beginPath();
    c.moveTo(-0.46, 0.3);
    c.lineTo(-0.12, -0.3);
    c.lineTo(0.08, 0.04);
    c.lineTo(0.2, -0.12);
    c.lineTo(0.46, 0.3);
    c.fill();
    c.fillStyle = b;
    c.beginPath();
    c.moveTo(-0.12, -0.3);
    c.lineTo(-0.02, -0.12);
    c.lineTo(-0.2, -0.14);
    c.fill();
  },
  bubbles(c, [a, b]) {
    for (const [i, [x, y, r]] of [
      [-0.2, 0.1, 0.2],
      [0.14, -0.1, 0.16],
      [0.2, 0.22, 0.11],
      [-0.08, -0.26, 0.09],
    ].entries()) {
      // prettier-ignore
      c.fillStyle = i % 2 ? b : a;
      spot(c, x, y, r);
    }
  },
  star(c, [a]) {
    c.fillStyle = a;
    c.beginPath();
    for (let i = 0; i < 10; i++)
      c.lineTo(Math.sin((i / 10) * TURN) * (i % 2 ? 0.17 : 0.42), -Math.cos((i / 10) * TURN) * (i % 2 ? 0.17 : 0.42));
    c.fill();
  },
};
/** The small pictures a label may have. */
export const LABEL_PICTURES = Object.freeze(Object.keys(PICTURES));

// Words set as large as their room allows.
function set(c, text, x, y, wide, high, weight = 700) {
  c.font = `${weight} ${high}px ${FACE}`;
  const long = c.measureText(text).width;
  c.save();
  c.translate(x, y);
  if (long > wide) c.scale(wide / long, Math.max(0.72, wide / long));
  c.fillText(text, 0, 0);
  c.restore();
}

const DRAWN = {
  // the skin of what has no label: its colours in spots
  skin(c, { skin }, [w, h], chance) {
    c.fillStyle = css(skin[0]);
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      c.globalAlpha = 0.05 + 0.13 * chance();
      c.fillStyle = css(skin[Math.floor(chance() * skin.length)]);
      spot(c, chance() * w, chance() * h, (0.02 + 0.09 * chance()) * w, (0.02 + 0.12 * chance()) * h, chance() * 3);
    }
    c.globalAlpha = 1;
  },
  price(c, { price, ink = 0x1d1f22, ground = 0xffffff, words = '' }, [w, h]) {
    c.fillStyle = css(ground);
    c.fillRect(0, 0, w, h);
    c.fillStyle = css(ink);
    set(c, price, w / 2, h * 0.62, w * 0.86, h * 0.56, 800);
    set(c, words, w / 2, h * 0.17, w * 0.86, h * 0.17, 500);
  },
  label(c, { title = '', words = '', ground = 0xe9e4d6, ink = 0x26292d, band, picture, tones, style = 'band' }, [w, h]) {
    c.fillStyle = css(ground);
    c.fillRect(0, 0, w, h);
    const across = band ?? ink,
      drawn = (x, y, size, colours) => {
        if (!picture) return;
        if (!PICTURES[picture]) throw new Error(`There is no picture "${picture}" for a label. There are ${LABEL_PICTURES.join(', ')}.`);
        c.save();
        c.translate(x, y);
        c.scale(size, size);
        PICTURES[picture](c, colours.map(css));
        c.restore();
      },
      least = Math.min(w, h),
      coloured = tones ?? [across, ink];
    if (style === 'oval') {
      drawn(w / 2, h * 0.72, least * 0.5, coloured);
      c.fillStyle = css(across);
      spot(c, w / 2, h * 0.32, w * 0.42, h * 0.2);
      c.fillStyle = css(ground);
      set(c, title, w / 2, h * 0.32, w * 0.7, h * 0.2);
      c.fillStyle = css(ink);
      set(c, words, w / 2, h * 0.93, w * 0.84, h * 0.09, 600);
    } else if (style === 'halves') {
      c.fillStyle = css(across);
      c.fillRect(0, h * 0.5, w, h * 0.5);
      drawn(w / 2, h * 0.5, least * 0.46, coloured);
      c.fillStyle = css(ink);
      set(c, title, w / 2, h * 0.16, w * 0.88, h * 0.2);
      c.fillStyle = css(ground);
      set(c, words, w / 2, h * 0.86, w * 0.86, h * 0.11, 600);
    } else if (style === 'stripes') {
      c.fillStyle = css(across);
      for (let i = 0; i < 5; i++) c.fillRect((i * 2 * w) / 10, 0, w / 10, h);
      c.fillStyle = css(ground);
      c.fillRect(0, h * 0.24, w, h * 0.42);
      c.fillStyle = css(ink);
      set(c, title, w / 2, h * 0.38, w * 0.88, h * 0.22);
      set(c, words, w / 2, h * 0.57, w * 0.84, h * 0.11, 500);
      drawn(w / 2, h * 0.83, least * 0.28, coloured);
    } else {
      c.fillStyle = css(across);
      c.fillRect(0, h * 0.08, w, h * 0.3);
      c.fillStyle = css(ground);
      set(c, title, w / 2, h * 0.235, w * 0.88, h * 0.25);
      c.fillStyle = css(ink);
      set(c, words, w / 2, h * 0.46, w * 0.86, h * 0.1, 600);
      drawn(w / 2, h * 0.75, least * 0.42, coloured);
    }
  },
};

/**
 * Draws a sheet.
 *
 * @param {Record<string, object>} labels By name, each one of: `{ title, words, ground, ink, band, picture, tones, style, shape }`, a printed label in a `style` of 'band', 'oval', 'halves' or
 *   'stripes', with one of {@link LABEL_PICTURES} in its `tones`; `{ skin: [colours] }`, what has no label; `{ price, words, ground, ink }`, the ticket on a shelf's edge. `shape` is how wide it is for its height on the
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
  const c = canvas.getContext('2d');
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = '#efece4';
  c.fillRect(0, 0, size, size);
  names.forEach((name, i) => {
    const told = labels[name],
      { shape = 1 } = told,
      box = shape > 1 ? [each, each / shape] : [each * shape, each];
    c.save();
    c.beginPath();
    c.rect(((i + 1) % across) * each, Math.floor((i + 1) / across) * each, each, each);
    c.clip();
    c.translate(((i + 1) % across) * each, Math.floor((i + 1) / across) * each);
    c.scale(each / box[0], each / box[1]);
    DRAWN[told.skin ? 'skin' : told.price ? 'price' : 'label'](c, told, box, mulberry32(seedOfText(name)));
    c.restore();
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
