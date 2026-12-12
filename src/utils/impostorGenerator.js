import borderData from '../data/borderData.json' with { type: 'json' };
import { filterByContinent, formatArea, formatPopulation, randomInt, shuffle } from '../data/countryMeta.js';
import { haversineKm } from './borderGraph.js';

// Countries whose territory straddles the Equator (excluded from hemisphere puzzles for 100% fairness)
const EQUATOR_STRADDLERS = new Set([
  'EC', 'CO', 'BR', 'ST', 'GA', 'CG', 'CD', 'UG', 'KE', 'SO', 'MV', 'ID', 'KI',
]);

// Narrow/tricky-coastline nations that make awesome stealthy coastal impostors among landlocked countries
const TRICKY_COASTAL = new Set([
  'SI', 'BA', 'BE', 'JO', 'IQ', 'BG', 'RO', 'ME', 'AL', 'TG', 'BJ', 'CG',
  'CM', 'KH', 'GE', 'GM', 'UY', 'GT', 'SV', 'HN', 'NI', 'BZ', 'SR', 'GY',
]);

function rankClosestTo(origin, list) {
  const oCoord = [origin.lon, origin.lat];
  return list
    .map((c) => ({ c, d: haversineKm(oCoord, [c.lon, c.lat]) }))
    .sort((a, b) => a.d - b.d)
    .map((x) => x.c);
}

/**
 * Generates one high-difficulty Geo Impostor ("Odd One Out") question with `choiceCount` (4 or 6) options.
 * Every generator guarantees a geographically plausible, sneaky impostor (same region / close proximity /
 * narrow coastline / near-equator latitude) rather than an obvious giveaway.
 */
export function generateImpostorQuestion(countries, continent, choiceCount = 4, usedKeys = new Set()) {
  const groupSize = choiceCount - 1; // 3 for 4-choice, 5 for 6-choice
  const pool = filterByContinent(countries, continent);
  const byIso = new Map(countries.map((c) => [c.iso2, c]));

  // Template 1: "X border [Anchor] · Tap the impostor" (sneaky closest non-neighbor in same continent!)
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
          (c) =>
            c.continent === anchor.continent &&
            c.iso2 !== anchor.iso2 &&
            !nbrSet.has(c.iso2)
        )
      );
      if (sameContNonNbrs.length === 0) continue;

      // Pick impostor from the 4 geographically closest non-neighbors!
      const impostor = shuffle(sameContNonNbrs.slice(0, Math.min(4, sameContNonNbrs.length)))[0];
      const group = shuffle(nbrIsos)
        .slice(0, groupSize)
        .map((iso) => byIso.get(iso));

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

  // Template 2: "X are landlocked · Tap the coastal one" (same continent, closest/narrow-coast impostor!)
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

      // Pick sneaky coastal impostor closest to the seed (biasing toward tricky narrow coastlines!)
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

  // Template 3: "X are coastal · Tap the landlocked one" (same continent, clustered nearby!)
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

  // Template 4: "X are island nations · Tap the mainland country" (same continent, nearby coastal/peninsula!)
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
      const anchor = group[0];
      const nearMainland = rankClosestTo(anchor, mainlandCoastal);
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

  // Template 5: Near-Equator Hemisphere Trick! (tricky low-latitude countries around the Equator!)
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
      // Pick sneaky impostor closest to the Equator!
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

  // Template 6: Sneaky Scale Outlier (tight threshold — also ensures Oceania & all continents never run dry!)
  const tryScaleOutlier = () => {
    const isPop = randomInt(2) === 0;
    const metric = isPop ? 'population' : 'area_km2';
    const sorted = [...pool].sort((a, b) => a[metric] - b[metric]);
    if (sorted.length < choiceCount + 2) return null;

    // Pick a clean threshold gap in the middle of the region's distribution so choices aren't ridiculously obvious
    const mid = Math.floor(sorted.length * 0.55);
    const lowPool = sorted.slice(0, mid);
    const highPool = sorted.slice(mid);

    const pickHighImpostor = randomInt(2) === 0;
    if (pickHighImpostor && lowPool.length >= groupSize && highPool.length >= 1) {
      // Pick upper end of lowPool + lower end of highPool for tight, challenging numbers!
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
    tryHemisphereTrick,
  ]);

  for (const gen of generators) {
    const q = gen();
    if (q) return q;
  }

  // Secondary fallback: clear used keys and retry core geographic templates before falling back to scale
  if (usedKeys.size > 0) {
    usedKeys.clear();
    for (const gen of generators) {
      const q = gen();
      if (q) return q;
    }
  }

  return tryScaleOutlier() || tryHemisphereTrick();
}
