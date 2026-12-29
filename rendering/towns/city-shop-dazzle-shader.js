/**
 * How loudly the shops of a town show what they have, as shader text for `city-glass.js`: pictures with light behind them over the shelves, and in the window plinths with one
 * large thing on each, hung cards and small groups, in the shop's own colours. A quiet street has none of it (`uDazzle` 0); a square of lights has all (1).
 *
 * @level part
 * @module
 */

import { GOODS } from '../../geometry/towns/shop-trades.js';

const trade = name => `trade == ${GOODS[name]}`;

/**
 * GLSL functions, after `shopGoods`: `lightBoxes(at, own, trade, px, lit)`: the colour of a wall of pictures at `at`, metres along it and over the first one's foot, `lit` how much
 * of it shines by itself; `loudShow(at, trade, own, px, thing)`: whether something of the window's show stands at `at`, and its colour, which shines a little by itself.
 */
export const shopDazzle = /* glsl */ `
uniform float uDazzle;
// one of what the shop sells, \`tall\` metres high at \`p\` from its foot
float largeWare(vec2 p, float tall, int trade, float own, float kin, float px, out vec3 thing) {
  thing = vec3(0.0); if (p.y < 0.0 || p.y > tall * 1.3 || abs(p.x) > tall) return 0.0;
  if (${trade('clothes')}) { float k = 1.72 / tall; return dressed(p * k, own, kin, px * k, thing); }
  // what a shop has no large picture of it shows in a bag
  int seen = ${trade('grocer')} || ${trade('books')} || ${trade('bottles')} || ${trade('crockery')} ? ${GOODS.bags} : trade;
  float k = (${trade('shoes')} ? 0.17 : ${trade('scents')} ? 0.13 : ${trade('meals')} ? 0.19 : ${trade('gadgets')} ? 0.19 : 0.25) / tall; return shopThing(p * k, seen, kin, px * k, thing);
}
// a picture round its middle: a field of two colours, the ware, a line and a half of print
vec3 shopPicture(vec2 at, vec2 half_, int trade, float own, float h, float px) {
  vec2 q = at / half_; vec3 one = wareHue(fract(own + h * 0.31)), field = mix(one, wareHue(fract(own + 0.4)), 0.45 * smoothstep(-0.8, 1.0, q.y + 0.4 * q.x));
  if (fract(h * 9.0) > 0.66) field = vec3(0.8, 0.78, 0.73); field *= 0.75 + 0.75 * exp(-1.6 * dot(q - vec2(0.0, 0.1), q - vec2(0.0, 0.1)));
  float tall = min(half_.y * 1.25, half_.x * 1.7); vec3 of; float there = largeWare(at + vec2(0.0, half_.y * 0.42), tall, trade, own, fract(h * 5.0), px, of); field = mix(field, of * 1.35, there);
  vec2 word = vec2(at.x / (half_.y * 0.13), (q.y + 0.74) / 0.11); float marks = step(0.24, paneHash(vec2(floor(word.x), own * 9.0 + h))) * step(0.18, fract(word.x)) * step(abs(word.x), 1.0 + floor(4.0 * h + half_.x * 3.0 / half_.y)) * step(abs(word.y), 0.5);
  vec3 ink = dot(field, vec3(0.3, 0.6, 0.1)) > 0.42 ? vec3(0.05) : vec3(0.95); return mix(field, ink, marks * 0.9);
}
vec3 lightBoxes(vec2 at, float own, int trade, float px, out float lit) {
  float wide = 2.3, id = floor(at.x / wide), h = paneHash(vec2(id, own * 77.0)); vec2 half_ = vec2(1.02, 0.66), p = vec2((fract(at.x / wide) - 0.5) * wide, at.y - 0.72); lit = shopBox(p, half_, px) * step(0.12, h);
  return lit > 0.0 ? shopPicture(p, half_, trade, own, h, px) : vec3(0.0);
}
float loudShow(vec2 at, int trade, float own, float px, out vec3 thing) {
  float apart = 1.18, slot = floor((at.x + own * 5.0) / apart), h = paneHash(vec2(slot, own * 61.0)), x = (fract((at.x + own * 5.0) / apart) - 0.5) * apart, y = at.y; thing = vec3(0.0); if (h > 0.9) return 0.0;
  if (h < 0.42 || (${trade('clothes')} && h < 0.7)) { // a plinth, lit from its own top
    float top = ${trade('clothes')} ? 0.16 : 0.42 + 0.5 * fract(h * 13.0), side = shopStep(abs(x), ${trade('clothes')} ? 0.4 : 0.25, px);
    if (y < top) { thing = mix(vec3(0.8, 0.79, 0.76), wareHue(own), step(0.6, fract(h * 31.0))) * (0.55 + 0.45 * y / top) + 0.6 * smoothstep(0.03, 0.0, top - y); return side; }
    float there = largeWare(vec2(x, y - top), ${trade('clothes')} ? 1.7 : 0.62, trade, own, fract(h * 7.0), px, thing); thing *= 1.25; return there;
  }
  if (h < 0.68) { // a card on two threads
    vec2 p = vec2(x, y - 1.62), half_ = vec2(0.42, 0.62); float card = shopBox(p, half_, px); if (card > 0.0) { thing = shopPicture(p, half_, trade, own, h, px) * 1.2; return card; }
    thing = vec3(0.3); return shopStep(abs(abs(x) - 0.34), 0.004, px) * step(2.24, y);
  }
  float step_ = abs(x) < 0.2 ? 0.62 : 0.36; if (y < step_) { thing = vec3(0.74, 0.72, 0.68) * (0.6 + 0.4 * y / step_); return shopStep(abs(x), 0.55, px); } // three together
  float n = floor((x + 0.57) / 0.38); float there = largeWare(vec2(x - (n - 1.0) * 0.38, y - step_), 0.36, trade, own, fract(h * 7.0 + 0.27 * n), px, thing); return there;
}
`;
