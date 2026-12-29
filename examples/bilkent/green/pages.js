/** The places around the library in the campus guide. Their names and map positions come from the labels. @module */
import { GREEN_PLACES } from './places.js';

const pages = {
  'Kütüphane Meydanı': {
    name: 'Library Plaza',
    slug: 'library-plaza',
    title: 'Library Plaza at Bilkent University in 3D',
    description:
      'Follow the long bands of stone across Bilkent’s Library Plaza, past benches on the rims of three small lawns and up to the library doors.',
    text: [
      'At the foot of the stairs from the main square, the paving turns east and runs along the front of the library. Three long rectangles of grass sit just below the surrounding stone. Benches line their edges.',
      'For the library entrance, follow the bands of light and dark stone between low beds of shrubs. A ramp climbs beside them towards the bridge between the two library buildings.',
    ],
  },
  'Kütüphane Çimi': {
    name: 'Library Green',
    slug: 'library-green',
    title: 'Library Green at Bilkent University in 3D',
    description: 'Walk beside the library at Bilkent, from the flower beds along the wall to the trees on the lawn overlooking the plaza.',
    text: [
      'The lawn widens as it curves round the east side of the library. A narrow walk follows the wall, with petunias along its edges and pairs of round lamps above the flowers.',
      'From the grass you can look back across the plaza. Keep the library on your left to reach the little square between Marmara and the Rectorate.',
    ],
  },
  'Rektörlük Meydanı': {
    name: 'Rectorate Square',
    slug: 'rectorate-square',
    title: 'Rectorate Square at Bilkent University in 3D',
    description:
      'See the patterned stone and curved lawns between the Rectorate, Marmara Canteen and Bilkent Library from above, then fly down to the café.',
    text: [
      'Three paths meet north of the library. From above, the pale paving at their meeting point looks like an eye. Curved strips of darker stone run across it and continue along the lawns.',
      'The Rectorate stands to the north and the long stone wall of Marmara Canteen borders the east side. The café tables occupy a sheltered corner towards the library.',
    ],
  },
  'Meydan Kafe': {
    name: 'Square Café',
    slug: 'square-cafe',
    title: 'The café on Rectorate Square at Bilkent in 3D',
    description: 'Step among the café tables under green parasols on the walk between the library and the Rectorate at Bilkent University.',
    text: [
      'Look for the green parasols at the edge of the lawn. They shade small groups of tables close to the path, with room between them to walk through to the open part of the square.',
      'At lunchtime in the 3D campus, students gather here within sight of Marmara Canteen. Come back towards evening to see the path lamps come on under the trees.',
    ],
  },
  'Marmara Terası': {
    name: 'Marmara Terrace',
    slug: 'marmara-terrace',
    title: 'Marmara Terrace at Bilkent University in 3D',
    description:
      'Look out over the valley from the east side of Marmara Canteen, where a long terrace runs along the dining room at Bilkent University.',
    text: [
      'On the library side, the doors of Marmara open onto a paved walk. On the far side of the dining room, the hill falls away beneath a terrace with a glass rail.',
      'The tables nearest the windows sit under the roof. Across the aisle, cream parasols shade the outer row of seats, with a view down the slope.',
    ],
  },
};

/** Rows for pages.js, with a view of the same name as each page. */
export const GREEN_PAGES = GREEN_PLACES.map(({ name: native, x, z }) => {
  const page = pages[native];
  return { ...page, native, at: [x, z], view: page.slug };
});
