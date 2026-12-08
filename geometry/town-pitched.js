// A pitched district's defaults, apart from the town's houses (town-houses.js) that read them. Worker-safe.

/**
 * A pitched district's defaults (a style's `pitched` fills what it leaves out): the share of hipped houses, of gabled houses
 * whose ridge runs along the street (`turn`), of domed buildings, of flat-roofed houses (`flat`), of low round houses
 * (`round`: a drum of one or two storeys, the house kit's `roundhouse`, under a dome for `roundDome` of them, else a cone),
 * of houses with a chimney, of framed upper storeys and of unplastered rubble walls; the footprints (metres, the shorter
 * side) over which a house may be domed (`domeOver`) and is always hipped (`hipOver`); the roof colours (sRGB hex: weathered
 * tile and slate) and the rubble stone's. Every share is read from one draw, dome first, then flat, round and hip, so a
 * district leaving the newer shares at 0 lays the same houses as before they were added. `stoneDome` is the share of domes
 * (on domed and round houses) laid in stone rather than lead sheet, read from the same draw: a stone dome's spec has
 * `domeStone` and its colour from the style's `stoneDomes` (else its `domes`). `pitch` scales every hipped, gabled and coned
 * roof's rise (1: a lowland roof; a higher figure, the steeper roofs of a land of heavy snow or rain); it draws no number, so a
 * district at 1 lays the same houses as before it was added.
 */
export const PITCHED_DEFAULTS = Object.freeze({
  hip: 0.15,
  turn: 0.6,
  dome: 0,
  flat: 0,
  round: 0,
  roundDome: 0.5,
  chimney: 0.7,
  timber: 0.35,
  rubble: 0.2,
  stoneDome: 0,
  domeOver: 7,
  hipOver: 11,
  pitch: 1,
  roofs: [0x9c5a44, 0x8a5440, 0xa86a50, 0x5f6266, 0x6b6e72],
  rubbleWalls: [0x8e8778, 0x9a9284, 0x878070],
});
