/**
 * What the shops of a town of today sell, as shader text: shelves of folded clothes, tins and cartons, books, bottles, crockery, bread,
 * flowers, shoes or lamps, a rail of clothes, instruments of music on a wall, crates of fruit, and the show in the window, all worked out by the pixel for rooms that
 * have no geometry (`city-glass.js`). Nothing bears a name.
 *
 * @level part
 * @module
 */

import { GOODS } from '../../geometry/towns/shop-trades.js';
import { squareWares, wareRoom } from './city-shop-wares-shader.js';

const trade = name => `trade == ${GOODS[name]}`;

/**
 * Single things that stand on a shelf and in the window alike. `shopThing(p, trade, kin, px, thing)`: how much of the pixel one
 * covers at `p`, metres from the middle of its foot, and its colour; `kin`, 0 to 1, is which of its kind it is. Lamps shine by
 * themselves, so theirs may be over 1.
 */
const shopThings = /* glsl */ `${squareWares}
float loaf(vec2 p, float kin, float px, out vec3 thing) {
  bool roll = kin > 0.62; vec2 half_ = roll ? vec2(0.05, 0.055) : vec2(0.105, 0.1 + 0.03 * kin); vec2 q = vec2(p.x, p.y + 0.012) / half_; float r = length(q);
  thing = mix(vec3(0.5, 0.27, 0.1), vec3(0.24, 0.1, 0.035), smoothstep(0.35, 1.0, r)) * (0.8 + 0.4 * fract(kin * 11.0)); thing *= 0.7 + 0.45 * clamp(q.y - 0.4 * q.x, 0.0, 1.0);
  float cut = roll ? abs(q.x) : abs(fract((p.x + p.y * 0.5) * 17.0) - 0.5); thing = mix(thing, vec3(0.66, 0.47, 0.26), shopStep(cut, 0.13, px * 17.0) * shopStep(r, 0.78, px * 9.0));
  return shopStep(r, 1.0, px / half_.y);
}
float bouquet(vec2 p, float kin, float px, out vec3 thing) {
  float pail = 0.17, wide = 0.062 + 0.12 * p.y, x = p.x / wide;
  thing = mix(vec3(0.36, 0.38, 0.38), vec3(0.09, 0.12, 0.1), step(0.6, fract(kin * 7.0))) * (0.5 + 0.7 * sqrt(max(0.0, 1.0 - x * x))) * (1.0 - 0.35 * step(abs(p.y - 0.13), 0.004));
  if (p.y < pail) return shopStep(abs(p.x), wide, px);
  // heads of one or two kinds over their leaves, packed and lit from above
  float size = 0.04 + 0.03 * fract(kin * 3.0), up = p.y - pail, row = floor(up / (size * 0.8)); vec2 cell = vec2(p.x / size + 0.5 * mod(row, 2.0), up / (size * 0.8)), id = floor(cell); float h = paneHash(id + kin * 37.0);
  vec2 f = fract(cell) - 0.5 - 0.22 * (vec2(h, fract(h * 9.0)) - 0.5); float r = length(f), top = 0.27 - 1.2 * p.x * p.x + 0.03 * h;
  vec3 hue = kin < 0.2 ? vec3(0.62, 0.05, 0.06) : kin < 0.4 ? vec3(0.72, 0.28, 0.36) : kin < 0.58 ? vec3(0.78, 0.52, 0.06) : kin < 0.76 ? vec3(0.72, 0.7, 0.62) : kin < 0.88 ? vec3(0.32, 0.14, 0.45) : vec3(0.75, 0.25, 0.04);
  vec3 leaf = vec3(0.05, 0.11, 0.03) * (0.6 + 0.8 * h) * (0.6 + 2.0 * up);
  hue *= (0.62 + 0.5 * f.y) * (0.75 + 0.4 * h) * (1.0 - 0.45 * (1.0 - smoothstep(0.08, 0.14, r)));
  thing = mix(leaf, hue, shopStep(r, 0.42, px / size) * step(0.24, h) * smoothstep(0.0, 0.05, up)); return shopStep(up, top, px) * shopStep(abs(p.x), 0.085 + 0.2 * up, px);
}
// A shoe from its side, the heel to the left; every third is a boot.
float shoe(vec2 p, float kin, float px, out vec3 thing) {
  float long_ = 0.27, t = p.x / long_ + 0.5, boot = step(0.66, fract(kin * 5.0)), top = mix(0.045, 0.1 + 0.13 * boot, smoothstep(0.62 - 0.1 * boot, 0.36, t)), toe = 1.0 - pow(clamp((t - 0.72) / 0.28, 0.0, 1.0), 2.5); top *= max(toe, 0.35);
  vec3 of = kin < 0.3 ? vec3(0.05, 0.045, 0.045) : kin < 0.5 ? vec3(0.26, 0.12, 0.05) : kin < 0.66 ? vec3(0.42, 0.27, 0.13) : kin < 0.82 ? vec3(0.62, 0.6, 0.56) : shopHue(kin, 0.4) * 1.3;
  float sole = 0.02 + 0.014 * step(t, 0.27); thing = of * (0.55 + 0.75 * smoothstep(0.0, 0.1, p.y)) + 0.25 * exp(-pow((p.y - top * 0.72) * 90.0, 2.0)) * (1.0 - smoothstep(0.003, 0.01, px));
  thing = p.y < sole ? (kin > 0.66 ? vec3(0.6, 0.57, 0.5) : vec3(0.045, 0.035, 0.03)) : thing; return shopStep(abs(t - 0.5), 0.5, px / long_) * shopStep(p.y, top, px);
}
float tableLamp(vec2 p, float kin, float px, out vec3 thing) {
  float foot = 0.17, high = 0.13 + 0.03 * kin, t = clamp((p.y - foot) / high, 0.0, 1.0), shade = mix(0.112, 0.112 - 0.075 * fract(kin * 3.0), t), x = p.x / shade;
  if (p.y > foot) { vec3 cloth = mix(vec3(1.0, 0.8, 0.52), mix(vec3(0.95, 0.5, 0.24), vec3(0.62, 0.78, 0.5), step(0.5, fract(kin * 5.0))), step(0.6, kin)); // lit from within, brightest round the bulb
    thing = cloth * (1.1 + 1.5 * exp(-pow((t - 0.4) * 2.2, 2.0) - x * x * 1.6)); return shopStep(abs(p.x), shade, px) * shopStep(p.y - foot, high, px); }
  float half_ = kin < 0.45 ? 0.02 + 0.04 * sin(clamp(p.y / foot, 0.0, 1.0) * 3.1416) : 0.007; half_ = max(half_, 0.05 * step(p.y, 0.014)); thing = shopHue(kin, 0.42) * (0.5 + 0.6 * sqrt(max(0.0, 1.0 - pow(p.x / half_, 2.0))));
  return shopStep(abs(p.x), half_, px);
}
// It hangs by its head: a guitar with a waist, a lute with a long neck and a body like half a pear, a guitar with horns, a drum with a skin.
float instrument(vec2 p, float kin, float px, out vec3 thing) {
  float x = abs(p.x), y = p.y, sort = kin < 0.4 ? 0.0 : kin < 0.68 ? 1.0 : kin < 0.88 ? 2.0 : 3.0, tone = fract(kin * 23.0), wide, body, edge;
  if (sort > 2.5) { // a hoop, its skin and the screws round it
    float r = length(vec2(p.x, y - 0.62)), rim = 0.15 + 0.05 * tone; thing = mix(vec3(0.72, 0.66, 0.54) * (1.0 - 0.25 * r / rim), vec3(0.34, 0.16, 0.06) * (0.7 + 0.6 * step(0.5, fract(atan(p.x, y - 0.62) * 1.91))), smoothstep(rim * 0.86, rim * 0.9, r)); return shopStep(r, rim, px);
  }
  float high = sort < 0.5 ? 0.5 : sort < 1.5 ? 0.42 : 0.4, t = clamp((y - 0.03) / high, 0.0, 1.0);
  if (sort < 0.5) wide = max(max(0.19 * sqrt(max(0.0, 1.0 - pow((t - 0.33) / 0.34, 2.0))), 0.145 * sqrt(max(0.0, 1.0 - pow((t - 0.78) / 0.23, 2.0)))), 0.118 * step(abs(t - 0.56), 0.12));
  else if (sort < 1.5) wide = 0.125 * pow(max(0.0, sin(3.1416 * pow(t, 0.72))), 0.7);
  else wide = max(0.155 * sqrt(max(0.0, 1.0 - pow((t - 0.36) / 0.37, 2.0))), 0.135 * smoothstep(1.0, 0.62, t) * step(0.3, t)) - 0.075 * step(0.84, t) * step(x, 0.06);
  body = shopStep(x, wide, px) * shopStep(0.03, y, px) * shopStep(y, 0.03 + high, px); edge = smoothstep(wide - 0.022, wide - 0.004, x);
  vec3 wood = tone < 0.5 ? vec3(0.62, 0.38, 0.15) : tone < 0.75 ? vec3(0.4, 0.17, 0.05) : vec3(0.05, 0.04, 0.04), paint_ = tone < 0.3 ? vec3(0.5, 0.03, 0.03) : tone < 0.6 ? vec3(0.72, 0.7, 0.62) : tone < 0.8 ? vec3(0.04, 0.16, 0.3) : vec3(0.55, 0.3, 0.05);
  thing = (sort > 1.5 ? paint_ : wood) * (0.75 + 0.5 * t); thing = mix(thing, sort < 0.5 ? vec3(0.13, 0.05, 0.02) : thing * 0.45, edge);
  if (sort < 0.5) { thing = mix(thing, vec3(0.03, 0.02, 0.015), shopStep(length(vec2(p.x, y - 0.36)), 0.044, px)); thing = mix(thing, vec3(0.1, 0.05, 0.03), shopBox(vec2(p.x, y - 0.16), vec2(0.07, 0.011), px)); }
  if (sort > 1.5) thing = mix(thing, vec3(0.03), shopBox(vec2(p.x, y - 0.2), vec2(0.04, 0.012), px) + shopBox(vec2(p.x, y - 0.29), vec2(0.04, 0.012), px));
  // the neck with its frets, and the head with its pegs
  float slim = sort < 0.5 ? 0.027 : sort < 1.5 ? 0.014 : 0.023, from = sort < 0.5 ? 0.42 : sort < 1.5 ? 0.3 : 0.32, neck = shopStep(x, slim, px) * shopStep(from, y, px) * shopStep(y, 0.9, px), head = shopStep(x, slim * 1.5, px) * shopStep(0.87, y, px) * shopStep(y, 1.0, px), pegs = shopStep(x, slim * 1.5 + 0.02, px) * step(0.89, y) * step(y, 0.99) * step(0.45, fract(y * 36.0));
  if (pegs > 0.5) thing = vec3(0.6, 0.57, 0.5); if (head > 0.5) thing = wood * 0.5; if (neck > 0.5) thing = mix(vec3(0.07, 0.04, 0.025), vec3(0.5, 0.46, 0.38), step(0.86, fract(y * 27.0)) * (1.0 - smoothstep(0.003, 0.01, px)));
  thing += 0.12 * (1.0 - smoothstep(0.002, 0.008, px)) * shopStep(x, slim * 0.6, px) * step(0.14, y) * step(0.5, fract(p.x / slim * 2.5)); // strings
  return max(max(body, neck), max(head, pegs));
}
float shopThing(vec2 p, int trade, float kin, float px, out vec3 thing) {
  if (p.y < 0.0) { thing = vec3(0.0); return 0.0; }
  if (trade >= ${GOODS.gifts}) return squareWare(p, trade, kin, px, thing);
  return ${trade('bread')} ? loaf(p, kin, px, thing) : ${trade('flowers')} ? bouquet(p, kin, px, thing) : ${trade('shoes')} ? shoe(p, kin, px, thing) : ${trade('instruments')} ? instrument(p, kin, px, thing) : tableLamp(p, kin, px, thing);
}`;

/**
 * The functions. `shelves(m, trade, own, px)`: the colour of a wall of shelves at `m`, metres along and up it, in a shop of its `own`
 * number, a pixel being `px` metres; `show(at, trade, own, px, thing)`: whether something of the window's show stands at `at`, and its
 * colour. They want `paneHash` before them.
 */
export const shopGoods = /* glsl */ `
float shopStep(float edge, float v, float px) { return clamp((v - edge) / max(px, 1e-4) + 0.5, 0.0, 1.0); }
float shopBox(vec2 p, vec2 half_, float px) { vec2 d = half_ - abs(p); return clamp(min(d.x, d.y) / max(px, 1e-4) + 0.5, 0.0, 1.0); }
// The colours of one shop: a hue it leans to and one against it, muted, with a few bright things among them.
vec3 shopHue(float own, float h) {
  vec3 lean = 0.5 + 0.5 * cos(6.2832 * (own + vec3(0.0, 0.36, 0.67))), other = 0.5 + 0.5 * cos(6.2832 * (own + 0.46 + vec3(0.0, 0.36, 0.67)));
  vec3 hue = h < 0.34 ? vec3(0.6, 0.55, 0.47) : h < 0.6 ? mix(vec3(0.34, 0.32, 0.29), lean, 0.42) : h < 0.78 ? vec3(0.1, 0.105, 0.12) : h < 0.92 ? mix(vec3(0.34, 0.32, 0.29), other, 0.42) : vec3(0.74, 0.71, 0.66);
  return hue * (0.35 + 0.4 * fract(h * 41.0));
}
${shopThings}
vec3 shelves(vec2 m, int trade, float own, float px) {
  float rise = ${trade('books')} || ${trade('shoes')} || ${trade('bread')} ? 0.33 : ${trade('crockery')} ? 0.42 : ${trade('flowers')} ? 0.5 : ${trade('instruments')} ? 1.12 : ${trade('scents')} || ${trade('meals')} ? 0.3 : 0.4, bay = floor(m.x / 1.25), row = floor(m.y / rise), inBay = fract(m.x / 1.25) * 1.25;
  float up = fract(m.y / rise) * rise, over = rise - up; vec3 back = vec3(0.2, 0.175, 0.15) * (0.35 + 0.65 * smoothstep(0.0, rise, up)), colour = back;
  float kept = 0.0, shine = 0.0;
  if (${trade('clothes')} && row >= 1.0 && row <= 4.0 && mod(bay, 2.0) < 0.5) {
    // a rail of them, shoulder to shoulder, each as long as it is
    float fold = 0.062, id = floor(inBay / fold), h = paneHash(vec2(id, bay + own * 57.0)), group = paneHash(vec2(floor(id / 4.0), bay + own * 31.0)), x = fract(inBay / fold);
    float top = 1.66 - 0.05 * abs(x - 0.5), foot = 0.62 + 0.42 * group + 0.04 * h;
    kept = shopStep(foot, m.y, px) * shopStep(m.y, top, px); colour = mix(vec3(0.13, 0.12, 0.11), shopHue(own, group) * (0.5 + 0.75 * sin(x * 3.1416)) * (0.9 + 0.2 * h), kept);
    colour = mix(colour, vec3(0.5), shopBox(vec2(0.0, m.y - 1.7), vec2(9.0, 0.012), px)); return m.y > 1.72 ? vec3(0.2, 0.18, 0.16) : colour;
  }
  if (${trade('clothes')}) { // piles of folded things
    float wide = 0.3, id = floor(inBay / wide), h = paneHash(vec2(id + bay * 5.0, row + own * 71.0)), x = (fract(inBay / wide) - 0.5) * wide, layer = floor((up - 0.03) / 0.036), high = 0.03 + 0.036 * floor(3.0 + 5.0 * h);
    float side = 0.125 - 0.012 * paneHash(vec2(layer, id + h)); kept = shopStep(abs(x), side, px) * shopStep(up, high, px);
    float edge = fract((up - 0.03) / 0.036); colour = mix(back, shopHue(own, fract(h * 7.0 + 0.13 * floor(layer / 3.0))) * mix(1.0, 0.55 + 0.6 * sin(edge * 3.1416), 1.0 - smoothstep(0.008, 0.03, px)), kept);
  } else if (${trade('books')}) {
    float wide = 0.036, id = floor(inBay / wide), h = paneHash(vec2(id + bay * 41.0, row + own * 13.0)), x = fract(inBay / wide), high = 0.2 + 0.08 * paneHash(vec2(floor(id / 3.0), row + bay));
    float gap = step(0.07, paneHash(vec2(floor(id / 5.0) + 0.5, row * 3.0 + bay))); kept = shopStep(up, high, px) * gap;
    float band = shopBox(vec2(0.0, up - high * 0.72), vec2(1.0, 0.012 + 0.012 * h), px); colour = mix(back, mix(shopHue(own, h), vec3(0.7, 0.62, 0.4), band * step(0.5, h)) * mix(0.55 + 0.65 * sin(x * 3.1416), 0.95, smoothstep(0.006, 0.02, px)), kept);
  } else if (trade >= ${GOODS.bread}) {
    // single things a hand's breadth apart, a few places sold empty
    float wide = ${trade('bread')} ? (mod(row, 2.0) < 0.5 ? 0.225 : 0.115) : ${trade('flowers')} ? 0.2 : ${trade('instruments')} ? 0.41 : ${wareRoom}, id = floor(inBay / wide), one = paneHash(vec2(id + bay * 17.0, row + own * 23.0)); vec3 of;
    float kin = ${trade('bread')} ? (mod(row, 2.0) < 0.5 ? 0.6 : 1.0) * (0.7 + 0.3 * paneHash(vec2(floor(id / 3.0) + bay, row))) : fract(one * 7.0);
    vec2 at = vec2((fract(inBay / wide) - 0.5) * wide, up - 0.024); kept = shopThing(at, trade, kin, px, of) * step(0.08, one);
    if (${trade('shoes')} && kept < 0.5) { vec3 other = vec3(0.0); float fellow = at.y < 0.014 ? 0.0 : shoe(at + vec2(0.035, -0.014), kin, px, other) * step(0.08, one); of = mix(other * 0.6, of, kept); kept = max(kept, fellow); } // its fellow behind it
    colour = mix(back, of, kept);
  } else {
    // things that stand in rows of their own kind, as a shop faces them
    float wide = ${trade('bottles')} ? 0.092 : ${trade('grocer')} ? 0.105 + 0.07 * step(0.5, paneHash(vec2(bay, row + own * 9.0))) : 0.21, id = floor(inBay / wide), kin = paneHash(vec2(floor(id / (${trade('crockery')} ? 1.0 : 3.0)) + bay * 17.0, row + own * 23.0)), one = paneHash(vec2(id, row * 7.0 + bay));
    float x = (fract(inBay / wide) - 0.5) * wide, high, half_ = wide * 0.44; vec3 of = shopHue(own, kin), label = shopHue(own + 0.3, fract(kin * 13.0));
    if (${trade('bottles')}) { // a body, shoulders and a neck, a paper label, a capsule
      high = 0.27 + 0.03 * kin; float neck = smoothstep(0.155, 0.2, up); half_ = mix(0.036, 0.013, neck); of = mix(vec3(0.02, 0.05, 0.025), mix(vec3(0.16, 0.025, 0.02), vec3(0.32, 0.25, 0.08), step(0.6, fract(kin * 5.0))), step(0.35, kin));
      label = mix(vec3(0.72, 0.68, 0.58), label, 0.35); of = mix(of, label, step(abs(up - 0.085), 0.042)); of = mix(of, vec3(0.3, 0.05, 0.05) + 0.2 * kin, step(0.235, up)); shine = 0.35;
    } else if (${trade('grocer')}) { // tins and cartons: a field, a paler band with a mark on it
      bool tin = kin > 0.55; high = tin ? 0.115 : 0.2 + 0.1 * fract(kin * 9.0); if (tin && up > high && row > 0.0) { up -= high; } // tins stand two high
      of = mix(of * 1.25, label * 1.35, step(abs(up - high * 0.56), high * 0.17)); of = mix(of, vec3(0.75, 0.72, 0.65), 1.0 - step(high * 0.1, length(vec2(x, up - high * 0.56)))); of = tin ? mix(of, vec3(0.42), max(step(up, 0.008), step(high - 0.008, up))) : of; shine = tin ? 0.3 : 0.06;
    } else { // bowls, jugs and plates on edge
      float sort = floor(kin * 3.0); high = sort > 1.0 ? 0.23 : 0.12; of = mix(vec3(0.62, 0.6, 0.55), of, 0.55); float t = clamp(up / high, 0.0, 1.0);
      half_ = sort > 1.0 ? sqrt(max(0.0, 0.25 - (t - 0.5) * (t - 0.5))) * 0.21 : sort > 0.0 ? 0.045 + 0.05 * sqrt(t) : 0.05 + 0.02 * sin(t * 5.0 + 0.6); of *= sort > 1.0 ? 1.0 - 0.35 * step(abs(length(vec2(x, up - 0.115)) - 0.075), 0.006) : 1.0; shine = 0.25;
    }
    float r = clamp(x / max(half_, 1e-3), -1.0, 1.0); kept = shopStep(abs(x), half_, px) * shopStep(up, high, px) * step(0.06, one);
    colour = mix(back, of * mix(0.62 + 0.48 * sqrt(max(0.0, 1.0 - r * r)), 0.95, smoothstep(0.02, 0.06, px)) + shine * exp(-pow((r + 0.35) * 6.0, 2.0)) * (1.0 - smoothstep(0.008, 0.03, px)), kept);
  }
  // the board over a row shades it; its own edge shows, with the tickets on it; uprights part the bays
  colour *= 0.45 + 0.55 * smoothstep(0.0, 0.16, over);
  float ticket = step(abs(fract(m.x / 0.31) - 0.5), 0.1); colour = mix(colour, mix(vec3(0.34, 0.3, 0.25), vec3(0.72, 0.7, 0.64), ticket), shopStep(up, 0.024, px)); colour = mix(colour, vec3(0.3, 0.26, 0.21), shopStep(inBay, 0.03, px));
  return colour;
}
// A figure in clothes: no head but a knob, the arms a little out, a coat, a dress or a shirt over trousers.
float dressed(vec2 p, float own, float h, float px, out vec3 thing) {
  float x = abs(p.x), y = p.y, cut = fract(h * 7.0); bool gown = cut < 0.4, coat = cut > 0.72;
  float waist = 0.1 + 0.05 * smoothstep(1.1, 1.36, y) + (gown ? 0.13 * smoothstep(1.06, 0.62, y) : 0.035 * smoothstep(1.06, 0.92, y)), hem = gown ? 0.6 : coat ? 0.66 : 0.94;
  float body = shopStep(x, waist, px) * shopStep(hem, y, px) * shopStep(y, 1.45 - 0.36 * max(0.0, x - 0.045), px);
  float arm = shopStep(abs(x - 0.155 - 0.05 * smoothstep(1.4, 0.95, y)), 0.032, px) * shopStep(0.93, y, px) * shopStep(y, 1.41, px), legs = gown ? 0.0 : shopStep(abs(x - 0.062), 0.048, px) * shopStep(0.12, y, px) * shopStep(y, hem, px);
  float neck = max(shopStep(x, 0.034, px) * shopStep(1.42, y, px) * shopStep(y, 1.53, px), shopStep(length(vec2(x, (y - 1.62) * 0.78)), 0.082, px));
  float stand = max(shopStep(x, 0.011, px) * shopStep(y, 0.7, px), shopStep(x, 0.17, px) * shopStep(y, 0.025, px)); vec3 top = shopHue(own, h), low = shopHue(own + 0.2, fract(h * 5.0)) * 0.6;
  float round_ = 0.55 + 0.6 * sqrt(max(0.0, 1.0 - pow(x / (waist + 0.01), 2.0))), folds = 1.0 + 0.16 * sin(p.x * 70.0 + 5.0 * h) * smoothstep(1.1, 0.8, y); thing = vec3(0.09);
  if (neck > 0.5) thing = vec3(0.5, 0.45, 0.38) * (0.7 + 0.4 * sqrt(max(0.0, 1.0 - x * x * 130.0)));
  if (legs > 0.5) thing = low * (0.6 + 0.5 * sin((x - 0.014) * 32.0)); if (arm > 0.5) thing = top * 0.72;
  if (body > 0.5) { thing = top * round_ * folds; if (coat) thing *= 1.0 - 0.5 * step(x, 0.006); if (!gown) thing = mix(thing, vec3(0.06, 0.045, 0.035), step(abs(y - 1.0), 0.016) * step(0.5, cut)); }
  return max(max(body, max(arm, legs)), max(neck, stand));
}
float show(vec2 at, int trade, float own, float px, out vec3 thing) {
  if (${trade('clothes')}) {
    float apart = 0.92, slot = floor((at.x + own * 3.0) / apart), h = paneHash(vec2(slot, own * 91.0)); vec2 p = vec2((fract((at.x + own * 3.0) / apart) - 0.5) * apart + 0.12 * (h - 0.5), at.y - 0.12);
    float there = h > 0.2 ? dressed(p, own, h, px, thing) : 0.0; if (at.y < 0.12) { there = 1.0; thing = vec3(0.32, 0.28, 0.23) * (0.8 + 0.2 * step(0.012, 0.12 - at.y)); }
    return there;
  }
  // a stepped table under a cloth, or crates that lean to the street, and what is heaped on them
  float apart = 1.5, slot = floor((at.x + own) / apart), h = paneHash(vec2(slot, own * 37.0)), x = (fract((at.x + own) / apart) - 0.5) * apart, y = at.y, there = 0.0; thing = vec3(0.0);
  if (h < 0.14) return 0.0;
  if (${trade('grocer')}) {
    float tier = floor(clamp((y - 0.25) / 0.27, 0.0, 2.0)), foot = 0.25 + 0.27 * tier, crate = floor((x + 0.66) / 0.44); if (abs(x) > 0.66 || y > 1.16) return 0.0;
    float kind = paneHash(vec2(crate + slot * 3.0, tier + own * 11.0)), size = 0.062 + 0.03 * fract(kind * 3.0); vec2 q = vec2(fract((x + 0.66) / 0.44) * 0.44, y - foot); vec2 cell = vec2(q.x / size + 0.5 * mod(floor(q.y / (size * 0.72)), 2.0), q.y / (size * 0.72)), f = vec2(fract(cell.x) - 0.5, fract(cell.y) - 0.62);
    vec3 fruit = kind < 0.2 ? vec3(0.5, 0.05, 0.03) : kind < 0.4 ? vec3(0.62, 0.26, 0.03) : kind < 0.6 ? vec3(0.2, 0.32, 0.06) : kind < 0.78 ? vec3(0.6, 0.45, 0.06) : vec3(0.14, 0.05, 0.1);
    thing = fruit * (0.35 + 0.95 * sqrt(max(0.0, 1.0 - 3.4 * dot(f, f)))) * (0.8 + 0.4 * paneHash(floor(cell) + kind)); there = shopStep(y, 1.1, px);
    if (q.y < 0.1 || q.x < 0.02 || q.x > 0.42) thing = vec3(0.34, 0.24, 0.13) * (0.75 + 0.35 * step(0.012, abs(q.y - 0.05))); if (y < 0.25) thing = vec3(0.1, 0.08, 0.06); return there;
  }
  if (${trade('flowers')}) { // pails on a stand of three steps, the lowest before the others
    for (int tier = 0; tier < 3; tier++) { float foot = 0.1 + 0.32 * float(tier), id = floor((x + 0.66 + 0.11 * float(tier)) / 0.22), kin = paneHash(vec2(id + slot * 3.0, float(tier) + own * 11.0)); if (abs(x) > 0.66 || kin < 0.08) continue;
      vec2 p = vec2((fract((x + 0.66 + 0.11 * float(tier)) / 0.22) - 0.5) * 0.22, y - foot); if (p.y >= 0.0 && bouquet(p, fract(kin * 5.0), px, thing) > 0.5) return 1.0; if (y < foot) { thing = vec3(0.13, 0.095, 0.06) * (0.6 + 0.5 * step(0.02, foot - y)); return 1.0; } }
    return 0.0;
  }
  if (${trade('instruments')}) { // upright on their stands along a low step
    float id = floor((x + 0.69) / 0.46), one = paneHash(vec2(id + slot * 3.0, own * 19.0)); vec2 p = vec2((fract((x + 0.69) / 0.46) - 0.5) * 0.46, y - 0.3); if (abs(x) > 0.69) return 0.0;
    if (y < 0.3) { thing = vec3(0.2, 0.16, 0.12) * (0.6 + 0.4 * step(0.02, 0.3 - y)); return 1.0; }
    return one < 0.12 ? 0.0 : instrument(p, fract(one * 9.0), px, thing);
  }
  float steps_ = abs(x) < 0.3 ? 0.98 : 0.74, half_ = 0.62; vec3 cloth = mix(vec3(0.3, 0.27, 0.23), shopHue(own + 0.1, 0.45), 0.3);
  if (y < steps_) { there = shopStep(abs(x), half_, px); float fold = sin(x * 31.0 + slot) * sin(x * 13.0 + 2.0); thing = y > steps_ - 0.03 ? vec3(0.42, 0.38, 0.32) : cloth * (0.86 + 0.14 * fold * smoothstep(steps_, steps_ - 0.35, y)) * (0.5 + 0.5 * y / steps_); return there; }
  float up = y - steps_, wide = ${trade('books')} ? 0.27 : ${trade('bottles')} ? 0.12 : trade >= ${GOODS.shoes} ? ${wareRoom} : 0.24, id = floor((x + half_) / wide), one = paneHash(vec2(id, slot + own * 5.0)), u = (fract((x + half_) / wide) - 0.5) * wide; vec3 of = shopHue(own, one); if (abs(x) > half_ - 0.02) return 0.0;
  if (trade >= ${GOODS.bread}) return shopThing(vec2(u, up), trade, one, px, thing);
  if (${trade('books')}) { // stood open to the street, their covers drawn on
    there = shopBox(vec2(u, up - 0.15), vec2(0.1, 0.15), px); thing = mix(of * 1.3, vec3(0.75, 0.7, 0.6), max(shopBox(vec2(u, up - 0.23), vec2(0.07, 0.014), px), shopStep(length(vec2(u, up - 0.12)), 0.04, px)));
  } else if (${trade('bottles')}) { float neck = smoothstep(0.17, 0.215, up), half2 = mix(0.04, 0.014, neck), r = clamp(u / half2, -1.0, 1.0); there = shopStep(abs(u), half2, px) * shopStep(up, 0.31, px); thing = mix(mix(vec3(0.02, 0.05, 0.025), vec3(0.16, 0.025, 0.02), step(0.5, one)), vec3(0.72, 0.68, 0.58), step(abs(up - 0.095), 0.045)) * (0.6 + 0.5 * sqrt(max(0.0, 1.0 - r * r))) + 0.3 * exp(-pow((r + 0.35) * 6.0, 2.0)); }
  else { float t = up / (0.16 + 0.16 * one), half2 = 0.05 + 0.05 * sin(t * 2.6 + 0.4 + one), r = clamp(u / half2, -1.0, 1.0); there = shopStep(abs(u), half2, px) * step(t, 1.0); thing = mix(vec3(0.6, 0.57, 0.5), of, 0.6) * (0.5 + 0.6 * sqrt(max(0.0, 1.0 - r * r))) * (1.0 - 0.3 * step(abs(t - 0.7), 0.04)); }
  return there;
}
`;
