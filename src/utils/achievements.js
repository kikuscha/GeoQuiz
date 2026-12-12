/**
 * Achievement definitions, progress evaluators, and unlock checker.
 * All achievements can be evaluated cleanly from persisted save data (records, mastery, stats),
 * so unlocks work seamlessly across sessions and JSON backups.
 */

export const ACHIEVEMENTS = [
  {
    id: 'first_round',
    title: 'First Stamp',
    desc: 'Complete your first quiz round in any mode',
    tier: 'starter',
    icon: 'globe',
    evaluate: ({ totalGames }) => ({
      current: Math.min(1, totalGames),
      target: 1,
      unlocked: totalGames >= 1,
    }),
  },
  {
    id: 'perfect_round',
    title: 'Perfectionist',
    desc: 'Score 100% accuracy in any Standard round',
    tier: 'skill',
    icon: 'sparkles',
    evaluate: ({ hasPerfectStandard }) => ({
      current: hasPerfectStandard ? 1 : 0,
      target: 1,
      unlocked: hasPerfectStandard,
    }),
  },
  {
    id: 'streak_15',
    title: 'On Fire',
    desc: 'Reach a streak of 15 in any game mode',
    tier: 'skill',
    icon: 'flame',
    evaluate: ({ maxStreak }) => ({
      current: Math.min(15, maxStreak),
      target: 15,
      unlocked: maxStreak >= 15,
    }),
  },
  {
    id: 'speed_demon',
    title: 'Speed Demon',
    desc: 'Finish a 10-question Flags or Shapes round under 20s',
    tier: 'skill',
    icon: 'zap',
    evaluate: ({ fastestTenMs }) => ({
      current: fastestTenMs !== null && fastestTenMs <= 20000 ? 1 : 0,
      target: 1,
      unlocked: fastestTenMs !== null && fastestTenMs <= 20000,
    }),
  },
  {
    id: 'all_modes',
    title: 'Globe Trotter',
    desc: 'Play all 6 core game modes at least once',
    tier: 'starter',
    icon: 'compass',
    evaluate: ({ playedModeFamilies }) => ({
      current: Math.min(6, playedModeFamilies),
      target: 6,
      unlocked: playedModeFamilies >= 6,
    }),
  },
  {
    id: 'shapes_master',
    title: 'Cartographer',
    desc: 'Reach 90%+ accuracy in Country Shapes',
    tier: 'skill',
    icon: 'map',
    evaluate: ({ bestShapesAcc }) => ({
      current: Math.min(90, bestShapesAcc),
      target: 90,
      unlocked: bestShapesAcc >= 90,
    }),
  },
  {
    id: 'capitals_blitz',
    title: 'Capital Blitz',
    desc: 'Finish Capitals Speed Match in under 25 seconds',
    tier: 'skill',
    icon: 'clock',
    evaluate: ({ fastestCapitalsMs }) => ({
      current: fastestCapitalsMs !== null && fastestCapitalsMs <= 25000 ? 1 : 0,
      target: 1,
      unlocked: fastestCapitalsMs !== null && fastestCapitalsMs <= 25000,
    }),
  },
  {
    id: 'border_navigator',
    title: 'Border Navigator',
    desc: 'Finish a Border Hop round with 80%+ accuracy',
    tier: 'skill',
    icon: 'route',
    evaluate: ({ bestBorderAcc }) => ({
      current: Math.min(80, bestBorderAcc),
      target: 80,
      unlocked: bestBorderAcc >= 80,
    }),
  },
  {
    id: 'blitz_hawk',
    title: 'Neighbor Hawk',
    desc: 'Finish a Border Blitz round with 90%+ accuracy',
    tier: 'skill',
    icon: 'award',
    evaluate: ({ bestBlitzAcc }) => ({
      current: Math.min(90, bestBlitzAcc),
      target: 90,
      unlocked: bestBlitzAcc >= 90,
    }),
  },
  {
    id: 'impostor_tier2',
    title: 'Sharp Eye',
    desc: 'Hit a 10-streak in Hardcore Geo Impostor (6 choices)',
    tier: 'hardcore',
    icon: 'skull',
    evaluate: ({ maxImpostorHcStreak }) => ({
      current: Math.min(10, maxImpostorHcStreak),
      target: 10,
      unlocked: maxImpostorHcStreak >= 10,
    }),
  },
  {
    id: 'explored_50',
    title: 'Atlas Explorer',
    desc: 'Encounter 50 unique countries across quizzes',
    tier: 'mastery',
    icon: 'globe',
    evaluate: ({ exploredCount }) => ({
      current: Math.min(50, exploredCount),
      target: 50,
      unlocked: exploredCount >= 50,
    }),
  },
  {
    id: 'explored_120',
    title: 'World Citizen',
    desc: 'Encounter 120 unique countries across quizzes',
    tier: 'mastery',
    icon: 'globe',
    evaluate: ({ exploredCount }) => ({
      current: Math.min(120, exploredCount),
      target: 120,
      unlocked: exploredCount >= 120,
    }),
  },
  {
    id: 'mastered_25',
    title: 'True Master',
    desc: 'Master 25 countries (≥ 80% accuracy, 2+ tries)',
    tier: 'mastery',
    icon: 'award',
    evaluate: ({ masteredCount }) => ({
      current: Math.min(25, masteredCount),
      target: 25,
      unlocked: masteredCount >= 25,
    }),
  },
  {
    id: 'mastered_75',
    title: 'Grand Cartographer',
    desc: 'Master 75 countries (≥ 80% accuracy, 2+ tries)',
    tier: 'mastery',
    icon: 'crown',
    evaluate: ({ masteredCount }) => ({
      current: Math.min(75, masteredCount),
      target: 75,
      unlocked: masteredCount >= 75,
    }),
  },
  {
    id: 'continent_100',
    title: 'Continent Conqueror',
    desc: 'Score 100% accuracy in 3 different continents',
    tier: 'mastery',
    icon: 'trophy',
    evaluate: ({ perfectContinents }) => ({
      current: Math.min(3, perfectContinents),
      target: 3,
      unlocked: perfectContinents >= 3,
    }),
  },
  {
    id: 'hc_tier2',
    title: 'Hardcore Tier 2',
    desc: 'Hit a 20-streak in Hardcore to unlock 6 choices',
    tier: 'hardcore',
    icon: 'skull',
    evaluate: ({ maxHardcoreStreak }) => ({
      current: Math.min(20, maxHardcoreStreak),
      target: 20,
      unlocked: maxHardcoreStreak >= 20,
    }),
  },
  {
    id: 'hc_border_3',
    title: 'Endless Trekker',
    desc: 'Clear 3+ routes in one Hardcore Border Hop run',
    tier: 'hardcore',
    icon: 'route',
    evaluate: ({ bestHardcoreBorderRoutes }) => ({
      current: Math.min(3, bestHardcoreBorderRoutes),
      target: 3,
      unlocked: bestHardcoreBorderRoutes >= 3,
    }),
  },
  {
    id: 'hc_flawless',
    title: 'Flawless Legend',
    desc: 'Complete a Flawless Hardcore Clear of any region',
    tier: 'hardcore',
    icon: 'crown',
    evaluate: ({ flawlessHardcoreClears }) => ({
      current: Math.min(1, flawlessHardcoreClears),
      target: 1,
      unlocked: flawlessHardcoreClears >= 1,
    }),
  },
];

export function isCountryMastered(m) {
  if (!m) return false;
  const total = (m.correct || 0) + (m.missed || 0);
  if (total < 2) return false;
  return m.correct / total >= 0.8;
}

export function computeRegionMastery(countries, mastery, continent = 'All') {
  const pool = continent === 'All' ? countries : countries.filter((c) => c.continent === continent);
  let mastered = 0;
  let explored = 0;
  for (const c of pool) {
    const m = mastery?.[c.iso2];
    if (!m) continue;
    if ((m.correct || 0) + (m.missed || 0) > 0) explored += 1;
    if (isCountryMastered(m)) mastered += 1;
  }
  return { total: pool.length, mastered, explored };
}

export function buildAchievementContext(save) {
  let totalGames = 0;
  let maxStreak = 0;
  let maxHardcoreStreak = 0;
  let hasPerfectStandard = false;
  let fastestTenMs = null;
  let fastestCapitalsMs = null;
  let bestShapesAcc = 0;
  let bestBorderAcc = 0;
  let bestBlitzAcc = 0;
  let maxImpostorHcStreak = 0;

  const families = new Set();
  const perfectConts = new Set();
  const realContinents = new Set(['Europe', 'Asia', 'Africa', 'Americas', 'Oceania']);

  for (const [mode, byCont] of Object.entries(save.records || {})) {
    const isHc = mode.endsWith('_hardcore');
    for (const [cont, rec] of Object.entries(byCont || {})) {
      if (!rec || !rec.gamesPlayed) continue;
      totalGames += rec.gamesPlayed;
      maxStreak = Math.max(maxStreak, rec.bestStreak || 0);
      if (isHc) {
        maxHardcoreStreak = Math.max(maxHardcoreStreak, rec.bestStreak || 0);
      }

      if (mode.startsWith('flags')) families.add('flags');
      else if (mode.startsWith('shapes')) families.add('shapes');
      else if (mode.startsWith('capitals')) families.add('capitals');
      else if (mode.startsWith('borderHop')) families.add('borderHop');
      else if (mode.startsWith('borderBlitz')) families.add('borderBlitz');
      else if (mode.startsWith('geoImpostor')) families.add('geoImpostor');

      if (!isHc && rec.bestAccuracy === 100) {
        hasPerfectStandard = true;
        if (realContinents.has(cont)) perfectConts.add(cont);
      }

      if ((mode === 'flags' || mode === 'shapes') && rec.bestTimeMs) {
        fastestTenMs =
          fastestTenMs === null ? rec.bestTimeMs : Math.min(fastestTenMs, rec.bestTimeMs);
      }

      if (mode === 'capitals' && rec.bestTimeMs) {
        fastestCapitalsMs =
          fastestCapitalsMs === null
            ? rec.bestTimeMs
            : Math.min(fastestCapitalsMs, rec.bestTimeMs);
      }

      if (mode === 'shapes') {
        bestShapesAcc = Math.max(bestShapesAcc, rec.bestAccuracy || 0);
      }
      if (mode === 'borderHop') {
        bestBorderAcc = Math.max(bestBorderAcc, rec.bestAccuracy || 0);
      }
      if (mode === 'borderBlitz') {
        bestBlitzAcc = Math.max(bestBlitzAcc, rec.bestAccuracy || 0);
      }
      if (mode === 'geoImpostor_hardcore') {
        maxImpostorHcStreak = Math.max(maxImpostorHcStreak, rec.bestStreak || 0);
      }
    }
  }

  let exploredCount = 0;
  let masteredCount = 0;
  for (const m of Object.values(save.mastery || {})) {
    if (!m) continue;
    if ((m.correct || 0) + (m.missed || 0) > 0) exploredCount += 1;
    if (isCountryMastered(m)) masteredCount += 1;
  }

  const stats = save.stats || {};

  return {
    totalGames,
    maxStreak,
    maxHardcoreStreak,
    hasPerfectStandard,
    fastestTenMs,
    fastestCapitalsMs,
    bestShapesAcc,
    bestBorderAcc,
    bestBlitzAcc,
    maxImpostorHcStreak,
    playedModeFamilies: families.size,
    perfectContinents: perfectConts.size,
    exploredCount,
    masteredCount,
    flawlessHardcoreClears: stats.flawlessHardcoreClears || 0,
    bestHardcoreBorderRoutes: stats.bestHardcoreBorderRoutes || 0,
  };
}

/**
 * Evaluates all achievements against `save`. Returns list with progress + unlocked status.
 */
export function evaluateAchievements(save) {
  const ctx = buildAchievementContext(save);
  const stored = save.achievements || {};

  return ACHIEVEMENTS.map((def) => {
    const res = def.evaluate(ctx);
    const unlockedAt = stored[def.id] || null;
    return {
      ...def,
      current: res.current,
      target: res.target,
      unlocked: Boolean(unlockedAt || res.unlocked),
      unlockedAt,
    };
  });
}

/**
 * Synchronizes newly satisfied achievements into save.achievements.
 * Returns { nextSave, newlyUnlocked }.
 */
export function syncAchievements(save) {
  const evaluated = evaluateAchievements(save);
  const existing = save.achievements || {};
  const newlyUnlocked = [];
  let changed = false;
  const nextAchievements = { ...existing };
  const now = Date.now();

  for (const item of evaluated) {
    if (item.unlocked && !existing[item.id]) {
      nextAchievements[item.id] = now;
      newlyUnlocked.push({ ...item, unlockedAt: now });
      changed = true;
    }
  }

  if (!changed) {
    return { nextSave: save, newlyUnlocked: [] };
  }

  return {
    nextSave: { ...save, achievements: nextAchievements },
    newlyUnlocked,
  };
}
