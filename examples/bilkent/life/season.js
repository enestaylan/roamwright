/**
 * Clothing on campus by month in Ankara. The visit keeps the season it opened in,
 * even when the clock moves on or another building comes into view.
 * @module
 */
const MONTHS = ['cold', 'cold', 'cool', 'cool', 'warm', 'warm', 'warm', 'warm', 'warm', 'cool', 'cool', 'cold'];

/**
 * @param {Date} date The instant the visit begins.
 * @returns {'warm'|'cool'|'cold'} The clothing season for the local month in Ankara.
 */
export const seasonInAnkara = date =>
  MONTHS[Number(new Intl.DateTimeFormat('en', { timeZone: 'Europe/Istanbul', month: 'numeric' }).format(date)) - 1];

/** One season for the streets and all the rooms on this visit. */
export const SEASON = seasonInAnkara(new Date());

/**
 * The young of the staff quarter share the campus wardrobe. Keep an outfit for each
 * weight, including in winter when the short sleeves are put away.
 * @param {'warm'|'cool'|'cold'} season The season of the visit.
 * @returns {object} The families and their outfit weights for a place's `who`.
 */
export function residents(season) {
  const shirt = season === 'cold' ? 'hooded' : 'plain tee',
    jeans = season === 'warm' ? 'wide jeans' : 'roll neck',
    jacket = season === 'warm' ? 'beard and tee' : 'jacketed',
    top = season === 'cold' ? 'puffer' : 'sweatshirt';
  return {
    walks: { parent: 2, uncle: 2, aunt: 2, [shirt]: 1.4, [jeans]: 1.4, [jacket]: 1.2, [top]: 1.4, cardigan: 1 },
    stays: { uncle: 3, [jeans]: 1.4, cardigan: 1.6, [jacket]: 1 },
    children: { boy: 1, girl: 1 },
    withChild: 0.55,
  };
}

/**
 * @param {'warm'|'cool'|'cold'} season The season of the visit.
 * @returns {string[]} Outfits without bags or objects in hand for the prayer rows.
 */
export const menAtPrayer = season => [
  ...(season === 'cold' ? ['jacketed'] : ['plain tee', 'beard and tee']),
  'open shirt',
  'jersey and curls',
  'hooded',
  'lecturer',
];
