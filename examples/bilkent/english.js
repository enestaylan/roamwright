/**
 * What the pages call the places of the campus, whose own names are Turkish: the address, the tab and the search have it beside the name. A new
 * dormitory, staff house or block has its English name by its Turkish one; any other a line here, or none, and then its address is made of the Turkish.
 * @module
 */

const FACULTY = 'Faculty of Art, Design and Architecture';

const NAMES = {
  'Ana Meydan': 'Main Square',
  'İhsan Doğramacı': 'İhsan Doğramacı Statue',
  'Fen Fakültesi Havuzu': 'Science Fountain',
  'Şenlik Çim Alanı': 'Mayfest Lawn',
  'Merkez Lojmanlar': 'Staff Quarter',
  UNICEF: 'UNICEF House',
  'Merkez Lojmanlar Çocuk Parkı': 'Staff Quarter Playground',
  'Tenis Kortları': 'Tennis Courts',
  Sera: 'Glasshouse',
  'Sera Otoparkı': 'Glasshouse Car Park',
  Anaokulu: 'Kindergarten',
  'Akademik Otopark': 'Academic Car Park',
  'Mescit Otoparkı': 'Prayer House Car Park',
  'Cami Otoparkı': 'Mosque Car Park',
  'İhsan Doğramacı Mezarı': 'Tomb of İhsan Doğramacı',
  'Mühendislik (EB)': 'Engineering EB',
  'Elektrik ve Elektronik Mühendisliği (EE)': 'Electrical and Electronics Engineering EE',
  'Marmara Yemekhanesi': 'Marmara Canteen',
  'Rektörlük (EA)': 'Rectorate',
  'Ahmed Adnan Saygun Merkezi': 'Ahmed Adnan Saygun Center',
  'İktisadi, İdari ve Sosyal Bilimler Fakültesi (A, H, MA)': 'Faculty of Economics',
  'Hukuk Fakültesi (B)': 'Faculty of Law',
  'Eğitim Fakültesi (G)': 'Faculty of Education',
  'Fen Fakültesi (SA)': 'Faculty of Science SA',
  'Fen Fakültesi (SB)': 'Faculty of Science SB',
  'Yemek Alanı · Kitabevi': 'Food Court',
  Mescit: 'Prayer House',
  'Merkez Spor Salonu': 'Sports Hall',
  'C Blok (T)': 'Block C (T)',
  'V · Derslikler': 'Lecture Halls V',
  Bilmarket: 'Bilmarket',
  '64. Yurt / Yurtlar Müdürlüğü': 'Dormitory 64 and Dormitories Office',
  'Yurtlar Spor Salonu': 'Dormitories Sports Hall',
  'Çatı Açık Büfe': 'Çatı Buffet',
  'Koşu Pisti': 'Running Track',
  'Futbol Sahaları': 'Football Pitches',
  'Basketbol Sahaları': 'Basketball Courts',
  'Yurtlar Tenis Kortları': 'Dormitories Tennis Courts',
  'Kapalı Tenis Kortları': 'Indoor Tennis Courts',
  'Yurt Kantini': 'Dormitories Canteen',
  'PTT Bilkent Şubesi': 'Post Office',
  'Müzik ve Sahne Sanatları Fakültesi (MSSF)': 'Faculty of Music and Performing Arts',
  'Kapalı Yüzme Havuzu': 'Indoor Swimming Pool',
  'Cyberpark Tepe Binası': 'Cyberpark Tepe Building',
  'Müzik ve Bale Okulu': 'School of Music and Ballet',
  'Ahmed Adnan Saygun Araştırma Merkezi': 'Ahmed Adnan Saygun Research Center',
  'UMRAM · Aysel Sabuncu Beyin Araştırmaları Merkezi': 'UMRAM, Aysel Sabuncu Brain Research Center',
  'Ankuva AVM': 'Ankuva Shopping Center',
  'Yükseköğretim Kalite Kurulu': 'Higher Education Quality Council',
  'Doğramacızade Ali Paşa Camii': 'Doğramacızade Ali Paşa Mosque',
};

// What a name says by its form: the words after a pattern's own stay as they are.
const FORMS = [
  [/^(F[A-F]) · Güzel Sanatlar, Tasarım ve Mimarlık Fakültesi$/, (_, letters) => `${FACULTY} ${letters}`],
  [/^(\d+)\. Yurt$/, 'Dormitory $1'],
  [/^(\d+)\. Lojman$/, 'Staff House $1'],
  [/^(\S+) Binası$/, '$1 Building'],
  [/^Kütüphane$/, 'Library'],
];

/**
 * @param {string} name As the campus has it.
 * @returns {string | undefined} In English; none for one that is not known here, or that is the same in both.
 */
export function englishName(name) {
  const block = name.match(/^(.+) ([A-ZÇĞİÖŞÜ]) Blok$/);
  if (block) return `${englishName(block[1]) ?? block[1]} Block ${block[2]}`;
  if (NAMES[name]) return NAMES[name];
  const form = FORMS.find(([is]) => is.test(name));
  return form && name.replace(...form);
}
