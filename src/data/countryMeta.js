export const CONTINENTS = ['All', 'Europe', 'Asia', 'Africa', 'Americas', 'Oceania'];

export const FLAG_ROUND_OPTIONS = [10, 30, 50, 'all'];

export function resolveEffectiveFlagsLength(flagsLength, poolSize) {
  if (flagsLength === 'all') return 'all';
  const numeric = Number(flagsLength) || 10;
  if (numeric >= poolSize) return 'all';
  return numeric;
}

export function getFlagsRecordKey(flagsLength) {
  if (flagsLength === 'all') return 'flags_all';
  if (flagsLength === 30) return 'flags_30';
  if (flagsLength === 50) return 'flags_50';
  return 'flags';
}

export function getModeRoundLabel(modeKey) {
  if (modeKey === 'flags_hardcore') return 'Flags · Hardcore';
  if (modeKey === 'shapes_hardcore') return 'Shapes · Hardcore';
  if (modeKey === 'capitals_hardcore') return 'Capitals · Hardcore';
  if (modeKey === 'higherLower_hardcore') return 'High / Low · Hardcore';
  if (modeKey === 'borderHop_hardcore') return 'Border Hop · Hardcore';
  if (modeKey === 'borderBlitz_hardcore') return 'Border Blitz · Hardcore';
  if (modeKey === 'geoImpostor_hardcore') return 'Geo Impostor · Hardcore';
  if (modeKey === 'borderHop') return 'Border Hop';
  if (modeKey === 'borderBlitz') return 'Border Blitz';
  if (modeKey === 'geoImpostor') return 'Geo Impostor';
  if (modeKey === 'flags_30') return 'Flags Quiz (30)';
  if (modeKey === 'flags_50') return 'Flags Quiz (50)';
  if (modeKey === 'flags_all') return 'Flags Quiz (All)';
  if (modeKey === 'flags') return 'Flags Quiz (10)';
  return MODE_META[modeKey]?.roundLabel || 'Quiz Round';
}

export function isHardcoreModeKey(modeKey) {
  return typeof modeKey === 'string' && modeKey.endsWith('_hardcore');
}

export const MODE_META = {
  flags: {
    id: 'flags',
    title: 'Flags',
    subtitle: 'Identify sovereign flags',
    roundLabel: 'Flags Quiz (10)',
  },
  shapes: {
    id: 'shapes',
    title: 'Country Shapes',
    subtitle: 'Border silhouettes',
    roundLabel: 'Country Shapes',
  },
  capitals: {
    id: 'capitals',
    title: 'Capitals Match',
    subtitle: '5-pair speed board',
    roundLabel: 'Capitals Speed Match',
  },
  higherLower: {
    id: 'higherLower',
    title: 'Higher or Lower',
    subtitle: 'Population & land area',
    roundLabel: 'Higher or Lower',
  },
  borderHop: {
    id: 'borderHop',
    title: 'Border Hop',
    subtitle: 'Connect neighboring countries',
    roundLabel: 'Border Hop',
  },
  borderBlitz: {
    id: 'borderBlitz',
    title: 'Border Blitz',
    subtitle: 'Spot all bordering neighbors',
    roundLabel: 'Border Blitz',
  },
  geoImpostor: {
    id: 'geoImpostor',
    title: 'Geo Impostor',
    subtitle: 'Spot the odd one out',
    roundLabel: 'Geo Impostor',
  },
  weakSpots: {
    id: 'weakSpots',
    title: 'Review Weak Spots',
    subtitle: 'Drill lowest-accuracy countries',
    roundLabel: 'Weak Spots Review',
  },
};

export function filterByContinent(countries, continent) {
  if (!continent || continent === 'All') return countries;
  return countries.filter((c) => c.continent === continent);
}

export function filterForShapes(countries, continent) {
  return filterByContinent(countries, continent).filter((c) => c.shapeQuiz !== false);
}

/**
 * Uniform random integer in [0, maxExclusive - 1] using Web Crypto when available.
 */
export function randomInt(maxExclusive) {
  if (maxExclusive <= 1) return 0;
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    const limit = Math.floor(0x100000000 / maxExclusive) * maxExclusive;
    const buf = new Uint32Array(1);
    let val = 0;
    do {
      globalThis.crypto.getRandomValues(buf);
      val = buf[0];
    } while (val >= limit);
    return val % maxExclusive;
  }
  return Math.floor(Math.random() * maxExclusive);
}

/**
 * Unbiased Fisher-Yates shuffle returning a new array.
 */
export function shuffle(list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Shuffles a list so items rarely line up in the same row as the reference list.
 */
export function shuffleDifferentOrder(list) {
  if (list.length <= 1) return [...list];
  let best = shuffle(list);
  for (let attempt = 0; attempt < 8; attempt++) {
    const candidate = shuffle(list);
    const matches = candidate.filter((item, idx) => item.iso2 === list[idx].iso2).length;
    if (matches === 0) return candidate;
    const bestMatches = best.filter((item, idx) => item.iso2 === list[idx].iso2).length;
    if (matches < bestMatches) best = candidate;
  }
  return best;
}

/**
 * Dynamically picks 3 fully randomized distractors per question and shuffles all 4 button slots.
 * Prefers the active continent pool, avoids repeating the immediately previous question's
 * distractors when the pool is large enough, and falls back to allCountries if needed.
 */
export function pickDistractors(target, pool, allCountries, count = 3, recentIsos = null) {
  const candidates = pool.filter((c) => c.iso2 !== target.iso2);

  let picked = [];
  if (recentIsos && recentIsos.size > 0 && candidates.length >= count + recentIsos.size) {
    const fresh = shuffle(candidates.filter((c) => !recentIsos.has(c.iso2)));
    picked = fresh.slice(0, count);
  } else {
    picked = shuffle(candidates).slice(0, count);
  }

  if (picked.length < count) {
    const used = new Set([target.iso2, ...picked.map((c) => c.iso2)]);
    const extras = shuffle(allCountries.filter((c) => !used.has(c.iso2)));
    picked.push(...extras.slice(0, count - picked.length));
  }

  return shuffle([target, ...picked]);
}

export function formatPopulation(num) {
  if (num >= 1_000_000_000) return `${(num / 1_000_000_000).toFixed(2)}B`;
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
  if (num >= 1_000) return `${Math.round(num / 1_000).toLocaleString()}K`;
  return num.toLocaleString();
}

export function formatArea(km2) {
  if (km2 >= 1_000_000) return `${(km2 / 1_000_000).toFixed(2)}M km²`;
  return `${km2.toLocaleString()} km²`;
}

export function formatTimeMs(ms) {
  if (ms === null || ms === undefined || !Number.isFinite(ms)) return '—';
  const totalSec = ms / 1000;
  if (totalSec < 60) return `${totalSec.toFixed(1)}s`;
  const mins = Math.floor(totalSec / 60);
  const secs = (totalSec % 60).toFixed(1).padStart(4, '0');
  return `${mins}:${secs}`;
}
