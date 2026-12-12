/**
 * Generates src/data/countries.json with real official SVG flags (from flag-icons)
 * and high-detail projected country silhouettes (Natural Earth 50m, plus 10m for smaller nations,
 * simplified cleanly in 200x200 screen space with Douglas-Peucker).
 * Also generates PNG PWA icons (public/icon-192.png & public/icon-512.png) without native deps.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import * as topojson from 'topojson-client';
import { geoAzimuthalEqualArea, geoArea, geoCentroid, geoDistance, geoPath } from 'd3-geo';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

// Curated UN Sovereign Nations present in Natural Earth 110m
// [topoNumericId, iso2, name, capital, continent, population, area_km2]
const RAW_COUNTRIES = [
  // EUROPE
  ['008', 'AL', 'Albania', 'Tirana', 'Europe', 2761785, 28748],
  ['020', 'AD', 'Andorra', 'Andorra la Vella', 'Europe', 81588, 468],
  ['040', 'AT', 'Austria', 'Vienna', 'Europe', 9132383, 83879],
  ['112', 'BY', 'Belarus', 'Minsk', 'Europe', 9155978, 207600],
  ['056', 'BE', 'Belgium', 'Brussels', 'Europe', 11787423, 30528],
  ['070', 'BA', 'Bosnia & Herzegovina', 'Sarajevo', 'Europe', 3185073, 51209],
  ['100', 'BG', 'Bulgaria', 'Sofia', 'Europe', 6447710, 110879],
  ['191', 'HR', 'Croatia', 'Zagreb', 'Europe', 3859686, 56594],
  ['196', 'CY', 'Cyprus', 'Nicosia', 'Europe', 1344976, 9251],
  ['203', 'CZ', 'Czechia', 'Prague', 'Europe', 10873689, 78871],
  ['208', 'DK', 'Denmark', 'Copenhagen', 'Europe', 5961249, 42933],
  ['233', 'EE', 'Estonia', 'Tallinn', 'Europe', 1374687, 45227],
  ['246', 'FI', 'Finland', 'Helsinki', 'Europe', 5603851, 338455],
  ['250', 'FR', 'France', 'Paris', 'Europe', 68373433, 551695],
  ['276', 'DE', 'Germany', 'Berlin', 'Europe', 84607016, 357588],
  ['300', 'GR', 'Greece', 'Athens', 'Europe', 10400720, 131957],
  ['348', 'HU', 'Hungary', 'Budapest', 'Europe', 9584627, 93028],
  ['352', 'IS', 'Iceland', 'Reykjavik', 'Europe', 383726, 103000],
  ['372', 'IE', 'Ireland', 'Dublin', 'Europe', 5307600, 70273],
  ['380', 'IT', 'Italy', 'Rome', 'Europe', 58989749, 301340],
  ['428', 'LV', 'Latvia', 'Riga', 'Europe', 1871882, 64589],
  ['438', 'LI', 'Liechtenstein', 'Vaduz', 'Europe', 39870, 160],
  ['440', 'LT', 'Lithuania', 'Vilnius', 'Europe', 2885891, 65300],
  ['442', 'LU', 'Luxembourg', 'Luxembourg City', 'Europe', 672050, 2586],
  ['470', 'MT', 'Malta', 'Valletta', 'Europe', 539607, 316],
  ['498', 'MD', 'Moldova', 'Chisinau', 'Europe', 2423300, 33846],
  ['492', 'MC', 'Monaco', 'Monaco', 'Europe', 38631, 2],
  ['499', 'ME', 'Montenegro', 'Podgorica', 'Europe', 616695, 13812],
  ['528', 'NL', 'Netherlands', 'Amsterdam', 'Europe', 17942942, 41850],
  ['807', 'MK', 'North Macedonia', 'Skopje', 'Europe', 1826247, 25713],
  ['578', 'NO', 'Norway', 'Oslo', 'Europe', 5550203, 385207],
  ['616', 'PL', 'Poland', 'Warsaw', 'Europe', 37563071, 312696],
  ['620', 'PT', 'Portugal', 'Lisbon', 'Europe', 10639726, 92212],
  ['642', 'RO', 'Romania', 'Bucharest', 'Europe', 19064409, 238397],
  ['643', 'RU', 'Russia', 'Moscow', 'Europe', 146150789, 17098246],
  ['674', 'SM', 'San Marino', 'San Marino', 'Europe', 33581, 61],
  ['688', 'RS', 'Serbia', 'Belgrade', 'Europe', 6605168, 77474],
  ['703', 'SK', 'Slovakia', 'Bratislava', 'Europe', 5424687, 49035],
  ['705', 'SI', 'Slovenia', 'Ljubljana', 'Europe', 2123949, 20273],
  ['724', 'ES', 'Spain', 'Madrid', 'Europe', 48692804, 505990],
  ['752', 'SE', 'Sweden', 'Stockholm', 'Europe', 10551707, 450295],
  ['756', 'CH', 'Switzerland', 'Bern', 'Europe', 8962300, 41285],
  ['804', 'UA', 'Ukraine', 'Kyiv', 'Europe', 37732836, 603550],
  ['826', 'GB', 'United Kingdom', 'London', 'Europe', 68265209, 242495],
  ['336', 'VA', 'Vatican City', 'Vatican City', 'Europe', 764, 1],

  // ASIA
  ['004', 'AF', 'Afghanistan', 'Kabul', 'Asia', 42239854, 652230],
  ['051', 'AM', 'Armenia', 'Yerevan', 'Asia', 2991200, 29743],
  ['031', 'AZ', 'Azerbaijan', 'Baku', 'Asia', 10180770, 86600],
  ['048', 'BH', 'Bahrain', 'Manama', 'Asia', 1607049, 786],
  ['050', 'BD', 'Bangladesh', 'Dhaka', 'Asia', 173562364, 148460],
  ['064', 'BT', 'Bhutan', 'Thimphu', 'Asia', 787424, 38394],
  ['096', 'BN', 'Brunei', 'Bandar Seri Begawan', 'Asia', 458949, 5765],
  ['116', 'KH', 'Cambodia', 'Phnom Penh', 'Asia', 17638801, 181035],
  ['156', 'CN', 'China', 'Beijing', 'Asia', 1409670000, 9596961],
  ['268', 'GE', 'Georgia', 'Tbilisi', 'Asia', 3694608, 69700],
  ['356', 'IN', 'India', 'New Delhi', 'Asia', 1450935791, 3287263],
  ['360', 'ID', 'Indonesia', 'Jakarta', 'Asia', 283487931, 1904569],
  ['364', 'IR', 'Iran', 'Tehran', 'Asia', 91567738, 1648195],
  ['368', 'IQ', 'Iraq', 'Baghdad', 'Asia', 46042015, 438317],
  ['376', 'IL', 'Israel', 'Jerusalem', 'Asia', 9900000, 22072],
  ['392', 'JP', 'Japan', 'Tokyo', 'Asia', 123753041, 377975],
  ['400', 'JO', 'Jordan', 'Amman', 'Asia', 11552876, 89342],
  ['398', 'KZ', 'Kazakhstan', 'Astana', 'Asia', 20139914, 2724900],
  ['414', 'KW', 'Kuwait', 'Kuwait City', 'Asia', 4934507, 17818],
  ['417', 'KG', 'Kyrgyzstan', 'Bishkek', 'Asia', 7161900, 199951],
  ['418', 'LA', 'Laos', 'Vientiane', 'Asia', 7769819, 236800],
  ['422', 'LB', 'Lebanon', 'Beirut', 'Asia', 5805962, 10452],
  ['458', 'MY', 'Malaysia', 'Kuala Lumpur', 'Asia', 35557673, 330803],
  ['462', 'MV', 'Maldives', 'Male', 'Asia', 527799, 298],
  ['496', 'MN', 'Mongolia', 'Ulaanbaatar', 'Asia', 3475540, 1564116],
  ['104', 'MM', 'Myanmar', 'Naypyidaw', 'Asia', 54500091, 676578],
  ['524', 'NP', 'Nepal', 'Kathmandu', 'Asia', 29651054, 147516],
  ['408', 'KP', 'North Korea', 'Pyongyang', 'Asia', 26498823, 120538],
  ['512', 'OM', 'Oman', 'Muscat', 'Asia', 5281538, 309500],
  ['586', 'PK', 'Pakistan', 'Islamabad', 'Asia', 251269164, 881913],
  ['608', 'PH', 'Philippines', 'Manila', 'Asia', 115843670, 300000],
  ['634', 'QA', 'Qatar', 'Doha', 'Asia', 3048423, 11586],
  ['682', 'SA', 'Saudi Arabia', 'Riyadh', 'Asia', 33962757, 2149690],
  ['702', 'SG', 'Singapore', 'Singapore', 'Asia', 6036860, 734],
  ['410', 'KR', 'South Korea', 'Seoul', 'Asia', 51717590, 100210],
  ['144', 'LK', 'Sri Lanka', 'Sri Jayawardenepura Kotte', 'Asia', 22037000, 65610],
  ['760', 'SY', 'Syria', 'Damascus', 'Asia', 24672760, 185180],
  ['158', 'TW', 'Taiwan', 'Taipei', 'Asia', 23413608, 36197],
  ['762', 'TJ', 'Tajikistan', 'Dushanbe', 'Asia', 10590927, 143100],
  ['764', 'TH', 'Thailand', 'Bangkok', 'Asia', 71668011, 513120],
  ['626', 'TL', 'Timor-Leste', 'Dili', 'Asia', 1400638, 14874],
  ['792', 'TR', 'Turkey', 'Ankara', 'Asia', 85372377, 783562],
  ['795', 'TM', 'Turkmenistan', 'Ashgabat', 'Asia', 7494498, 488100],
  ['784', 'AE', 'United Arab Emirates', 'Abu Dhabi', 'Asia', 10678556, 83600],
  ['860', 'UZ', 'Uzbekistan', 'Tashkent', 'Asia', 36963262, 447400],
  ['704', 'VN', 'Vietnam', 'Hanoi', 'Asia', 100987686, 331212],
  ['887', 'YE', 'Yemen', 'Sanaa', 'Asia', 40583164, 527968],

  // AFRICA
  ['012', 'DZ', 'Algeria', 'Algiers', 'Africa', 46814308, 2381741],
  ['024', 'AO', 'Angola', 'Luanda', 'Africa', 37885849, 1246700],
  ['204', 'BJ', 'Benin', 'Porto-Novo', 'Africa', 14462724, 114763],
  ['072', 'BW', 'Botswana', 'Gaborone', 'Africa', 2521139, 581730],
  ['854', 'BF', 'Burkina Faso', 'Ouagadougou', 'Africa', 23548781, 274222],
  ['108', 'BI', 'Burundi', 'Gitega', 'Africa', 14047786, 27834],
  ['132', 'CV', 'Cabo Verde', 'Praia', 'Africa', 524877, 4033],
  ['120', 'CM', 'Cameroon', 'Yaounde', 'Africa', 29123744, 475442],
  ['140', 'CF', 'Central African Republic', 'Bangui', 'Africa', 5330690, 622984],
  ['148', 'TD', 'Chad', 'N\'Djamena', 'Africa', 20299123, 1284000],
  ['174', 'KM', 'Comoros', 'Moroni', 'Africa', 866628, 1861],
  ['178', 'CG', 'Republic of the Congo', 'Brazzaville', 'Africa', 6332961, 342000],
  ['180', 'CD', 'DR Congo', 'Kinshasa', 'Africa', 109276265, 2344858],
  ['384', 'CI', 'Ivory Coast', 'Yamoussoukro', 'Africa', 31934230, 322463],
  ['262', 'DJ', 'Djibouti', 'Djibouti', 'Africa', 1168722, 23200],
  ['818', 'EG', 'Egypt', 'Cairo', 'Africa', 116538258, 1002450],
  ['226', 'GQ', 'Equatorial Guinea', 'Malabo', 'Africa', 1892516, 28051],
  ['232', 'ER', 'Eritrea', 'Asmara', 'Africa', 3535603, 117600],
  ['748', 'SZ', 'Eswatini', 'Mbabane', 'Africa', 1242822, 17364],
  ['231', 'ET', 'Ethiopia', 'Addis Ababa', 'Africa', 132059767, 1104300],
  ['266', 'GA', 'Gabon', 'Libreville', 'Africa', 2538952, 267668],
  ['270', 'GM', 'Gambia', 'Banjul', 'Africa', 2759988, 11295],
  ['288', 'GH', 'Ghana', 'Accra', 'Africa', 34427414, 238533],
  ['324', 'GN', 'Guinea', 'Conakry', 'Africa', 14754785, 245857],
  ['624', 'GW', 'Guinea-Bissau', 'Bissau', 'Africa', 2201352, 36125],
  ['404', 'KE', 'Kenya', 'Nairobi', 'Africa', 56432944, 580367],
  ['426', 'LS', 'Lesotho', 'Maseru', 'Africa', 2337423, 30355],
  ['430', 'LR', 'Liberia', 'Monrovia', 'Africa', 5612817, 111369],
  ['434', 'LY', 'Libya', 'Tripoli', 'Africa', 7381023, 1759540],
  ['450', 'MG', 'Madagascar', 'Antananarivo', 'Africa', 31964956, 587041],
  ['454', 'MW', 'Malawi', 'Lilongwe', 'Africa', 21655286, 118484],
  ['466', 'ML', 'Mali', 'Bamako', 'Africa', 24478595, 1240192],
  ['478', 'MR', 'Mauritania', 'Nouakchott', 'Africa', 5169395, 1030700],
  ['480', 'MU', 'Mauritius', 'Port Louis', 'Africa', 1271169, 2040],
  ['504', 'MA', 'Morocco', 'Rabat', 'Africa', 38081173, 446550],
  ['508', 'MZ', 'Mozambique', 'Maputo', 'Africa', 34631766, 801590],
  ['516', 'NA', 'Namibia', 'Windhoek', 'Africa', 3030131, 825615],
  ['562', 'NE', 'Niger', 'Niamey', 'Africa', 27032412, 1267000],
  ['566', 'NG', 'Nigeria', 'Abuja', 'Africa', 232679478, 923768],
  ['646', 'RW', 'Rwanda', 'Kigali', 'Africa', 14256567, 26338],
  ['678', 'ST', 'Sao Tome & Principe', 'Sao Tome', 'Africa', 235536, 964],
  ['686', 'SN', 'Senegal', 'Dakar', 'Africa', 18501984, 196722],
  ['690', 'SC', 'Seychelles', 'Victoria', 'Africa', 130418, 459],
  ['694', 'SL', 'Sierra Leone', 'Freetown', 'Africa', 8642022, 71740],
  ['706', 'SO', 'Somalia', 'Mogadishu', 'Africa', 19009151, 637657],
  ['710', 'ZA', 'South Africa', 'Pretoria', 'Africa', 64007187, 1221037],
  ['728', 'SS', 'South Sudan', 'Juba', 'Africa', 11943408, 619745],
  ['729', 'SD', 'Sudan', 'Khartoum', 'Africa', 50448963, 1886068],
  ['834', 'TZ', 'Tanzania', 'Dodoma', 'Africa', 68560157, 945087],
  ['768', 'TG', 'Togo', 'Lome', 'Africa', 9515236, 56785],
  ['788', 'TN', 'Tunisia', 'Tunis', 'Africa', 12277109, 163610],
  ['800', 'UG', 'Uganda', 'Kampala', 'Africa', 50015092, 241550],
  ['894', 'ZM', 'Zambia', 'Lusaka', 'Africa', 21314956, 752618],
  ['716', 'ZW', 'Zimbabwe', 'Harare', 'Africa', 16634373, 390757],

  // AMERICAS
  ['028', 'AG', 'Antigua & Barbuda', 'Saint John\'s', 'Americas', 93772, 442],
  ['032', 'AR', 'Argentina', 'Buenos Aires', 'Americas', 45696159, 2780400],
  ['044', 'BS', 'Bahamas', 'Nassau', 'Americas', 401283, 13943],
  ['052', 'BB', 'Barbados', 'Bridgetown', 'Americas', 282467, 430],
  ['084', 'BZ', 'Belize', 'Belmopan', 'Americas', 417072, 22966],
  ['068', 'BO', 'Bolivia', 'Sucre', 'Americas', 12413315, 1098581],
  ['076', 'BR', 'Brazil', 'Brasilia', 'Americas', 211998573, 8515767],
  ['124', 'CA', 'Canada', 'Ottawa', 'Americas', 41288599, 9984670],
  ['152', 'CL', 'Chile', 'Santiago', 'Americas', 19764771, 756102],
  ['170', 'CO', 'Colombia', 'Bogota', 'Americas', 52886363, 1141748],
  ['188', 'CR', 'Costa Rica', 'San Jose', 'Americas', 5129910, 51100],
  ['192', 'CU', 'Cuba', 'Havana', 'Americas', 10979783, 109884],
  ['212', 'DM', 'Dominica', 'Roseau', 'Americas', 66205, 751],
  ['214', 'DO', 'Dominican Republic', 'Santo Domingo', 'Americas', 11427557, 48671],
  ['218', 'EC', 'Ecuador', 'Quito', 'Americas', 18135478, 276841],
  ['222', 'SV', 'El Salvador', 'San Salvador', 'Americas', 6338193, 21041],
  ['308', 'GD', 'Grenada', 'Saint George\'s', 'Americas', 117207, 344],
  ['320', 'GT', 'Guatemala', 'Guatemala City', 'Americas', 18406359, 108889],
  ['328', 'GY', 'Guyana', 'Georgetown', 'Americas', 831087, 214969],
  ['332', 'HT', 'Haiti', 'Port-au-Prince', 'Americas', 11772557, 27750],
  ['340', 'HN', 'Honduras', 'Tegucigalpa', 'Americas', 10825703, 112492],
  ['388', 'JM', 'Jamaica', 'Kingston', 'Americas', 2839175, 10991],
  ['484', 'MX', 'Mexico', 'Mexico City', 'Americas', 130861007, 1964375],
  ['558', 'NI', 'Nicaragua', 'Managua', 'Americas', 6916140, 130373],
  ['591', 'PA', 'Panama', 'Panama City', 'Americas', 4515577, 75417],
  ['600', 'PY', 'Paraguay', 'Asuncion', 'Americas', 6929153, 406752],
  ['604', 'PE', 'Peru', 'Lima', 'Americas', 34217848, 1285216],
  ['659', 'KN', 'Saint Kitts & Nevis', 'Basseterre', 'Americas', 46843, 261],
  ['662', 'LC', 'Saint Lucia', 'Castries', 'Americas', 179744, 616],
  ['670', 'VC', 'Saint Vincent & the Grenadines', 'Kingstown', 'Americas', 100616, 389],
  ['740', 'SR', 'Suriname', 'Paramaribo', 'Americas', 634431, 163820],
  ['780', 'TT', 'Trinidad & Tobago', 'Port of Spain', 'Americas', 1507782, 5130],
  ['840', 'US', 'United States', 'Washington, D.C.', 'Americas', 345426571, 9833517],
  ['858', 'UY', 'Uruguay', 'Montevideo', 'Americas', 3386588, 176215],
  ['862', 'VE', 'Venezuela', 'Caracas', 'Americas', 28405543, 916445],

  // OCEANIA
  ['036', 'AU', 'Australia', 'Canberra', 'Oceania', 27196812, 7692024],
  ['242', 'FJ', 'Fiji', 'Suva', 'Oceania', 928784, 18274],
  ['296', 'KI', 'Kiribati', 'Tarawa', 'Oceania', 134518, 811],
  ['584', 'MH', 'Marshall Islands', 'Majuro', 'Oceania', 37548, 181],
  ['583', 'FM', 'Micronesia', 'Palikir', 'Oceania', 113160, 702],
  ['520', 'NR', 'Nauru', 'Yaren', 'Oceania', 11947, 21],
  ['554', 'NZ', 'New Zealand', 'Wellington', 'Oceania', 5338500, 268021],
  ['585', 'PW', 'Palau', 'Ngerulmud', 'Oceania', 17695, 459],
  ['598', 'PG', 'Papua New Guinea', 'Port Moresby', 'Oceania', 10576502, 462840],
  ['882', 'WS', 'Samoa', 'Apia', 'Oceania', 218019, 2842],
  ['090', 'SB', 'Solomon Islands', 'Honiara', 'Oceania', 819198, 28896],
  ['776', 'TO', 'Tonga', 'Nuku\'alofa', 'Oceania', 104175, 747],
  ['798', 'TV', 'Tuvalu', 'Funafuti', 'Oceania', 9646, 26],
  ['548', 'VU', 'Vanuatu', 'Port Vila', 'Oceania', 327777, 12189],
];

// Tiny scattered atolls, micro-islands, and city-states omitted from Country Shapes quiz
// (still included in Flags, Capitals Speed Match, Geo Impostor, and Weak Spots flags)
const SKIP_SHAPES_QUIZ = new Set([
  'AD', 'AG', 'BB', 'CV', 'DM', 'FM', 'GD', 'KI', 'KM', 'KN', 'LC', 'LI',
  'MC', 'MH', 'MT', 'MV', 'NR', 'PW', 'SC', 'SM', 'ST', 'TO', 'TV', 'VA', 'VC',
]);

// Complete, factually verified list of all 44 landlocked UN countries (including Caspian Sea nations)
const LANDLOCKED_ISOS = new Set([
  'AD', 'AF', 'AM', 'AT', 'AZ', 'BF', 'BI', 'BO', 'BT', 'BW', 'BY', 'CF',
  'CH', 'CZ', 'ET', 'HU', 'KG', 'KZ', 'LA', 'LI', 'LS', 'LU', 'MD', 'MK',
  'ML', 'MN', 'MW', 'NE', 'NP', 'PY', 'RS', 'RW', 'SK', 'SM', 'SS', 'SZ',
  'TD', 'TJ', 'TM', 'UG', 'UZ', 'VA', 'ZM', 'ZW',
]);

// Factually verified sovereign island nations (no continental mainland territory)
const ISLAND_ISOS = new Set([
  'AG', 'AU', 'BB', 'BH', 'BN', 'BS', 'CU', 'CV', 'CY', 'DM', 'DO', 'FJ',
  'FM', 'GB', 'GD', 'HT', 'ID', 'IE', 'IS', 'JM', 'JP', 'KI', 'KM', 'KN',
  'LC', 'LK', 'MG', 'MH', 'MT', 'MU', 'MV', 'NR', 'NZ', 'PG', 'PH', 'PW',
  'SB', 'SC', 'SG', 'ST', 'TL', 'TO', 'TT', 'TV', 'TW', 'VC', 'VU', 'WS',
]);

// Filter distant overseas territories so silhouettes show the recognizable homeland
function getMainGeometry(feature, iso2) {
  const geom = feature.geometry;
  if (!geom || geom.type !== 'MultiPolygon') return feature;

  const polygons = geom.coordinates
    .map((coords) => {
      const poly = { type: 'Polygon', coordinates: coords };
      return {
        coords,
        area: geoArea(poly),
        centroid: geoCentroid(poly),
      };
    })
    // Guard against occasional inverted tiny polygons in 10m TopoJSON (e.g. Maldives)
    .filter((p) => Number.isFinite(p.area) && p.area > 0 && p.area < Math.PI);

  if (polygons.length === 0) return feature;

  polygons.sort((a, b) => b.area - a.area);
  const main = polygons[0];

  const degLimit =
    iso2 === 'US' ? 42 :
    iso2 === 'RU' ? 85 :
    iso2 === 'CA' ? 45 :
    iso2 === 'ID' ? 32 :
    iso2 === 'CL' ? 30 :
    iso2 === 'AU' ? 25 :
    iso2 === 'MY' ? 20 :
    iso2 === 'KI' || iso2 === 'FM' ? 22 :
    iso2 === 'NZ' || iso2 === 'JP' || iso2 === 'PH' || iso2 === 'GB' || iso2 === 'DK' ? 18 :
    15;

  const radLimit = (degLimit * Math.PI) / 180;
  const kept = polygons.filter((p, idx) => {
    if (idx === 0) return true;
    const dist = geoDistance(main.centroid, p.centroid);
    return dist <= radLimit;
  });

  return {
    type: 'Feature',
    properties: feature.properties,
    geometry: {
      type: 'MultiPolygon',
      coordinates: kept.map((p) => p.coords),
    },
  };
}

// 2D Douglas-Peucker simplification in projected 200x200 pixel space
function sqSegDist(p, a, b) {
  let x = a[0];
  let y = a[1];
  let dx = b[0] - x;
  let dy = b[1] - y;
  if (dx !== 0 || dy !== 0) {
    const t = ((p[0] - x) * dx + (p[1] - y) * dy) / (dx * dx + dy * dy);
    if (t > 1) {
      x = b[0];
      y = b[1];
    } else if (t > 0) {
      x += dx * t;
      y += dy * t;
    }
  }
  dx = p[0] - x;
  dy = p[1] - y;
  return dx * dx + dy * dy;
}

function simplifyDP(points, sqTol) {
  if (points.length <= 3) return points;
  const keep = new Uint8Array(points.length);
  keep[0] = 1;
  keep[points.length - 1] = 1;

  const stack = [[0, points.length - 1]];
  while (stack.length > 0) {
    const [first, last] = stack.pop();
    let maxSq = 0;
    let index = -1;
    for (let i = first + 1; i < last; i++) {
      const sq = sqSegDist(points[i], points[first], points[last]);
      if (sq > maxSq) {
        index = i;
        maxSq = sq;
      }
    }
    if (maxSq > sqTol && index !== -1) {
      keep[index] = 1;
      stack.push([first, index], [index, last]);
    }
  }

  const out = [];
  for (let i = 0; i < points.length; i++) {
    if (keep[i]) out.push(points[i]);
  }
  return out;
}

function ringPixelArea(pts) {
  let area = 0;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    area += (pts[j][0] + pts[i][0]) * (pts[j][1] - pts[i][1]);
  }
  return Math.abs(area) * 0.5;
}

function simplifySvgPath(rawPath, tolerancePx = 0.45) {
  const sqTol = tolerancePx * tolerancePx;
  const subpaths = rawPath.split('M').filter(Boolean);
  const parsed = [];

  for (const sub of subpaths) {
    const closed = sub.endsWith('Z') || sub.endsWith('z');
    const body = closed ? sub.slice(0, -1) : sub;
    const parts = body.split('L');
    const pts = [];
    for (const part of parts) {
      const [xs, ys] = part.split(',');
      const x = Number(xs);
      const y = Number(ys);
      if (Number.isFinite(x) && Number.isFinite(y)) {
        pts.push([x, y]);
      }
    }
    if (pts.length >= 3) {
      parsed.push({ pts, area: ringPixelArea(pts), closed });
    }
  }

  if (parsed.length === 0) return rawPath.replace(/(-?\d+\.\d)\d+/g, '$1');

  parsed.sort((a, b) => b.area - a.area);
  const maxArea = parsed[0].area;
  // Drop microscopic sub-pixel specks while keeping all recognizable islands & lakes
  const minArea = Math.min(1.4, maxArea * 0.002);

  const kept = parsed.filter((r, i) => i === 0 || r.area >= minArea);

  return kept
    .map((r) => {
      const simp = simplifyDP(r.pts, sqTol);
      if (simp.length < 3) return '';
      const coords = simp.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`);
      return `M${coords.join('L')}${r.closed ? 'Z' : ''}`;
    })
    .filter(Boolean)
    .join('');
}

function buildSilhouettePath(feature, iso2) {
  const cleanFeature = getMainGeometry(feature, iso2);
  const [lon, lat] = geoCentroid(cleanFeature);
  const projection = geoAzimuthalEqualArea()
    .rotate([-lon, -lat])
    .fitExtent([[12, 12], [188, 188]], cleanFeature);

  const pathGen = geoPath(projection);
  const raw = pathGen(cleanFeature);
  if (!raw) return '';
  return simplifySvgPath(raw, 0.45);
}

function cleanFlagSvg(rawSvg, iso2) {
  const prefix = `fl-${iso2.toLowerCase()}-`;
  let svg = rawSvg
    .replace(/<\?xml[\s\S]*?\?>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\r?\n/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();

  // Namespace internal IDs so multiple flags rendered simultaneously never collide
  const ids = new Set();
  svg.replace(/\bid="([^"]+)"/g, (_, id) => {
    ids.add(id);
    return _;
  });

  for (const id of ids) {
    const safe = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    svg = svg
      .replace(new RegExp(`\\bid="${safe}"`, 'g'), `id="${prefix}${id}"`)
      .replace(new RegExp(`url\\(#${safe}\\)`, 'g'), `url(#${prefix}${id})`)
      .replace(new RegExp(`href="#${safe}"`, 'g'), `href="#${prefix}${id}"`);
  }

  // Strip hardcoded width/height on root <svg> while preserving viewBox
  svg = svg.replace(/<svg\b([^>]*)>/i, (_, attrs) => {
    let cleaned = attrs
      .replace(/\s(width|height)="[^"]*"/gi, '')
      .replace(/\sid="[^"]*"/gi, '');
    if (!/viewBox=/i.test(cleaned)) {
      cleaned += ' viewBox="0 0 640 480"';
    }
    return `<svg${cleaned} preserveAspectRatio="xMidYMid slice">`;
  });

  return svg;
}

// Pure-Node PNG generator for crisp PWA icons (192x192 & 512x512) without native binaries
function createPngIcon(size) {
  const width = size;
  const height = size;
  const raw = Buffer.alloc((width * 4 + 1) * height);

  const cx = width / 2;
  const cy = height / 2;
  const rOuter = width * 0.285;
  const stroke = width * 0.044;
  const rxInner = width * 0.135;

  for (let y = 0; y < height; y++) {
    const rowStart = y * (width * 4 + 1);
    raw[rowStart] = 0; // filter type None
    for (let x = 0; x < width; x++) {
      const idx = rowStart + 1 + x * 4;
      const t = (x + y) / (width + height);

      // Sleek Bento Indigo -> Cyan diagonal gradient
      let r = Math.round(79 * (1 - t) + 8 * t);
      let g = Math.round(70 * (1 - t) + 145 * t);
      let b = Math.round(229 * (1 - t) + 178 * t);
      const a = 255;

      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.hypot(dx, dy);

      // Globe outer circle
      const onOuter = Math.abs(dist - rOuter) <= stroke * 0.52;
      // Equator line
      const onEquator = dist <= rOuter && Math.abs(dy) <= stroke * 0.42;
      // Meridian ellipse
      const ellDist = Math.abs(Math.hypot(dx / rxInner, dy / rOuter) - 1);
      const onMeridian = dist <= rOuter && ellDist * rxInner <= stroke * 0.45;
      // Latitude arcs
      const latOffset = rOuter * 0.48;
      const onLatTop = dist <= rOuter && Math.abs(dy + latOffset - (dx * dx) / (rOuter * 5.5)) <= stroke * 0.36;
      const onLatBot = dist <= rOuter && Math.abs(dy - latOffset + (dx * dx) / (rOuter * 5.5)) <= stroke * 0.36;

      if (onOuter || onEquator || onMeridian || onLatTop || onLatBot) {
        r = 248;
        g = 250;
        b = 252;
      }

      // Emerald GPS pin dot at top-right of globe
      const px = cx + rOuter * 0.68;
      const py = cy - rOuter * 0.68;
      const pDist = Math.hypot(x - px, y - py);
      if (pDist <= width * 0.068) {
        if (pDist <= width * 0.044) {
          r = 52; g = 211; b = 153; // emerald-400
        } else {
          r = 255; g = 255; b = 255;
        }
      }

      raw[idx] = r;
      raw[idx + 1] = g;
      raw[idx + 2] = b;
      raw[idx + 3] = a;
    }
  }

  function crc32(buf) {
    let crc = 0xffffffff;
    for (let i = 0; i < buf.length; i++) {
      crc ^= buf[i];
      for (let j = 0; j < 8; j++) {
        crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
      }
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function chunk(type, data) {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const typeBuf = Buffer.from(type, 'ascii');
    const crcBuf = Buffer.alloc(4);
    crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
    return Buffer.concat([len, typeBuf, data, crcBuf]);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function main() {
  const atlas50Path = path.join(ROOT, 'node_modules', 'world-atlas', 'countries-50m.json');
  const atlas10Path = path.join(ROOT, 'node_modules', 'world-atlas', 'countries-10m.json');
  const flagsDir = path.join(ROOT, 'node_modules', 'flag-icons', 'flags', '4x3');

  const world50 = JSON.parse(fs.readFileSync(atlas50Path, 'utf8'));
  const geo50 = topojson.feature(world50, world50.objects.countries);

  const world10 = JSON.parse(fs.readFileSync(atlas10Path, 'utf8'));
  const geo10 = topojson.feature(world10, world10.objects.countries);

  const indexByLargestArea = (features) => {
    const map = new Map();
    for (const f of features) {
      if (f.id == null) continue;
      const key = String(f.id).padStart(3, '0');
      const existing = map.get(key);
      if (!existing || geoArea(f) > geoArea(existing)) {
        map.set(key, f);
      }
    }
    return map;
  };

  const feature50ById = indexByLargestArea(geo50.features);
  const feature10ById = indexByLargestArea(geo10.features);

  const countries = [];
  const skipped = [];

  for (const [id, iso2, name, capital, continent, population, area_km2] of RAW_COUNTRIES) {
    // Use 10m Natural Earth detail for smaller countries (< 80,000 km²) and 50m for larger nations
    const prefer10m = area_km2 < 80000;
    const feature =
      (prefer10m ? feature10ById.get(id) : feature50ById.get(id)) ||
      feature50ById.get(id) ||
      feature10ById.get(id);
    const flagPath = path.join(flagsDir, `${iso2.toLowerCase()}.svg`);

    if (!feature) {
      skipped.push(`${iso2} (${name}): missing topojson id ${id}`);
      continue;
    }
    if (!fs.existsSync(flagPath)) {
      skipped.push(`${iso2} (${name}): missing flag svg`);
      continue;
    }

    const cleanFeat = getMainGeometry(feature, iso2);
    const [cLon, cLat] = geoCentroid(cleanFeat);
    const silhouettePath = buildSilhouettePath(feature, iso2);
    const flagSvg = cleanFlagSvg(fs.readFileSync(flagPath, 'utf8'), iso2);

    if (!silhouettePath || !flagSvg) {
      skipped.push(`${iso2} (${name}): empty svg output`);
      continue;
    }

    countries.push({
      iso2,
      name,
      capital,
      continent,
      population,
      area_km2,
      lat: Math.round(cLat * 100) / 100,
      lon: Math.round(cLon * 100) / 100,
      landlocked: LANDLOCKED_ISOS.has(iso2),
      isIsland: ISLAND_ISOS.has(iso2),
      shapeQuiz: !SKIP_SHAPES_QUIZ.has(iso2),
      flagSvg,
      silhouettePath,
    });
  }

  // Sort alphabetically by name for clean deterministic output
  countries.sort((a, b) => a.name.localeCompare(b.name));

  const outDir = path.join(ROOT, 'src', 'data');
  fs.mkdirSync(outDir, { recursive: true });
  const outFile = path.join(outDir, 'countries.json');
  fs.writeFileSync(outFile, JSON.stringify(countries), 'utf8');

  // --- Generate Border Hop offline dataset (src/data/borderData.json) ---
  // Computes exact homeland land-border adjacency & compact [lon, lat] polygons from Natural Earth 50m.
  const idToIso = new Map();
  const isoToContinent = new Map();
  for (const [id, iso2, , , continent] of RAW_COUNTRIES) {
    idToIso.set(id, iso2);
    isoToContinent.set(iso2, continent);
  }

  // Filter geometries to largest feature per numeric ID (excluding tiny microstates invisible on regional maps)
  const EXCLUDE_BORDER_HOP = new Set(['AD', 'LI', 'MC', 'SM', 'VA']);
  const rawGeoms50 = world50.objects.countries.geometries;
  const bestGeomIdxById = new Map();
  for (let i = 0; i < rawGeoms50.length; i++) {
    const geom = rawGeoms50[i];
    if (geom.id == null) continue;
    const id = String(geom.id).padStart(3, '0');
    if (!idToIso.has(id) || EXCLUDE_BORDER_HOP.has(idToIso.get(id))) continue;
    const feat = geo50.features[i];
    const area = geoArea(feat);
    const prev = bestGeomIdxById.get(id);
    if (!prev || area > prev.area) {
      bestGeomIdxById.set(id, { idx: i, area });
    }
  }

  const idxToIso = new Map();
  for (const [id, info] of bestGeomIdxById) {
    idxToIso.set(info.idx, idToIso.get(id));
  }

  const rawNeighbors = topojson.neighbors(rawGeoms50);

  // Extract main homeland lon/lat polygons + centroids for distance sanity check
  // (removes overseas-territory phantom borders like France <-> Brazil/Suriname)
  const borderCountries = {};
  const homelandCentroids = new Map();

  const simplifyLonLatRing = (ring, tolDeg = 0.14) => {
    const sqTol = tolDeg * tolDeg;
    const kept = [ring[0]];
    for (let i = 1; i < ring.length - 1; i++) {
      const prev = kept[kept.length - 1];
      const dx = ring[i][0] - prev[0];
      const dy = ring[i][1] - prev[1];
      if (dx * dx + dy * dy >= sqTol) {
        kept.push(ring[i]);
      }
    }
    kept.push(ring[ring.length - 1]);
    return kept.map(([lon, lat]) => [
      Math.round(lon * 20) / 20,
      Math.round(lat * 20) / 20,
    ]);
  };

  for (const [id, info] of bestGeomIdxById) {
    const iso2 = idToIso.get(id);
    const feat = geo50.features[info.idx];
    const clean = getMainGeometry(feat, iso2);
    const centroid = geoCentroid(clean);
    homelandCentroids.set(iso2, centroid);

    const polys =
      clean.geometry.type === 'Polygon'
        ? [clean.geometry.coordinates]
        : clean.geometry.coordinates;

    // Keep largest rings (outer rings only) so regional maps stay ultra-crisp & tiny
    const polyAreas = polys
      .map((rings) => ({
        outer: rings[0],
        area: geoArea({ type: 'Polygon', coordinates: [rings[0]] }),
      }))
      .sort((a, b) => b.area - a.area);

    const maxA = polyAreas[0]?.area || 0;
    const keptRings = polyAreas
      .filter((p, idx) => idx === 0 || p.area >= maxA * 0.015)
      .slice(0, 6)
      .map((p) => simplifyLonLatRing(p.outer, maxA < 0.002 ? 0.05 : 0.14))
      .filter((r) => r.length >= 4);

    borderCountries[iso2] = {
      c: [Math.round(centroid[0] * 100) / 100, Math.round(centroid[1] * 100) / 100],
      rings: keptRings,
      neighbors: [],
    };
  }

  // Known overseas-territory non-homeland edges to exclude
  const EXCLUDE_EDGES = new Set([
    'BR-FR', 'FR-SR', 'ES-MA', 'GB-ES', 'NL-FR', 'CY-GB',
  ]);

  const edgeKey = (a, b) => (a < b ? `${a}-${b}` : `${b}-${a}`);

  for (const [idx, isoA] of idxToIso) {
    const nbrIndices = rawNeighbors[idx] || [];
    for (const nIdx of nbrIndices) {
      const isoB = idxToIso.get(nIdx);
      if (!isoB || isoA === isoB) continue;
      if (EXCLUDE_EDGES.has(edgeKey(isoA, isoB))) continue;

      // Also guard against any overseas territory > 45 deg away (except Russia spanning Eurasia)
      const distDeg = (geoDistance(homelandCentroids.get(isoA), homelandCentroids.get(isoB)) * 180) / Math.PI;
      if (isoA !== 'RU' && isoB !== 'RU' && distDeg > 40) continue;

      if (!borderCountries[isoA].neighbors.includes(isoB)) {
        borderCountries[isoA].neighbors.push(isoB);
      }
      if (!borderCountries[isoB].neighbors.includes(isoA)) {
        borderCountries[isoB].neighbors.push(isoA);
      }
    }
  }

  // Sort neighbor lists deterministically & drop pure island nations (0 land borders)
  const finalBorders = {};
  let edgeCount = 0;
  for (const [iso2, entry] of Object.entries(borderCountries)) {
    if (entry.neighbors.length === 0) continue;
    entry.neighbors.sort();
    edgeCount += entry.neighbors.length;
    finalBorders[iso2] = entry;
  }

  const borderFile = path.join(outDir, 'borderData.json');
  fs.writeFileSync(borderFile, JSON.stringify(finalBorders), 'utf8');
  const borderSizeKb = (fs.statSync(borderFile).size / 1024).toFixed(1);
  console.log(
    `Generated Border Hop data: ${Object.keys(finalBorders).length} connected countries, ${edgeCount / 2} land borders -> src/data/borderData.json (${borderSizeKb} KB)`
  );

  // Generate PNG icons for Android Chrome PWA installability
  const pubDir = path.join(ROOT, 'public');
  fs.mkdirSync(pubDir, { recursive: true });
  fs.writeFileSync(path.join(pubDir, 'icon-192.png'), createPngIcon(192));
  fs.writeFileSync(path.join(pubDir, 'icon-512.png'), createPngIcon(512));

  const byContinent = countries.reduce((acc, c) => {
    acc[c.continent] = (acc[c.continent] || 0) + 1;
    return acc;
  }, {});

  const sizeKb = (fs.statSync(outFile).size / 1024).toFixed(1);
  console.log(`Generated ${countries.length} countries -> src/data/countries.json (${sizeKb} KB)`);
  console.log('Counts by continent:', byContinent);
  if (skipped.length > 0) {
    console.warn('Skipped:', skipped);
  }
}

main();
