/**
 * Goods that a shop shows or a screen advertises, each made to be looked at close by: a flask of scent, a wrist watch, headphones, a trainer, a paper cup, an ice cream,
 * sunglasses, a handbag, a ring with a stone, a burger. Each stands on the ground at the middle, about a metre high whatever it is, and looks along +z, so a picture or a
 * stand takes them all alike; scale it down for a window. Worker-safe.
 *
 * ```js
 * import * as THREE from 'three';
 * import { shopGood } from 'roamwright/geometry/props/shop-goods.js';
 *
 * const geometry = shopGood('watch', { colour: 0x2a3a5c, second: 0xd8b36a });
 * const watch = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3 }));
 * watch.scale.setScalar(0.12);
 * ```
 *
 * @level whole
 * @need something for sale: scent, a watch, headphones, a shoe, a cup, an ice cream, glasses, a handbag, a ring, a burger
 * @module
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const TAU = Math.PI * 2,
  WHITE = 0xf4f2ec,
  BLACK = 0x101114,
  GOLD = 0xd9ab58,
  SILVER = 0xc9ccd0,
  WAFFLE = 0xc58a45,
  BUN = 0xc67a2e,
  SEED = 0xf3e2b8,
  MEAT = 0x4a2413,
  CHEESE = 0xf7ae1e,
  LEAF = 0x6fae34,
  TOMATO = 0xc92d1c,
  STONE = 0xe6f2ff;

/** How a stuff takes the light: how much of a metal it is, and how smooth, each 0 to 1. */
const STUFF = {
  glass: [0.25, 1],
  metal: [1, 0.92],
  lacquer: [0, 0.95],
  leather: [0, 0.55],
  cloth: [0, 0.15],
  food: [0, 0.4],
  gem: [0.7, 1],
};

const v2 = ([x, y]) => new THREE.Vector2(x, y);
const lathe = (profile, sides = 48) => new THREE.LatheGeometry(profile.map(v2), sides);

// A round-cornered outline, w by h about the middle.
function roundedOutline(w, h, r) {
  const shape = new THREE.Shape();
  for (const [x, y, from] of [[w / 2 - r, h / 2 - r, 0], [r - w / 2, h / 2 - r, 1], [r - w / 2, r - h / 2, 2], [w / 2 - r, r - h / 2, 3]]) // prettier-ignore
    shape.absarc(x, y, r, (from * Math.PI) / 2, ((from + 1) * Math.PI) / 2);
  return shape;
}

// An outline with a thickness, its edges rounded, its middle at the middle.
function slab(shape, thick, round) {
  const deep = Math.max(1e-3, thick - 2 * round);
  return new THREE.ExtrudeGeometry(shape, {
    ...{ depth: deep, bevelEnabled: true, bevelThickness: round, bevelSize: round, bevelSegments: 4, curveSegments: 16 },
  }).translate(0, 0, -deep / 2);
}

// A flat band along a line in the plane of x and y: `wide` across (z), `thick` in the plane.
function band(line, wide, thick, isClosed = false) {
  const at = [],
    index = [],
    many = line.length;
  line.forEach(([x, y], i) => {
    const before = line[isClosed ? (i + many - 1) % many : Math.max(0, i - 1)],
      after = line[isClosed ? (i + 1) % many : Math.min(many - 1, i + 1)],
      long = Math.hypot(after[0] - before[0], after[1] - before[1]),
      out = [(after[1] - before[1]) / long, (before[0] - after[0]) / long];
    for (const [o, z] of [[0.5, -0.42], [0.5, 0.42], [0.3, 0.5], [-0.3, 0.5], [-0.5, 0.42], [-0.5, -0.42], [-0.3, -0.5], [0.3, -0.5]]) // prettier-ignore
      at.push(x + out[0] * o * thick, y + out[1] * o * thick, z * wide);
  });
  for (let i = 0; i < many - (isClosed ? 0 : 1); i++)
    for (let k = 0; k < 8; k++) {
      const [a, b] = [i * 8 + k, i * 8 + ((k + 1) % 8)],
        [c, d] = [((i + 1) % many) * 8 + k, ((i + 1) % many) * 8 + ((k + 1) % 8)];
      index.push(a, c, b, b, c, d);
    }
  return shapeOf(at, index);
}

function shapeOf(at, index) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

const arc = (rx, ry, from, to, steps, [x, y] = [0, 0]) =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const turn = from + ((to - from) * i) / steps;
    return [x + rx * Math.cos(turn), y + ry * Math.sin(turn)];
  });

// Rings along z, each half as wide as `w` tells and as high as from `low` to `high`, flat below: the body of a shoe.
function hull(rings, sides = 20) {
  const at = [],
    index = [];
  for (const { z, w, low, high } of rings)
    for (let k = 0; k <= sides; k++) {
      const turn = (Math.PI * k) / sides,
        [c, s] = [Math.cos(turn), Math.sin(turn)];
      at.push(w * Math.sign(c) * Math.abs(c) ** 0.7, low + (high - low) * s ** 0.8, z);
    }
  for (let i = 0; i + 1 < rings.length; i++)
    for (let k = 0; k < sides; k++) {
      const a = i * (sides + 1) + k,
        c = a + sides + 1;
      index.push(a, a + 1, c, a + 1, c + 1, c);
    }
  return shapeOf(at, index);
}

// Takes the pieces of one thing, each with its colour and its stuff, and makes one shape of them.
class Pieces {
  all = [];
  add(geometry, colour, stuff, at, turn) {
    const piece = geometry.index ? geometry.toNonIndexed() : geometry;
    if (turn) piece.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn)));
    if (at) piece.translate(...at);
    const many = piece.attributes.position.count,
      { r, g, b } = new THREE.Color(colour),
      colours = new Float32Array(many * 3),
      shine = new Float32Array(many * 2);
    for (let i = 0; i < many; i++) {
      colours.set([r, g, b], i * 3);
      shine.set(STUFF[stuff], i * 2);
    }
    piece.setAttribute('color', new THREE.BufferAttribute(colours, 3));
    piece.setAttribute('shine', new THREE.BufferAttribute(shine, 2));
    piece.deleteAttribute('uv');
    this.all.push(piece);
  }
  merged() {
    const whole = mergeGeometries(this.all);
    for (const piece of this.all) piece.dispose();
    return whole;
  }
}

const BOX = (x, y, z) => new THREE.BoxGeometry(x, y, z);
const ROD = (r, long, sides = 24) => new THREE.CylinderGeometry(r, r, long, sides);

/** What each is made by: where its pieces go, its own colour and a second one. */
export const SHOP_GOODS = Object.freeze({
  /** A flat flask of heavy glass, a gold neck and a black stopper. */
  scent(into, colour, second) {
    into.add(slab(roundedOutline(0.56, 0.6, 0.07), 0.24, 0.035), colour, 'glass', [0, 0.335, 0]);
    into.add(slab(roundedOutline(0.36, 0.2, 0.015), 0.012, 0.004), WHITE, 'cloth', [0, 0.32, 0.128]);
    for (const y of [0.35, 0.3]) into.add(BOX(y > 0.32 ? 0.24 : 0.15, 0.018, 0.004), BLACK, 'cloth', [0, y, 0.136]);
    into.add(ROD(0.085, 0.08), second, 'metal', [0, 0.71, 0]);
    into.add(slab(roundedOutline(0.24, 0.22, 0.03), 0.22, 0.025), BLACK, 'lacquer', [0, 0.87, 0]);
  },
  /** On its strap as if round a wrist, at eight minutes past ten. */
  watch(into, colour, second) {
    const strap = arc(0.3, 0.4, 0, TAU, 48).slice(0, -1);
    into.add(band(strap, 0.3, 0.045, true), colour, 'leather', [0, 0.45, -0.32], [0, Math.PI / 2, 0]);
    const face = [Math.PI / 2, 0, 0];
    into.add(lathe([[0, -0.05], [0.27, -0.05], [0.31, -0.02], [0.31, 0.03], [0.285, 0.055], [0.262, 0.055], [0.255, 0.035]]), second, 'metal', [0, 0.45, 0], face); // prettier-ignore
    into.add(ROD(0.256, 0.01, 48), WHITE, 'lacquer', [0, 0.45, 0.032], face);
    into.add(ROD(0.035, 0.06), second, 'metal', [0.34, 0.45, 0], [0, 0, Math.PI / 2]);
    for (let hour = 0; hour < 12; hour++) {
      const turn = (hour * TAU) / 12,
        long = hour % 3 ? 0.03 : 0.055;
      into.add(BOX(0.014, long, 0.006), BLACK, 'lacquer', [Math.sin(turn) * 0.215, 0.45 + Math.cos(turn) * 0.215, 0.04], [0, 0, -turn]);
    }
    for (const [turn, long, wide] of [[-0.95, 0.13, 0.022], [0.84, 0.19, 0.015]]) // prettier-ignore
      into.add(
        BOX(wide, long, 0.006),
        BLACK,
        'lacquer',
        [Math.sin(turn) * long * 0.42, 0.45 + Math.cos(turn) * long * 0.42, 0.048],
        [0, 0, -turn],
      );
    into.add(ROD(0.018, 0.014), second, 'metal', [0, 0.45, 0.05], face);
  },
  /** Large ones that go over the ears. */
  headphones(into, colour, second) {
    into.add(band(arc(0.37, 0.45, -0.1, Math.PI + 0.1, 40, [0, 0.48]), 0.15, 0.045), colour, 'leather');
    for (const side of [-1, 1]) {
      const flat = [0, 0, -side * (Math.PI / 2 + 0.06)];
      into.add(BOX(0.022, 0.24, 0.05), second, 'metal', [side * 0.385, 0.42, 0]);
      into.add(lathe([[0, 0.1], [0.13, 0.095], [0.19, 0.06], [0.205, 0], [0.19, -0.03], [0, -0.03]]), colour, 'lacquer', [side * 0.36, 0.23, 0], flat); // prettier-ignore
      into.add(new THREE.TorusGeometry(0.075, 0.01, 10, 40), second, 'metal', [side * 0.462, 0.236, 0], [0, Math.PI / 2, 0]);
      into.add(
        new THREE.TorusGeometry(0.135, 0.06, 14, 40).scale(1, 1, 0.8),
        BLACK,
        'leather',
        [side * 0.3, 0.226, 0],
        [0, Math.PI / 2, 0],
      );
    }
  },
  /** One trainer, seen from its side: a thick white sole, laces, a stripe. */
  trainer(into, colour, second) {
    const across = [0, Math.PI / 2, 0];
    const rings = [[-0.52, 0.03, 0.3], [-0.5, 0.12, 0.46], [-0.42, 0.165, 0.56], [-0.28, 0.17, 0.53], [-0.12, 0.165, 0.5], [0.02, 0.17, 0.42], [0.18, 0.185, 0.33], [0.34, 0.185, 0.27], [0.46, 0.15, 0.23], [0.53, 0.08, 0.18], [0.55, 0.01, 0.14]]; // prettier-ignore
    into.add(hull(rings.map(([z, w, high]) => ({ z, w, low: 0.1, high }))), colour, 'cloth', undefined, across);
    into.add(
      hull(rings.map(([z, w]) => ({ z: z * 1.05, w: w + 0.025, low: 0, high: 0.13 + 0.03 * Math.abs(z) }))),
      WHITE,
      'leather',
      undefined,
      across,
    );
    into.add(new THREE.SphereGeometry(0.1, 24, 12).scale(1.7, 0.3, 1), BLACK, 'cloth', [-0.28, 0.535, 0]);
    into.add(new THREE.TorusGeometry(0.115, 0.03, 10, 32).scale(1.65, 1, 1.4), second, 'cloth', [-0.28, 0.54, 0], [Math.PI / 2, 0, 0]);
    for (let i = 0; i < 5; i++) {
      const x = -0.03 + i * 0.062;
      into.add(ROD(0.014, 0.19 + 0.01 * i, 8), WHITE, 'cloth', [x, 0.475 - i * 0.038, 0], [Math.PI / 2, 0, 0.1 * (i % 2 ? 1 : -1)]);
    }
    for (const side of [-1, 1])
      for (const [x, lean] of [[-0.14, 0.5], [-0.05, 0.5], [0.04, 0.5]]) // prettier-ignore
        into.add(BOX(0.04, 0.24, 0.02), second, 'leather', [x, 0.27, side * 0.168], [side * -0.12, 0, lean]);
  },
  /** A paper cup with its lid and a sleeve against the heat. */
  cup(into, colour, second) {
    into.add(lathe([[0, 0], [0.2, 0], [0.215, 0.02], [0.295, 0.82]]), WHITE, 'cloth'); // prettier-ignore
    into.add(lathe([[0.245, 0.24], [0.256, 0.25], [0.286, 0.58], [0.278, 0.59]]), colour, 'cloth'); // prettier-ignore
    into.add(lathe([[0.3, 0.8], [0.318, 0.81], [0.318, 0.84], [0.295, 0.86], [0.28, 0.93], [0.255, 0.945], [0.24, 0.91], [0, 0.91]]), second, 'lacquer'); // prettier-ignore
    into.add(ROD(0.09, 0.012, 32).scale(1, 1, 1), WHITE, 'lacquer', [0, 0.42, 0.268], [Math.PI / 2 - 0.1, 0, 0]);
  },
  /** Soft ice in a wafer, wound up to a point, with a stick of chocolate in it. */
  cone(into, colour, second) {
    into.add(lathe([[0, 0], [0.03, 0.01], [0.17, 0.42], [0.2, 0.43], [0.215, 0.5], [0.19, 0.5]], 28), WAFFLE, 'food'); // prettier-ignore
    for (let i = 0; i < 14; i++) {
      const turn = (i * TAU) / 14;
      for (const lean of [-0.42, 0.42])
        into.add(ROD(0.006, 0.42, 5), BUN, 'food', [Math.sin(turn) * 0.103, 0.215, Math.cos(turn) * 0.103], [0.33, turn, lean]);
    }
    const line = Array.from({ length: 90 }, (_, i) => {
      const up = i / 89,
        r = 0.155 * (1 - up) ** 0.75;
      return new THREE.Vector3(Math.cos(up * TAU * 3.6) * r, 0.52 + 0.36 * up, Math.sin(up * TAU * 3.6) * r);
    });
    const ice = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line), 160, 0.078, 14);
    into.add(ice, colour, 'food');
    into.add(new THREE.SphereGeometry(0.07, 20, 12).scale(0.8, 1.5, 0.8), colour, 'food', [0, 0.9, 0]);
    into.add(BOX(0.05, 0.38, 0.05), second, 'food', [0.13, 0.78, -0.02], [0, 0.4, -0.35]);
  },
  /** Sunglasses, open, on their arms. */
  glasses(into, colour, second) {
    const lens = new THREE.Shape();
    lens.moveTo(-0.2, 0.13);
    lens.bezierCurveTo(-0.1, 0.17, 0.12, 0.17, 0.21, 0.13);
    lens.bezierCurveTo(0.23, -0.02, 0.14, -0.15, 0.01, -0.15);
    lens.bezierCurveTo(-0.13, -0.15, -0.21, -0.03, -0.2, 0.13);
    for (const side of [-1, 1]) {
      const at = [side * 0.255, 0.4, 0.2];
      into.add(slab(lens, 0.05, 0.02).scale(side, 1, 1), colour, 'lacquer', at, undefined);
      into.add(slab(lens, 0.02, 0.004).scale(side * 0.86, 0.84, 1), second, 'glass', [at[0], at[1], 0.232]);
      into.add(band([[0, 0.03], [0.1, 0.035], [0.45, 0.02], [0.62, -0.05], [0.72, -0.16]], 0.025, 0.05), colour, 'lacquer', [side * 0.475, 0.48, 0.2], [0, Math.PI / 2, 0]); // prettier-ignore
    }
    into.add(band(arc(0.07, 0.045, 0.2, Math.PI - 0.2, 10, [0, 0.43]), 0.04, 0.04), second, 'metal', [0, 0, 0.2]);
  },
  /** A stiff handbag with a flap, a gold clasp and one handle. */
  handbag(into, colour, second) {
    const body = new THREE.Shape([[-0.42, 0.03], [0.42, 0.03], [0.35, 0.52], [-0.35, 0.52]].map(v2)); // prettier-ignore
    into.add(slab(body, 0.26, 0.03), colour, 'leather');
    const flap = new THREE.Shape([[-0.36, 0.54], [0.36, 0.54], [0.38, 0.34], [0.1, 0.25], [-0.1, 0.25], [-0.38, 0.34]].map(v2)); // prettier-ignore
    into.add(slab(flap, 0.04, 0.014), colour, 'leather', [0, 0.012, 0.15]);
    into.add(slab(roundedOutline(0.11, 0.08, 0.015), 0.035, 0.008), second, 'metal', [0, 0.31, 0.185]);
    into.add(band(arc(0.21, 0.34, 0, Math.PI, 32, [0, 0.55]), 0.045, 0.035), colour, 'leather');
    for (const x of [-0.21, 0.21]) into.add(new THREE.TorusGeometry(0.035, 0.01, 8, 24), second, 'metal', [x, 0.56, 0]);
    for (const x of [-0.33, 0.33]) into.add(ROD(0.018, 0.03), second, 'metal', [x, 0.012, 0]);
  },
  /** A gold ring on its edge with a cut stone in four claws. */
  ring(into, colour, second) {
    into.add(new THREE.TorusGeometry(0.29, 0.035, 18, 72).scale(1, 1, 1.4), second, 'metal', [0, 0.32, 0]);
    const cut = [[0, -0.19], [0.2, 0], [0.205, 0.012], [0.12, 0.075], [0, 0.075]], // prettier-ignore
      stone = lathe(cut, 12).toNonIndexed();
    stone.computeVertexNormals(); // its faces are flat
    into.add(stone, colour, 'gem', [0, 0.83, 0]);
    for (let i = 0; i < 4; i++) {
      const turn = (i + 0.5) * (TAU / 4);
      into.add(ROD(0.014, 0.26, 10), second, 'metal', [Math.sin(turn) * 0.125, 0.745, Math.cos(turn) * 0.125], [0.62, turn, 0, 'YXZ']);
    }
  },
  /** A burger as it is only ever in pictures. */
  burger(into, colour) {
    into.add(lathe([[0, 0.02], [0.34, 0.02], [0.4, 0.07], [0.41, 0.13], [0.38, 0.17], [0, 0.17]]), BUN, 'food'); // prettier-ignore
    const leaf = new THREE.TorusGeometry(0.37, 0.06, 8, 96).rotateX(Math.PI / 2),
      at = leaf.attributes.position;
    for (let i = 0; i < at.count; i++) {
      const turn = Math.atan2(at.getZ(i), at.getX(i));
      at.setY(i, at.getY(i) * 0.3 + 0.028 * Math.sin(turn * 13) + 0.012 * Math.sin(turn * 29));
    }
    leaf.computeVertexNormals();
    into.add(leaf, LEAF, 'food', [0, 0.21, 0]);
    into.add(lathe([[0, 0.23], [0.37, 0.23], [0.395, 0.27], [0.39, 0.32], [0.36, 0.35], [0, 0.35]]), MEAT, 'food'); // prettier-ignore
    into.add(slab(roundedOutline(0.68, 0.68, 0.02), 0.03, 0.01), CHEESE, 'food', [0, 0.365, 0], [Math.PI / 2, 0, 0.5]);
    for (const [x, z] of [[-0.15, 0.17], [0.17, 0.15], [0, -0.18]]) into.add(ROD(0.2, 0.04, 36), TOMATO, 'food', [x, 0.405, z]); // prettier-ignore
    into.add(lathe([[0, 0.43], [0.38, 0.43], [0.42, 0.47], [0.42, 0.53], [0.38, 0.64], [0.28, 0.73], [0.14, 0.78], [0, 0.79]]), colour, 'food'); // prettier-ignore
    for (let i = 0; i < 60; i++) {
      const up = 0.03 + 0.62 * (i / 60),
        turn = i * 2.39996,
        r = 0.43 * Math.sqrt(up);
      into.add(
        new THREE.SphereGeometry(0.016, 8, 6).scale(1, 0.6, 1.6),
        SEED,
        'food',
        [Math.sin(turn) * r, 0.795 - 0.43 * up ** 1.7, Math.cos(turn) * r],
        [r * 1.3, turn, 0, 'YXZ'],
      );
    }
  },
});

/** The colours each has if none is told: its own and the second. */
const USUAL = {
  scent: [0xe8a23c, GOLD],
  watch: [0x4a2a1c, GOLD],
  headphones: [0x1b1d22, SILVER],
  trainer: [0xe23b2e, BLACK],
  cup: [0x7a4a2a, BLACK],
  cone: [0xffe9d2, MEAT],
  glasses: [BLACK, 0x7a4a86],
  handbag: [0xb3282d, GOLD],
  ring: [STONE, GOLD],
  burger: [0xd18a3c, BUN],
};

/**
 * Makes one.
 *
 * @param {keyof typeof SHOP_GOODS} kind Which.
 * @param {object} [o]
 * @param {number} [o.colour] Its own colour, 0xrrggbb: the glass, the strap, the cloth.
 * @param {number} [o.second] The other: the metal, the lid, the stripe.
 * @returns {THREE.BufferGeometry} One shape with `color` to a corner, and `shine`: how much of a metal it is there and how smooth, each 0 to 1.
 */
export function shopGood(kind, { colour = USUAL[kind]?.[0], second = USUAL[kind]?.[1] } = {}) {
  if (!SHOP_GOODS[kind]) throw new RangeError(`There is no ware of the kind '${kind}': there are ${Object.keys(SHOP_GOODS).join(', ')}`);
  const pieces = new Pieces();
  SHOP_GOODS[kind](pieces, colour, second);
  return pieces.merged();
}
