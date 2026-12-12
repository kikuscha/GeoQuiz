const STORAGE_KEY = 'geoquiz_save_v1';

export const DEFAULT_SAVE = {
  version: 1,
  settings: {
    theme: 'dark',
    haptics: true,
    flagsLength: 10,
  },
  records: {},
  mastery: {},
  achievements: {},
  stats: {
    flawlessHardcoreClears: 0,
    bestHardcoreBorderRoutes: 0,
  },
};

export function createEmptyRecord() {
  return {
    highScore: 0,
    bestStreak: 0,
    bestTimeMs: null,
    bestAccuracy: 0,
    gamesPlayed: 0,
    totalCorrect: 0,
    totalAttempts: 0,
  };
}

export function loadSave() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_SAVE);
    const parsed = JSON.parse(raw);
    return sanitizeSave(parsed);
  } catch {
    return structuredClone(DEFAULT_SAVE);
  }
}

export function persistSave(save) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage quota or private-mode failures
  }
}

export function sanitizeSave(raw) {
  const safe = structuredClone(DEFAULT_SAVE);
  if (!raw || typeof raw !== 'object') return safe;

  if (raw.settings && typeof raw.settings === 'object') {
    safe.settings.theme = raw.settings.theme === 'light' ? 'light' : 'dark';
    safe.settings.haptics = raw.settings.haptics !== false;
    const fl = raw.settings.flagsLength;
    safe.settings.flagsLength =
      fl === 30 || fl === 50 || fl === 'all' ? fl : 10;
  }

  if (raw.records && typeof raw.records === 'object') {
    for (const [mode, byContinent] of Object.entries(raw.records)) {
      if (!byContinent || typeof byContinent !== 'object') continue;
      safe.records[mode] = {};
      for (const [continent, rec] of Object.entries(byContinent)) {
        if (!rec || typeof rec !== 'object') continue;
        safe.records[mode][continent] = {
          highScore: Number.isFinite(rec.highScore) ? Math.max(0, Math.round(rec.highScore)) : 0,
          bestStreak: Number.isFinite(rec.bestStreak) ? Math.max(0, Math.round(rec.bestStreak)) : 0,
          bestTimeMs:
            Number.isFinite(rec.bestTimeMs) && rec.bestTimeMs > 0
              ? Math.round(rec.bestTimeMs)
              : null,
          bestAccuracy: Number.isFinite(rec.bestAccuracy)
            ? Math.min(100, Math.max(0, Math.round(rec.bestAccuracy)))
            : 0,
          gamesPlayed: Number.isFinite(rec.gamesPlayed)
            ? Math.max(0, Math.round(rec.gamesPlayed))
            : 0,
          totalCorrect: Number.isFinite(rec.totalCorrect)
            ? Math.max(0, Math.round(rec.totalCorrect))
            : 0,
          totalAttempts: Number.isFinite(rec.totalAttempts)
            ? Math.max(0, Math.round(rec.totalAttempts))
            : 0,
        };
      }
    }
  }

  if (raw.mastery && typeof raw.mastery === 'object') {
    for (const [iso2, m] of Object.entries(raw.mastery)) {
      if (!m || typeof m !== 'object' || typeof iso2 !== 'string' || iso2.length !== 2) continue;
      safe.mastery[iso2.toUpperCase()] = {
        correct: Number.isFinite(m.correct) ? Math.max(0, Math.round(m.correct)) : 0,
        missed: Number.isFinite(m.missed) ? Math.max(0, Math.round(m.missed)) : 0,
        lastSeen: Number.isFinite(m.lastSeen) ? m.lastSeen : 0,
      };
    }
  }

  if (raw.achievements && typeof raw.achievements === 'object') {
    for (const [id, ts] of Object.entries(raw.achievements)) {
      if (typeof id === 'string' && Number.isFinite(ts) && ts > 0) {
        safe.achievements[id] = Math.round(ts);
      }
    }
  }

  if (raw.stats && typeof raw.stats === 'object') {
    safe.stats.flawlessHardcoreClears = Number.isFinite(raw.stats.flawlessHardcoreClears)
      ? Math.max(0, Math.round(raw.stats.flawlessHardcoreClears))
      : 0;
    safe.stats.bestHardcoreBorderRoutes = Number.isFinite(raw.stats.bestHardcoreBorderRoutes)
      ? Math.max(0, Math.round(raw.stats.bestHardcoreBorderRoutes))
      : 0;
  }

  return safe;
}

export function getModeRecord(save, mode, continent) {
  return save?.records?.[mode]?.[continent] || createEmptyRecord();
}

/**
 * Computes summary stats shown on the Home Bento Personal-Best strip for the selected continent.
 */
export function getContinentSummary(save, continent) {
  let highScore = 0;
  let bestStreak = 0;
  let totalCorrect = 0;
  let totalAttempts = 0;
  let gamesPlayed = 0;

  for (const byContinent of Object.values(save.records || {})) {
    const rec = byContinent?.[continent];
    if (!rec) continue;
    highScore = Math.max(highScore, rec.highScore || 0);
    bestStreak = Math.max(bestStreak, rec.bestStreak || 0);
    totalCorrect += rec.totalCorrect || 0;
    totalAttempts += rec.totalAttempts || 0;
    gamesPlayed += rec.gamesPlayed || 0;
  }

  const accuracy = totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : null;
  return { highScore, bestStreak, accuracy, gamesPlayed };
}

/**
 * Updates records & per-country mastery after a completed round.
 * Returns { nextSave, newRecords, prevRecord }.
 */
export function recordRoundResult(
  save,
  {
    mode,
    continent,
    score,
    bestStreak,
    timeMs,
    correctCount,
    totalCount,
    hardcoreCleared,
    routesCleared,
    itemResults,
  }
) {
  const nextSave = structuredClone(save);
  if (!nextSave.records[mode]) nextSave.records[mode] = {};
  if (!nextSave.stats) {
    nextSave.stats = { flawlessHardcoreClears: 0, bestHardcoreBorderRoutes: 0 };
  }

  if (hardcoreCleared) {
    nextSave.stats.flawlessHardcoreClears += 1;
  }
  if (mode === 'borderHop_hardcore' && Number.isFinite(routesCleared)) {
    nextSave.stats.bestHardcoreBorderRoutes = Math.max(
      nextSave.stats.bestHardcoreBorderRoutes || 0,
      routesCleared
    );
  }

  const prev = nextSave.records[mode][continent]
    ? { ...nextSave.records[mode][continent] }
    : createEmptyRecord();

  const accuracy = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;
  const hadPriorGame = prev.gamesPlayed > 0;

  const newRecords = {
    highScore: score > 0 && score > prev.highScore,
    bestStreak: bestStreak > 0 && bestStreak > prev.bestStreak,
    // For Hardcore modes, only a flawless full-region clear sets a Best Time record;
    // for Standard modes, require >= 50% accuracy so random tapping never sets a bogus speed record.
    bestTime:
      (mode.endsWith('_hardcore') ? correctCount === totalCount && totalCount > 0 : accuracy >= 50) &&
      timeMs > 0 &&
      (prev.bestTimeMs === null || timeMs < prev.bestTimeMs),
    bestAccuracy: accuracy > 0 && accuracy > prev.bestAccuracy,
    isFirstRecord: !hadPriorGame && score > 0,
  };

  nextSave.records[mode][continent] = {
    highScore: Math.max(prev.highScore, score),
    bestStreak: Math.max(prev.bestStreak, bestStreak),
    bestTimeMs:
      newRecords.bestTime ? Math.round(timeMs) : prev.bestTimeMs,
    bestAccuracy: Math.max(prev.bestAccuracy, accuracy),
    gamesPlayed: prev.gamesPlayed + 1,
    totalCorrect: prev.totalCorrect + correctCount,
    totalAttempts: prev.totalAttempts + totalCount,
  };

  const now = Date.now();
  for (const item of itemResults || []) {
    if (!item?.iso2) continue;
    const key = item.iso2.toUpperCase();
    const cur = nextSave.mastery[key] || { correct: 0, missed: 0, lastSeen: 0 };
    if (item.correct) {
      cur.correct += 1;
    } else {
      cur.missed += 1;
    }
    cur.lastSeen = now;
    nextSave.mastery[key] = cur;
  }

  return { nextSave, newRecords, prevRecord: prev };
}

/**
 * Returns countries where the user has missed at least once (or accuracy < 80%),
 * ordered from lowest accuracy / most misses first.
 */
export function getWeakCountries(countries, mastery, continent = 'All') {
  const filtered =
    continent === 'All' ? countries : countries.filter((c) => c.continent === continent);

  const scored = [];
  for (const c of filtered) {
    const m = mastery?.[c.iso2];
    if (!m) continue;
    const total = m.correct + m.missed;
    if (total === 0 || m.missed === 0) continue;
    const acc = m.correct / total;
    if (acc < 0.85) {
      scored.push({ country: c, acc, missed: m.missed, total });
    }
  }

  scored.sort((a, b) => a.acc - b.acc || b.missed - a.missed || b.total - a.total);
  return scored;
}

export function exportSaveJson(save) {
  const payload = {
    app: 'GeoQuiz',
    exportedAt: new Date().toISOString(),
    ...save,
  };
  return JSON.stringify(payload, null, 2);
}

export function validateAndParseImport(rawText) {
  try {
    const parsed = JSON.parse(rawText);
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: 'Backup must be a valid JSON object.' };
    }
    if (
      parsed.app &&
      parsed.app !== 'GeoQuiz'
    ) {
      return { ok: false, error: 'This JSON file does not appear to be a GeoQuiz backup.' };
    }
    if (!parsed.records && !parsed.mastery && !parsed.settings) {
      return { ok: false, error: 'No GeoQuiz records or mastery data found in file.' };
    }
    const clean = sanitizeSave(parsed);
    return { ok: true, data: clean };
  } catch {
    return { ok: false, error: 'Invalid JSON syntax. Please check your backup file.' };
  }
}
