import borderData from '../data/borderData.json' with { type: 'json' };
import {
  filterByContinent,
  formatArea,
  formatPopulation,
  randomInt,
  shuffle,
} from '../data/countryMeta.js';
import { haversineKm } from './borderGraph.js';

// Countries whose territory straddles the Equator (excluded from hemisphere puzzles)
const EQUATOR_STRADDLERS = new Set([
  'EC', 'CO', 'BR', 'ST', 'GA', 'CG', 'CD', 'UG', 'KE', 'SO', 'MV', 'ID', 'KI',
]);

// Narrow/tricky-coastline nations for stealthy coastal impostors among landlocked countries
const TRICKY_COASTAL = new Set([
  'SI', 'BA', 'BE', 'JO', 'IQ', 'BG', 'RO', 'ME', 'AL', 'TG', 'BJ', 'CG',
  'CM', 'KH', 'GE', 'GM', 'UY', 'GT', 'SV', 'HN', 'NI', 'BZ', 'SR', 'GY',
]);

// Curated UN Subregions (for sneaky same-continent adjacent-subregion puzzles)
const SUBREGIONS = [
  { name: 'Northern Europe', continent: 'Europe', isos: ['NO', 'SE', 'FI', 'DK', 'IS', 'EE', 'LV', 'LT', 'IE', 'GB'] },
  { name: 'Western Europe', continent: 'Europe', isos: ['FR', 'DE', 'NL', 'BE', 'LU', 'CH', 'AT', 'LI', 'MC'] },
  { name: 'Southern Europe', continent: 'Europe', isos: ['ES', 'PT', 'IT', 'GR', 'HR', 'SI', 'BA', 'RS', 'ME', 'AL', 'MK', 'MT', 'AD', 'SM', 'VA'] },
  { name: 'Eastern Europe', continent: 'Europe', isos: ['PL', 'CZ', 'SK', 'HU', 'RO', 'BG', 'UA', 'BY', 'MD', 'RU'] },
  { name: 'East Asia', continent: 'Asia', isos: ['CN', 'JP', 'KR', 'KP', 'MN', 'TW'] },
  { name: 'Southeast Asia', continent: 'Asia', isos: ['TH', 'VN', 'MY', 'SG', 'ID', 'PH', 'MM', 'KH', 'LA', 'BN', 'TL'] },
  { name: 'South Asia', continent: 'Asia', isos: ['IN', 'PK', 'BD', 'LK', 'NP', 'BT', 'MV', 'AF'] },
  { name: 'Central Asia', continent: 'Asia', isos: ['KZ', 'UZ', 'TM', 'KG', 'TJ'] },
  { name: 'the Middle East', continent: 'Asia', isos: ['TR', 'IR', 'IQ', 'SY', 'JO', 'LB', 'IL', 'SA', 'YE', 'OM', 'AE', 'QA', 'BH', 'KW'] },
  { name: 'North Africa', continent: 'Africa', isos: ['MA', 'DZ', 'TN', 'LY', 'EG', 'SD'] },
  { name: 'West Africa', continent: 'Africa', isos: ['SN', 'GM', 'GW', 'GN', 'SL', 'LR', 'CI', 'GH', 'TG', 'BJ', 'NG', 'NE', 'BF', 'ML', 'MR', 'CV'] },
  { name: 'East Africa', continent: 'Africa', isos: ['ET', 'ER', 'DJ', 'SO', 'KE', 'UG', 'TZ', 'RW', 'BI', 'SS', 'MG', 'MU', 'SC', 'KM', 'MW', 'ZM', 'ZW', 'MZ'] },
  { name: 'Central Africa', continent: 'Africa', isos: ['CM', 'CF', 'TD', 'CG', 'CD', 'GA', 'GQ', 'AO', 'ST'] },
  { name: 'Southern Africa', continent: 'Africa', isos: ['ZA', 'NA', 'BW', 'LS', 'SZ'] },
  { name: 'South America', continent: 'Americas', isos: ['AR', 'BO', 'BR', 'CL', 'CO', 'EC', 'GY', 'PY', 'PE', 'SR', 'UY', 'VE'] },
  { name: 'Central America', continent: 'Americas', isos: ['BZ', 'CR', 'SV', 'GT', 'HN', 'NI', 'PA'] },
  { name: 'the Caribbean', continent: 'Americas', isos: ['AG', 'BS', 'BB', 'CU', 'DM', 'DO', 'GD', 'HT', 'JM', 'KN', 'LC', 'VC', 'TT'] },
];

// Iconic Seas & Oceans (with sneaky non-touching same-continent neighbors)
const WATER_BODIES = [
  {
    name: 'the Mediterranean Sea',
    continents: ['Europe', 'Africa', 'Asia'],
    isos: ['ES', 'FR', 'MC', 'IT', 'SI', 'HR', 'BA', 'ME', 'AL', 'GR', 'TR', 'CY', 'SY', 'LB', 'IL', 'EG', 'LY', 'TN', 'DZ', 'MA', 'MT'],
  },
  {
    name: 'the Baltic Sea',
    continents: ['Europe'],
    isos: ['SE', 'FI', 'RU', 'EE', 'LV', 'LT', 'PL', 'DE', 'DK'],
  },
  {
    name: 'the Red Sea',
    continents: ['Africa', 'Asia'],
    isos: ['EG', 'SD', 'ER', 'DJ', 'YE', 'SA', 'JO', 'IL'],
  },
  {
    name: 'the Caribbean Sea',
    continents: ['Americas'],
    isos: ['CU', 'JM', 'HT', 'DO', 'AG', 'DM', 'LC', 'VC', 'GD', 'TT', 'BB', 'KN', 'BZ', 'GT', 'HN', 'NI', 'CR', 'PA', 'CO', 'VE', 'MX'],
  },
  {
    name: 'the Indian Ocean',
    continents: ['Africa', 'Asia', 'Oceania'],
    isos: ['ZA', 'MZ', 'TZ', 'KE', 'SO', 'MG', 'MU', 'SC', 'KM', 'YE', 'OM', 'IR', 'PK', 'IN', 'LK', 'MV', 'BD', 'MM', 'TH', 'MY', 'ID', 'TL', 'AU', 'SG'],
  },
  {
    name: 'the Pacific Ocean',
    continents: ['Asia', 'Americas', 'Oceania'],
    isos: ['RU', 'JP', 'KR', 'CN', 'TW', 'PH', 'ID', 'PG', 'AU', 'NZ', 'FJ', 'WS', 'TO', 'VU', 'SB', 'KI', 'MH', 'FM', 'PW', 'NR', 'TV', 'CA', 'US', 'MX', 'GT', 'SV', 'HN', 'NI', 'CR', 'PA', 'CO', 'EC', 'PE', 'CL'],
  },
];

// Major International Rivers
const RIVERS = [
  { name: 'the Danube', continent: 'Europe', isos: ['DE', 'AT', 'SK', 'HU', 'HR', 'RS', 'RO', 'BG', 'MD', 'UA'] },
  { name: 'the Nile Basin', continent: 'Africa', isos: ['EG', 'SD', 'SS', 'ET', 'ER', 'UG', 'KE', 'TZ', 'RW', 'BI', 'CD'] },
  { name: 'the Niger Basin', continent: 'Africa', isos: ['GN', 'ML', 'NE', 'BJ', 'NG', 'BF', 'CI', 'CM', 'TD'] },
  { name: 'the Mekong', continent: 'Asia', isos: ['CN', 'MM', 'LA', 'TH', 'KH', 'VN'] },
  { name: 'the Amazon Basin', continent: 'Americas', isos: ['BR', 'PE', 'CO', 'BO', 'EC', 'VE', 'GY', 'SR'] },
];

// All 27 European Union member states
const EU_MEMBERS = new Set([
  'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU',
  'IE', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE',
]);

// Eurozone (€) countries (all 21 EU Eurozone members incl. Bulgaria as of Jan 2026 + microstate users)
const EUROZONE = new Set([
  'AT', 'BE', 'BG', 'HR', 'CY', 'EE', 'FI', 'FR', 'DE', 'GR', 'IE', 'IT', 'LV', 'LT',
  'LU', 'MT', 'NL', 'PT', 'SK', 'SI', 'ES', 'AD', 'MC', 'SM', 'VA',
]);

// Left-hand traffic countries (verified)
const LEFT_HAND_TRAFFIC = new Set([
  'GB', 'IE', 'CY', 'MT', 'JP', 'IN', 'PK', 'BD', 'LK', 'NP', 'BT', 'TH', 'MY',
  'SG', 'ID', 'BN', 'TL', 'AU', 'NZ', 'PG', 'FJ', 'SB', 'WS', 'TO', 'KI', 'NR',
  'TV', 'ZA', 'KE', 'TZ', 'UG', 'ZM', 'ZW', 'BW', 'NA', 'MW', 'MZ', 'LS', 'SZ',
  'MU', 'SC', 'JM', 'BS', 'BB', 'TT', 'AG', 'DM', 'GD', 'KN', 'LC', 'VC', 'GY', 'SR',
]);

// Countries whose capital is definitely NOT their largest city
const CAPITAL_NOT_LARGEST = new Set([
  'AU', 'BR', 'CA', 'CN', 'IN', 'US', 'TR', 'CH', 'NZ', 'ZA', 'PK', 'NG', 'MA',
  'VN', 'MM', 'KZ', 'AE', 'EC', 'BO', 'TZ', 'CM', 'CI', 'BJ', 'MW', 'BZ', 'LI',
  'FM', 'PW',
]);

// Countries whose capital IS indisputably their largest city
const CAPITAL_IS_LARGEST = new Set([
  'FR', 'GB', 'DE', 'JP', 'KR', 'MX', 'AR', 'EG', 'TH', 'ID', 'PE', 'CO', 'CL',
  'ES', 'IT', 'PL', 'UA', 'RU', 'KE', 'ET', 'GR', 'SE', 'NO', 'AT', 'CZ', 'HU',
  'RO', 'PT', 'IE', 'FI', 'DK', 'NL', 'BE', 'IR', 'IQ', 'SA', 'BD', 'MY', 'SG',
  'CU', 'VE', 'UY', 'PY', 'DZ', 'TN', 'GH', 'SN', 'AO', 'UG', 'RS', 'BG', 'HR',
  'SI', 'SK', 'LT', 'LV', 'EE', 'IS', 'AL', 'MK', 'BA', 'ME', 'MD', 'BY', 'AZ',
  'GE', 'AM', 'UZ', 'KG', 'TJ', 'TM', 'MN', 'KH', 'LA', 'AF', 'JO', 'LB', 'SY',
  'KW', 'QA', 'OM', 'BH', 'PA', 'CR', 'GT', 'HN', 'NI', 'SV', 'DO', 'HT', 'JM',
  'FJ', 'PG', 'WS', 'TO', 'VU', 'SB',
]);

function rankClosestTo(origin, list) {
  const oCoord = [origin.lon, origin.lat];
  return list
    .map((c) => ({ c, d: haversineKm(oCoord, [c.lon, c.lat]) }))
    .sort((a, b) => a.d - b.d)
    .map((x) => x.c);
}

/**
 * Generates one high-difficulty Geo Impostor ("Odd One Out") question with `choiceCount` (4 or 6) options
 * across 13 distinct geography categories, always choosing a geographically plausible sneaky impostor.
 */
export function generateImpostorQuestion(countries, continent, choiceCount = 4, usedKeys = new Set()) {
  const groupSize = choiceCount - 1;
  const pool = filterByContinent(countries, continent);
  const byIso = new Map(countries.map((c) => [c.iso2, c]));

  // 1. BORDERS — "X border [Anchor] · Tap the impostor"
  const tryBorderImpostor = () => {
    const anchors = shuffle(
      pool.filter((c) => (borderData[c.iso2]?.neighbors?.length || 0) >= groupSize)
    );
    for (const anchor of anchors) {
      const nbrIsos = borderData[anchor.iso2].neighbors.filter((iso) => byIso.has(iso));
      if (nbrIsos.length < groupSize) continue;
      const nbrSet = new Set(nbrIsos);
      const key = `border-${anchor.iso2}-${groupSize}`;
      if (usedKeys.has(key)) continue;

      const sameContNonNbrs = rankClosestTo(
        anchor,
        countries.filter(
          (c) => c.continent === anchor.continent && c.iso2 !== anchor.iso2 && !nbrSet.has(c.iso2)
        )
      );
      if (sameContNonNbrs.length === 0) continue;

      const impostor = shuffle(sameContNonNbrs.slice(0, Math.min(4, sameContNonNbrs.length)))[0];
      const group = shuffle(nbrIsos).slice(0, groupSize).map((iso) => byIso.get(iso));

      usedKeys.add(key);
      return {
        tag: 'BORDERS',
        prompt: `${groupSize} border ${anchor.name} · Tap the impostor`,
        impostor,
        options: shuffle([...group, impostor]),
        fact: `${impostor.name} does not share a land border with ${anchor.name}.`,
      };
    }
    return null;
  };

  // 2. COASTLINE — "X are landlocked · Tap the coastal one"
  const tryCoastalAmongLandlocked = () => {
    const targetConts =
      continent === 'All' ? shuffle(['Europe', 'Asia', 'Africa']) : [continent];
    for (const cont of targetConts) {
      const landlocked = countries.filter((c) => c.continent === cont && c.landlocked);
      const coastalMainland = countries.filter(
        (c) => c.continent === cont && !c.landlocked && !c.isIsland
      );
      if (landlocked.length < groupSize || coastalMainland.length < 1) continue;

      const seed = shuffle(landlocked)[0];
      const nearLandlocked = rankClosestTo(
        seed,
        landlocked.filter((c) => c.iso2 !== seed.iso2)
      );
      const group = [
        seed,
        ...shuffle(nearLandlocked.slice(0, Math.min(nearLandlocked.length, groupSize + 2))).slice(
          0,
          groupSize - 1
        ),
      ];
      if (group.length < groupSize) continue;

      const rankedCoastal = rankClosestTo(seed, coastalMainland);
      const closeSlice = rankedCoastal.slice(0, Math.min(6, rankedCoastal.length));
      const trickyClose = closeSlice.filter((c) => TRICKY_COASTAL.has(c.iso2));
      const impostor = shuffle(trickyClose.length > 0 ? trickyClose : closeSlice)[0];

      const key = `coastal-${cont}-${impostor.iso2}`;
      if (usedKeys.has(key)) continue;
      usedKeys.add(key);

      return {
        tag: 'COASTLINE',
        prompt: `${groupSize} are landlocked · Tap the coastal one`,
        impostor,
        options: shuffle([...group, impostor]),
        fact: `${impostor.name} has ocean access — all ${groupSize} others in ${cont} are landlocked.`,
      };
    }
    return null;
  };

  // 3. LANDLOCKED — "X are coastal · Tap the landlocked one"
  const tryLandlockedAmongCoastal = () => {
    const targetConts =
      continent === 'All' ? shuffle(['Europe', 'Asia', 'Africa', 'Americas']) : [continent];
    for (const cont of targetConts) {
      const landlocked = shuffle(countries.filter((c) => c.continent === cont && c.landlocked));
      const coastalMainland = countries.filter(
        (c) => c.continent === cont && !c.landlocked && !c.isIsland
      );
      if (landlocked.length === 0 || coastalMainland.length < groupSize) continue;

      for (const impostor of landlocked) {
        const key = `landlocked-${cont}-${impostor.iso2}`;
        if (usedKeys.has(key)) continue;

        const nearCoastal = rankClosestTo(impostor, coastalMainland);
        const group = shuffle(
          nearCoastal.slice(0, Math.min(nearCoastal.length, groupSize + 4))
        ).slice(0, groupSize);
        if (group.length < groupSize) continue;

        usedKeys.add(key);
        return {
          tag: 'LANDLOCKED',
          prompt: `${groupSize} are coastal · Tap the landlocked one`,
          impostor,
          options: shuffle([...group, impostor]),
          fact: `${impostor.name} is completely landlocked — all ${groupSize} others have sea coastlines.`,
        };
      }
    }
    return null;
  };

  // 4. ISLANDS — "X are island nations · Tap the mainland country"
  const tryMainlandAmongIslands = () => {
    const targetConts =
      continent === 'All' ? shuffle(['Europe', 'Asia', 'Africa', 'Americas']) : [continent];
    for (const cont of targetConts) {
      const islands = countries.filter((c) => c.continent === cont && c.isIsland);
      const mainlandCoastal = countries.filter(
        (c) => c.continent === cont && !c.isIsland && !c.landlocked
      );
      if (islands.length < groupSize || mainlandCoastal.length === 0) continue;

      const group = shuffle(islands).slice(0, groupSize);
      const nearMainland = rankClosestTo(group[0], mainlandCoastal);
      const impostor = shuffle(nearMainland.slice(0, Math.min(5, nearMainland.length)))[0];

      const key = `island-${cont}-${impostor.iso2}`;
      if (usedKeys.has(key)) continue;
      usedKeys.add(key);

      return {
        tag: 'ISLANDS',
        prompt: `${groupSize} are island nations · Tap the mainland country`,
        impostor,
        options: shuffle([...group, impostor]),
        fact: `${impostor.name} sits on the ${cont} mainland — all ${groupSize} others are pure island nations.`,
      };
    }
    return null;
  };

  // 5. SUBREGION — "X are in [Subregion] · Tap the impostor" (same-continent closest neighbor!)
  const trySubregionImpostor = () => {
    const eligible = shuffle(
      SUBREGIONS.filter((s) => continent === 'All' || s.continent === continent)
    );
    for (const sub of eligible) {
      const members = sub.isos.map((iso) => byIso.get(iso)).filter(Boolean);
      if (members.length < groupSize) continue;
      const memberSet = new Set(sub.isos);
      const seed = shuffle(members)[0];

      const sameContOutside = rankClosestTo(
        seed,
        countries.filter((c) => c.continent === sub.continent && !memberSet.has(c.iso2))
      );
      if (sameContOutside.length === 0) continue;

      const impostor = shuffle(sameContOutside.slice(0, Math.min(5, sameContOutside.length)))[0];
      const key = `sub-${sub.name}-${impostor.iso2}`;
      if (usedKeys.has(key)) continue;

      const group = shuffle(members).slice(0, groupSize);
      usedKeys.add(key);
      return {
        tag: 'SUBREGION',
        prompt: `${groupSize} are in ${sub.name} · Tap the impostor`,
        impostor,
        options: shuffle([...group, impostor]),
        fact: `${impostor.name} is outside ${sub.name} — the other ${groupSize} all belong to ${sub.name}.`,
      };
    }
    return null;
  };

  // 6. WATER BODY — "X border [Mediterranean / Baltic / Red / Caribbean / Indian / Pacific] · Tap the impostor"
  const tryWaterBodyImpostor = () => {
    const eligible = shuffle(
      WATER_BODIES.filter((wb) => continent === 'All' || wb.continents.includes(continent))
    );
    for (const wb of eligible) {
      const wbSet = new Set(wb.isos);
      const members = pool.filter((c) => wbSet.has(c.iso2));
      if (members.length < groupSize) continue;

      const group = shuffle(members).slice(0, groupSize);
      const seed = group[0];

      const outsidePool = rankClosestTo(
        seed,
        countries.filter(
          (c) =>
            !wbSet.has(c.iso2) &&
            (continent === 'All' ? wb.continents.includes(c.continent) : c.continent === continent)
        )
      );
      if (outsidePool.length === 0) continue;

      const impostor = shuffle(outsidePool.slice(0, Math.min(5, outsidePool.length)))[0];
      const key = `water-${wb.name}-${impostor.iso2}`;
      if (usedKeys.has(key)) continue;

      usedKeys.add(key);
      return {
        tag: 'SEAS & OCEANS',
        prompt: `${groupSize} border ${wb.name} · Tap the impostor`,
        impostor,
        options: shuffle([...group, impostor]),
        fact: `${impostor.name} does not touch ${wb.name} — all ${groupSize} others have coastlines on it.`,
      };
    }
    return null;
  };

  // 7. MAJOR RIVERS — "X lie in [the Danube / Nile / Mekong / Niger / Amazon] · Tap the impostor"
  const tryRiverImpostor = () => {
    const eligible = shuffle(
      RIVERS.filter((r) => continent === 'All' || r.continent === continent)
    );
    for (const river of eligible) {
      const rSet = new Set(river.isos);
      const members = river.isos.map((iso) => byIso.get(iso)).filter(Boolean);
      if (members.length < groupSize) continue;

      const group = shuffle(members).slice(0, groupSize);
      const outside = rankClosestTo(
        group[0],
        countries.filter((c) => c.continent === river.continent && !rSet.has(c.iso2))
      );
      if (outside.length === 0) continue;

      const impostor = shuffle(outside.slice(0, Math.min(5, outside.length)))[0];
      const key = `river-${river.name}-${impostor.iso2}`;
      if (usedKeys.has(key)) continue;

      usedKeys.add(key);
      return {
        tag: 'RIVERS',
        prompt: `${groupSize} lie in ${river.name} · Tap the impostor`,
        impostor,
        options: shuffle([...group, impostor]),
        fact: `${impostor.name} is outside ${river.name} — the other ${groupSize} are all part of it.`,
      };
    }
    return null;
  };

  // 8. EUROPEAN UNION — "X are EU members · Tap the non-EU country" (or vice versa!)
  const tryEuImpostor = () => {
    if (continent !== 'All' && continent !== 'Europe') return null;
    const euro = countries.filter((c) => c.continent === 'Europe');
    const inEu = euro.filter((c) => EU_MEMBERS.has(c.iso2));
    const nonEu = euro.filter((c) => !EU_MEMBERS.has(c.iso2) && c.iso2 !== 'RU');

    const askNonEu = randomInt(2) === 0;
    if (askNonEu && inEu.length >= groupSize && nonEu.length >= 1) {
      const impostor = shuffle(nonEu)[0];
      const key = `eu-non-${impostor.iso2}`;
      if (usedKeys.has(key)) return null;
      const nearEu = rankClosestTo(impostor, inEu);
      const group = shuffle(nearEu.slice(0, Math.min(nearEu.length, groupSize + 4))).slice(0, groupSize);
      usedKeys.add(key);
      return {
        tag: 'EU BLOC',
        prompt: `${groupSize} are EU members · Tap the non-EU country`,
        impostor,
        options: shuffle([...group, impostor]),
        fact: `${impostor.name} is NOT in the European Union — all ${groupSize} others are EU member states.`,
      };
    }

    if (nonEu.length >= groupSize && inEu.length >= 1) {
      const impostor = shuffle(inEu)[0];
      const key = `eu-in-${impostor.iso2}`;
      if (usedKeys.has(key)) return null;
      const nearNonEu = rankClosestTo(impostor, nonEu);
      const group = shuffle(nearNonEu.slice(0, Math.min(nearNonEu.length, groupSize + 4))).slice(0, groupSize);
      usedKeys.add(key);
      return {
        tag: 'EU BLOC',
        prompt: `${groupSize} are outside the EU · Tap the EU member`,
        impostor,
        options: shuffle([...group, impostor]),
        fact: `${impostor.name} IS a European Union member — all ${groupSize} others are outside the EU.`,
      };
    }
    return null;
  };

  // 9. EUROZONE (€) — "X use the Euro (€) · Tap the one with its own currency"
  const tryEurozoneImpostor = () => {
    if (continent !== 'All' && continent !== 'Europe') return null;
    const euro = countries.filter((c) => c.continent === 'Europe');
    const usesEuro = euro.filter((c) => EUROZONE.has(c.iso2));
    // Prefer EU members that do NOT use the Euro (Sweden, Denmark, Poland, Czechia, Hungary, Romania, Bulgaria) for maximum trickiness!
    const trickyNonEuro = euro.filter((c) => EU_MEMBERS.has(c.iso2) && !EUROZONE.has(c.iso2));
    const otherNonEuro = euro.filter((c) => !EUROZONE.has(c.iso2) && c.iso2 !== 'RU');
    const impostorPool = trickyNonEuro.length > 0 && randomInt(3) !== 0 ? trickyNonEuro : otherNonEuro;

    if (usesEuro.length < groupSize || impostorPool.length === 0) return null;
    const impostor = shuffle(impostorPool)[0];
    const key = `euro-${impostor.iso2}`;
    if (usedKeys.has(key)) return null;

    const nearEuro = rankClosestTo(impostor, usesEuro);
    const group = shuffle(nearEuro.slice(0, Math.min(nearEuro.length, groupSize + 4))).slice(0, groupSize);
    usedKeys.add(key);
    return {
      tag: 'CURRENCY',
      prompt: `${groupSize} use the Euro (€) · Tap the impostor`,
      impostor,
      options: shuffle([...group, impostor]),
      fact: `${impostor.name} uses its own national currency — all ${groupSize} others use the Euro (€).`,
    };
  };

  // 10. DRIVING SIDE — Left-hand vs Right-hand traffic in the SAME continent!
  const tryDrivingSideImpostor = () => {
    const targetConts =
      continent === 'All' ? shuffle(['Europe', 'Asia', 'Africa', 'Americas']) : [continent];
    for (const cont of targetConts) {
      const left = countries.filter((c) => c.continent === cont && LEFT_HAND_TRAFFIC.has(c.iso2));
      const right = countries.filter((c) => c.continent === cont && !LEFT_HAND_TRAFFIC.has(c.iso2));

      const leftMajority = randomInt(2) === 0;
      const combos = leftMajority
        ? [
            { maj: left, min: right, majLabel: 'drive on the LEFT', minLabel: 'RIGHT-hand traffic' },
            { maj: right, min: left, majLabel: 'drive on the RIGHT', minLabel: 'LEFT-hand traffic' },
          ]
        : [
            { maj: right, min: left, majLabel: 'drive on the RIGHT', minLabel: 'LEFT-hand traffic' },
            { maj: left, min: right, majLabel: 'drive on the LEFT', minLabel: 'RIGHT-hand traffic' },
          ];

      for (const { maj, min, majLabel, minLabel } of combos) {
        if (maj.length < groupSize || min.length < 1) continue;
        const impostor = shuffle(min)[0];
        const key = `drive-${cont}-${minLabel}-${impostor.iso2}`;
        if (usedKeys.has(key)) continue;

        const nearMaj = rankClosestTo(impostor, maj);
        const group = shuffle(nearMaj.slice(0, Math.min(nearMaj.length, groupSize + 4))).slice(0, groupSize);
        if (group.length < groupSize) continue;

        usedKeys.add(key);
        return {
          tag: 'TRAFFIC',
          prompt: `${groupSize} ${majLabel} · Tap the ${minLabel} one`,
          impostor,
          options: shuffle([...group, impostor]),
          fact: `${impostor.name} uses ${minLabel} — the other ${groupSize} in ${cont} ${majLabel}.`,
        };
      }
    }
    return null;
  };

  // 11. CAPITAL VS LARGEST CITY — "X have a capital that is NOT their largest city · Tap the impostor"
  const tryCapitalLargestImpostor = () => {
    const notLargest = pool.filter((c) => CAPITAL_NOT_LARGEST.has(c.iso2));
    const isLargest = pool.filter((c) => CAPITAL_IS_LARGEST.has(c.iso2));

    const askNotLargestImpostor = randomInt(2) === 0;
    if (askNotLargestImpostor && isLargest.length >= groupSize && notLargest.length >= 1) {
      const impostor = shuffle(notLargest)[0];
      const key = `cap-not-${continent}-${impostor.iso2}`;
      if (usedKeys.has(key)) return null;

      const near = rankClosestTo(impostor, isLargest);
      const group = shuffle(near.slice(0, Math.min(near.length, groupSize + 6))).slice(0, groupSize);
      usedKeys.add(key);
      return {
        tag: 'CAPITALS',
        prompt: `${groupSize} have their largest city as capital · Tap the impostor`,
        impostor,
        options: shuffle([...group, impostor]),
        fact: `${impostor.capital} is ${impostor.name}'s capital, but it is NOT its largest city!`,
      };
    }

    if (notLargest.length >= groupSize && isLargest.length >= 1) {
      const group = shuffle(notLargest).slice(0, groupSize);
      const near = rankClosestTo(group[0], isLargest);
      const impostor = shuffle(near.slice(0, Math.min(6, near.length)))[0];
      const key = `cap-is-${continent}-${impostor.iso2}`;
      if (usedKeys.has(key)) return null;

      usedKeys.add(key);
      return {
        tag: 'CAPITALS',
        prompt: `${groupSize} have a capital smaller than their biggest city · Tap the impostor`,
        impostor,
        options: shuffle([...group, impostor]),
        fact: `${impostor.capital} IS ${impostor.name}'s largest city — unlike the other ${groupSize}.`,
      };
    }
    return null;
  };

  // 12. HEMISPHERE — Near-equatorial North vs. South Hemisphere trick!
  const tryHemisphereTrick = () => {
    const lowLat = pool.filter(
      (c) => !EQUATOR_STRADDLERS.has(c.iso2) && Math.abs(c.lat) >= 2.2 && Math.abs(c.lat) <= 26
    );
    const north = lowLat.filter((c) => c.lat > 0);
    const south = lowLat.filter((c) => c.lat < 0);

    const northFirst = randomInt(2) === 0;
    const attempts = northFirst
      ? [
          { maj: south, min: north, majName: 'Southern', minName: 'Northern' },
          { maj: north, min: south, majName: 'Northern', minName: 'Southern' },
        ]
      : [
          { maj: north, min: south, majName: 'Northern', minName: 'Southern' },
          { maj: south, min: north, majName: 'Southern', minName: 'Northern' },
        ];

    for (const { maj, min, majName, minName } of attempts) {
      if (maj.length < groupSize || min.length < 1) continue;
      const closestEqMin = [...min].sort((a, b) => Math.abs(a.lat) - Math.abs(b.lat));
      const impostor = shuffle(closestEqMin.slice(0, Math.min(6, closestEqMin.length)))[0];

      const key = `hemi-${continent}-${minName}-${impostor.iso2}`;
      if (usedKeys.has(key)) continue;

      const closestEqMaj = [...maj].sort((a, b) => Math.abs(a.lat) - Math.abs(b.lat));
      const group = shuffle(closestEqMaj.slice(0, Math.min(closestEqMaj.length, groupSize + 6))).slice(
        0,
        groupSize
      );

      usedKeys.add(key);
      return {
        tag: 'HEMISPHERE',
        prompt: `${groupSize} are in the ${majName} Hemisphere · Tap the ${minName} one`,
        impostor,
        options: shuffle([...group, impostor]),
        fact: `${impostor.name} (${Math.abs(impostor.lat).toFixed(1)}°${impostor.lat >= 0 ? 'N' : 'S'}) lies in the ${minName} Hemisphere.`,
      };
    }
    return null;
  };

  // 13. SCALE OUTLIER — Tight population / land area threshold (ensures Oceania & deep Hardcore streaks never run dry)
  const tryScaleOutlier = () => {
    const isPop = randomInt(2) === 0;
    const metric = isPop ? 'population' : 'area_km2';
    const sorted = [...pool].sort((a, b) => a[metric] - b[metric]);
    if (sorted.length < choiceCount + 2) return null;

    const mid = Math.floor(sorted.length * 0.55);
    const lowPool = sorted.slice(0, mid);
    const highPool = sorted.slice(mid);

    if (lowPool.length >= groupSize && highPool.length >= 1) {
      const thresholdVal = lowPool[lowPool.length - 1][metric];
      const tightHigh = highPool.filter((c) => c[metric] >= thresholdVal * 1.45);
      if (tightHigh.length === 0) return null;

      const impostor = shuffle(tightHigh.slice(0, Math.min(5, tightHigh.length)))[0];
      const group = shuffle(lowPool.slice(Math.max(0, lowPool.length - (groupSize + 5)))).slice(
        0,
        groupSize
      );
      if (group.length < groupSize) return null;

      const labelVal = isPop ? formatPopulation(thresholdVal) : formatArea(thresholdVal);
      const impVal = isPop ? formatPopulation(impostor[metric]) : formatArea(impostor[metric]);

      return {
        tag: isPop ? 'POPULATION' : 'LAND AREA',
        prompt: isPop
          ? `${groupSize} have under ${labelVal} people · Tap the larger one`
          : `${groupSize} are under ${labelVal} · Tap the larger one`,
        impostor,
        options: shuffle([...group, impostor]),
        fact: `${impostor.name} has ${impVal} — the other ${groupSize} are all smaller.`,
      };
    }
    return null;
  };

  const generators = shuffle([
    tryBorderImpostor,
    tryCoastalAmongLandlocked,
    tryLandlockedAmongCoastal,
    tryMainlandAmongIslands,
    trySubregionImpostor,
    tryWaterBodyImpostor,
    tryRiverImpostor,
    tryEuImpostor,
    tryEurozoneImpostor,
    tryDrivingSideImpostor,
    tryCapitalLargestImpostor,
    tryHemisphereTrick,
  ]);

  for (const gen of generators) {
    const q = gen();
    if (q) return q;
  }

  if (usedKeys.size > 0) {
    usedKeys.clear();
    for (const gen of generators) {
      const q = gen();
      if (q) return q;
    }
  }

  return tryScaleOutlier() || tryHemisphereTrick();
}
