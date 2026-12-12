import {
  ArrowUpDown,
  ChevronRight,
  Flag,
  Globe,
  Map as MapIcon,
  Moon,
  Route,
  Settings,
  Skull,
  Sun,
  Target,
  Trophy,
  Zap,
} from 'lucide-react';
import {
  CONTINENTS,
  FLAG_ROUND_OPTIONS,
  filterByContinent,
  filterForShapes,
  formatTimeMs,
  getFlagsRecordKey,
  resolveEffectiveFlagsLength,
} from '../data/countryMeta.js';
import { getModeRecord, getWeakCountries } from '../utils/storage.js';
import { ACHIEVEMENTS, evaluateAchievements } from '../utils/achievements.js';
import { haptics } from '../utils/haptics.js';

export function HomeScreen({
  countries,
  save,
  continent,
  flagsLength,
  hardcore,
  onSelectContinent,
  onSelectFlagsLength,
  onToggleHardcore,
  onStartMode,
  onToggleTheme,
  onOpenRecords,
  onOpenSettings,
}) {
  const isDark = save.settings.theme === 'dark';
  const pool = filterByContinent(countries, continent);
  const shapesPool = filterForShapes(countries, continent);
  const weakList = getWeakCountries(countries, save.mastery, continent);
  const unlockedBadges = evaluateAchievements(save).filter((a) => a.unlocked).length;

  const effectiveFlagsLength = resolveEffectiveFlagsLength(flagsLength, pool.length);
  const effectiveFlagsCount =
    effectiveFlagsLength === 'all' ? pool.length : effectiveFlagsLength;

  const flagsRec = getModeRecord(
    save,
    hardcore ? 'flags_hardcore' : getFlagsRecordKey(effectiveFlagsLength),
    continent
  );
  const shapesRec = getModeRecord(save, hardcore ? 'shapes_hardcore' : 'shapes', continent);
  const capitalsRec = getModeRecord(save, hardcore ? 'capitals_hardcore' : 'capitals', continent);
  const borderRec = getModeRecord(save, hardcore ? 'borderHop_hardcore' : 'borderHop', continent);
  const higherRec = getModeRecord(save, hardcore ? 'higherLower_hardcore' : 'higherLower', continent);

  const handleContinent = (c) => {
    haptics.tap();
    onSelectContinent(c);
  };

  const handleMode = (mode) => {
    haptics.tap();
    onStartMode(mode);
  };

  const hardcoreCardBorder =
    'border-rose-300/90 dark:border-rose-500/35 bg-white dark:bg-[#16192B] shadow-sm dark:shadow-none';
  const standardCardBorder =
    'border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#141B2D] shadow-sm dark:shadow-none';

  return (
    <div className="h-full flex flex-col px-4 safe-top safe-bottom">
      {/* Clean Header with Trophy (Records & Achievements), Theme & Settings */}
      <header className="flex items-center justify-between pt-1 pb-2 shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-indigo-500 to-cyan-500 text-white flex items-center justify-center shadow-lg shadow-indigo-500/25">
            <Globe className="w-5 h-5" strokeWidth={2.2} />
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 leading-none">
              World Atlas
            </p>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white leading-tight">
              GeoQuiz
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              haptics.tap();
              onOpenRecords();
            }}
            aria-label="Open records and achievements"
            className="bento-btn relative h-10 px-2.5 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#141B2D] flex items-center justify-center gap-1.5 text-amber-600 dark:text-amber-400 shadow-sm dark:shadow-none"
          >
            <Trophy className="w-[18px] h-[18px]" />
            <span className="text-xs font-bold tabular-nums text-slate-700 dark:text-slate-200">
              {unlockedBadges}/{ACHIEVEMENTS.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              haptics.tap();
              onToggleTheme();
            }}
            aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            className="bento-btn w-10 h-10 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#141B2D] flex items-center justify-center text-indigo-600 dark:text-amber-300 shadow-sm dark:shadow-none"
          >
            {isDark ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
          </button>

          <button
            type="button"
            onClick={() => {
              haptics.tap();
              onOpenSettings();
            }}
            aria-label="Open settings"
            className="bento-btn w-10 h-10 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#141B2D] flex items-center justify-center text-slate-600 dark:text-slate-300 shadow-sm dark:shadow-none"
          >
            <Settings className="w-[18px] h-[18px]" />
          </button>
        </div>
      </header>

      {/* Region Filter on Top + Standard/Hardcore & Flags Round Controls */}
      <section className="pt-2 pb-2 shrink-0 space-y-2.5">
        <div>
          <div className="flex items-center justify-between mb-1.5 px-0.5">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Region Filter
            </span>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
              {pool.length} countries
            </span>
          </div>

          <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {CONTINENTS.map((c) => {
              const active = continent === c;
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => handleContinent(c)}
                  className={`bento-btn shrink-0 px-3.5 py-2 rounded-full text-xs font-semibold border ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900 dark:bg-indigo-500 dark:text-white dark:border-indigo-400 dark:shadow-[0_0_16px_rgba(99,102,241,0.38)]'
                      : 'bg-white text-slate-600 border-slate-200 dark:bg-[#141B2D] dark:text-slate-300 dark:border-white/[0.08]'
                  }`}
                >
                  {c}
                </button>
              );
            })}
          </div>
        </div>

        {/* Play Mode Toggle (Standard vs Hardcore) + Flags Length */}
        <div className="rounded-2xl border border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#141B2D] p-2.5 shadow-sm dark:shadow-none space-y-2">
          <div className="grid grid-cols-2 gap-1.5 bg-slate-100 dark:bg-[#0B0F1A] p-1 rounded-xl">
            <button
              type="button"
              onClick={() => {
                if (hardcore) {
                  haptics.tap();
                  onToggleHardcore(false);
                }
              }}
              className={`bento-btn py-1.5 rounded-lg text-xs font-bold transition-colors ${
                !hardcore
                  ? 'bg-white dark:bg-[#1C253D] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              Standard
            </button>

            <button
              type="button"
              onClick={() => {
                if (!hardcore) {
                  haptics.pair();
                  onToggleHardcore(true);
                }
              }}
              className={`bento-btn py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                hardcore
                  ? 'bg-gradient-to-r from-rose-600 to-amber-500 text-white shadow-sm'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Skull className="w-3.5 h-3.5" />
              <span>Hardcore</span>
            </button>
          </div>

          {hardcore ? (
            <div className="flex items-center justify-between px-1 text-[11px] font-semibold text-rose-600 dark:text-rose-300">
              <span>1 mistake ends run · All 5 modes · 6 choices at 20🔥</span>
              <span className="tabular-nums font-bold shrink-0 ml-2">All {pool.length}</span>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2 px-0.5">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 shrink-0">
                Flags Round
              </span>
              <div className="inline-flex items-center gap-1">
                {FLAG_ROUND_OPTIONS.map((opt) => {
                  const unavailable = opt !== 'all' && opt >= pool.length;
                  const active = effectiveFlagsLength === opt;
                  const label = opt === 'all' ? `All (${pool.length})` : String(opt);
                  return (
                    <button
                      key={String(opt)}
                      type="button"
                      disabled={unavailable}
                      onClick={() => {
                        if (!unavailable) {
                          haptics.tap();
                          onSelectFlagsLength(opt);
                        }
                      }}
                      className={`bento-btn px-2.5 py-1 rounded-full text-xs font-semibold tabular-nums ${
                        active
                          ? 'bg-indigo-600 text-white dark:bg-indigo-500 shadow-xs'
                          : unavailable
                            ? 'text-slate-300 dark:text-slate-600 cursor-not-allowed'
                            : 'text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-white/[0.06]'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Main Thumb-Reachable Play Area: Richer 2x2 Mode Grid + Border Hop + Weak Spots */}
      <main className="flex-1 flex flex-col justify-end gap-2.5 pt-1 min-h-0">
        <div className="grid grid-cols-2 gap-2.5">
          {/* Mode 1: Flags */}
          <button
            type="button"
            onClick={() => handleMode('flags')}
            className={`bento-btn relative overflow-hidden text-left p-4 rounded-2xl border flex flex-col justify-between min-h-[118px] ${
              hardcore ? hardcoreCardBorder : standardCardBorder
            }`}
          >
            <Flag className="w-16 h-16 absolute -right-3 -bottom-3 text-indigo-500 opacity-[0.07] pointer-events-none" />
            <div className="flex items-start justify-between gap-2">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                  hardcore
                    ? 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400'
                    : 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400'
                }`}
              >
                <Flag className="w-5 h-5" />
              </div>
              {hardcore ? (
                flagsRec.bestStreak > 0 ? (
                  <span className="px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-300 text-[11px] font-bold tabular-nums">
                    {flagsRec.bestStreak}/{pool.length}
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-300 text-[10px] font-extrabold uppercase">
                    1 Life
                  </span>
                )
              ) : (
                flagsRec.highScore > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 dark:bg-white/[0.06] dark:text-slate-300 text-[11px] font-semibold tabular-nums">
                    {flagsRec.highScore.toLocaleString()}
                  </span>
                )
              )}
            </div>
            <div>
              <div className="text-[17px] font-bold leading-tight text-slate-900 dark:text-white">
                Flags
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums truncate">
                {hardcore
                  ? flagsRec.bestStreak > 0
                    ? `Best 🔥 ${flagsRec.bestStreak} · All ${pool.length}`
                    : `Hardcore · All ${pool.length}`
                  : flagsRec.gamesPlayed > 0
                    ? `🔥 ${flagsRec.bestStreak} · ${flagsRec.bestTimeMs ? formatTimeMs(flagsRec.bestTimeMs) : `${flagsRec.bestAccuracy}%`}`
                    : effectiveFlagsLength === 'all'
                      ? `All ${effectiveFlagsCount} flags`
                      : `${effectiveFlagsCount} flags · speed quiz`}
              </div>
            </div>
          </button>

          {/* Mode 2: Country Shapes */}
          <button
            type="button"
            onClick={() => handleMode('shapes')}
            className={`bento-btn relative overflow-hidden text-left p-4 rounded-2xl border flex flex-col justify-between min-h-[118px] ${
              hardcore ? hardcoreCardBorder : standardCardBorder
            }`}
          >
            <MapIcon className="w-16 h-16 absolute -right-3 -bottom-3 text-emerald-500 opacity-[0.07] pointer-events-none" />
            <div className="flex items-start justify-between gap-2">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                  hardcore
                    ? 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400'
                    : 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400'
                }`}
              >
                <MapIcon className="w-5 h-5" />
              </div>
              {hardcore ? (
                shapesRec.bestStreak > 0 ? (
                  <span className="px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-300 text-[11px] font-bold tabular-nums">
                    {shapesRec.bestStreak}/{shapesPool.length}
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-300 text-[10px] font-extrabold uppercase">
                    1 Life
                  </span>
                )
              ) : (
                shapesRec.highScore > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 dark:bg-white/[0.06] dark:text-slate-300 text-[11px] font-semibold tabular-nums">
                    {shapesRec.highScore.toLocaleString()}
                  </span>
                )
              )}
            </div>
            <div>
              <div className="text-[17px] font-bold leading-tight text-slate-900 dark:text-white">
                Shapes
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums truncate">
                {hardcore
                  ? shapesRec.bestStreak > 0
                    ? `Best 🔥 ${shapesRec.bestStreak} · All ${shapesPool.length}`
                    : `Hardcore · All ${shapesPool.length}`
                  : shapesRec.gamesPlayed > 0
                    ? `🔥 ${shapesRec.bestStreak} · ${shapesRec.bestTimeMs ? formatTimeMs(shapesRec.bestTimeMs) : `${shapesRec.bestAccuracy}%`}`
                    : 'Country silhouettes'}
              </div>
            </div>
          </button>

          {/* Mode 3: Capitals Speed Match */}
          <button
            type="button"
            onClick={() => handleMode('capitals')}
            className={`bento-btn relative overflow-hidden text-left p-4 rounded-2xl border flex flex-col justify-between min-h-[118px] ${
              hardcore ? hardcoreCardBorder : standardCardBorder
            }`}
          >
            <Zap className="w-16 h-16 absolute -right-3 -bottom-3 text-violet-500 opacity-[0.07] pointer-events-none" />
            <div className="flex items-start justify-between gap-2">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                  hardcore
                    ? 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400'
                    : 'bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-400'
                }`}
              >
                <Zap className="w-5 h-5" />
              </div>
              {hardcore ? (
                capitalsRec.bestStreak > 0 ? (
                  <span className="px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-300 text-[11px] font-bold tabular-nums">
                    {capitalsRec.bestStreak}/{pool.length}
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-300 text-[10px] font-extrabold uppercase">
                    1 Life
                  </span>
                )
              ) : (
                capitalsRec.bestTimeMs && (
                  <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 dark:bg-white/[0.06] dark:text-slate-300 text-[11px] font-semibold tabular-nums">
                    {formatTimeMs(capitalsRec.bestTimeMs)}
                  </span>
                )
              )}
            </div>
            <div>
              <div className="text-[17px] font-bold leading-tight text-slate-900 dark:text-white">
                Capitals
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums truncate">
                {hardcore
                  ? capitalsRec.bestStreak > 0
                    ? `Best 🔥 ${capitalsRec.bestStreak} · All ${pool.length}`
                    : `Hardcore · All ${pool.length}`
                  : capitalsRec.gamesPlayed > 0
                    ? `🔥 ${capitalsRec.bestStreak} · ${capitalsRec.highScore.toLocaleString()} pts`
                    : '5-pair speed match'}
              </div>
            </div>
          </button>

          {/* Mode 4: Higher or Lower */}
          <button
            type="button"
            onClick={() => handleMode('higherLower')}
            className={`bento-btn relative overflow-hidden text-left p-4 rounded-2xl border flex flex-col justify-between min-h-[118px] ${
              hardcore ? hardcoreCardBorder : standardCardBorder
            }`}
          >
            <ArrowUpDown className="w-16 h-16 absolute -right-3 -bottom-3 text-sky-500 opacity-[0.07] pointer-events-none" />
            <div className="flex items-start justify-between gap-2">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                  hardcore
                    ? 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400'
                    : 'bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400'
                }`}
              >
                <ArrowUpDown className="w-5 h-5" />
              </div>
              {hardcore ? (
                higherRec.bestStreak > 0 ? (
                  <span className="px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-300 text-[11px] font-bold tabular-nums">
                    {higherRec.bestStreak}🔥
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-300 text-[10px] font-extrabold uppercase">
                    1 Life
                  </span>
                )
              ) : (
                higherRec.bestStreak > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 dark:bg-white/[0.06] dark:text-slate-300 text-[11px] font-semibold tabular-nums">
                    {higherRec.bestStreak}🔥
                  </span>
                )
              )}
            </div>
            <div>
              <div className="text-[17px] font-bold leading-tight text-slate-900 dark:text-white">
                High / Low
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums truncate">
                {hardcore
                  ? higherRec.bestStreak > 0
                    ? `Endless · Best 🔥 ${higherRec.bestStreak}`
                    : 'Hardcore · Endless survival'
                  : higherRec.gamesPlayed > 0
                    ? `Best ${higherRec.highScore.toLocaleString()} · ${higherRec.bestAccuracy}%`
                    : 'Pop & land area'}
              </div>
            </div>
          </button>
        </div>

        {/* Mode 5: Full-Width Border Hop Bento Card */}
        <button
          type="button"
          onClick={() => handleMode('borderHop')}
          className={`bento-btn relative overflow-hidden w-full px-4 py-3.5 rounded-2xl border flex items-center justify-between gap-3 ${
            hardcore ? hardcoreCardBorder : standardCardBorder
          }`}
        >
          <Route className="w-16 h-16 absolute right-6 -bottom-3 text-cyan-500 opacity-[0.07] pointer-events-none" />
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                hardcore
                  ? 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400'
                  : 'bg-cyan-50 text-cyan-600 dark:bg-cyan-500/15 dark:text-cyan-400'
              }`}
            >
              <Route className="w-5 h-5" />
            </div>
            <div className="text-left min-w-0">
              <div className="text-[15px] font-bold text-slate-900 dark:text-white leading-tight flex items-center gap-1.5">
                <span>Border Hop</span>
                {continent === 'Oceania' && (
                  <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-white/[0.07] text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                    Global
                  </span>
                )}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate tabular-nums">
                {hardcore
                  ? borderRec.bestStreak > 0
                    ? `Endless · Best 🔥 ${borderRec.bestStreak} · ${borderRec.highScore.toLocaleString()} pts`
                    : 'Hardcore · Endless border chains'
                  : borderRec.gamesPlayed > 0
                    ? `Best ${borderRec.highScore.toLocaleString()} · 🔥 ${borderRec.bestStreak}`
                    : 'Travel country-to-country by land borders'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {hardcore ? (
              borderRec.bestStreak > 0 ? (
                <span className="px-2.5 py-0.5 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-300 text-xs font-bold tabular-nums">
                  {borderRec.bestStreak}🔥
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-300 text-[10px] font-extrabold uppercase">
                  1 Life
                </span>
              )
            ) : (
              borderRec.highScore > 0 && (
                <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 dark:bg-white/[0.06] dark:text-slate-300 text-xs font-semibold tabular-nums">
                  {borderRec.highScore.toLocaleString()}
                </span>
              )
            )}
            <ChevronRight className="w-5 h-5 text-slate-400 dark:text-slate-500" />
          </div>
        </button>

        {/* Full-Width Review Weak Spots Card on Bottom */}
        <button
          type="button"
          onClick={() => handleMode('weakSpots')}
          className="bento-btn w-full px-4 py-3.5 rounded-2xl border border-rose-200 bg-rose-50 dark:bg-rose-500/10 dark:border-rose-500/25 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 dark:bg-rose-500/20 dark:text-rose-400 flex items-center justify-center shrink-0">
              <Target className="w-5 h-5" />
            </div>
            <div className="text-left min-w-0">
              <div className="text-sm font-bold text-rose-950 dark:text-rose-100 leading-tight">
                Review Weak Spots
              </div>
              <div className="text-xs text-rose-700 dark:text-rose-300/80 mt-0.5 truncate">
                {weakList.length > 0
                  ? `${weakList.length} tricky ${weakList.length === 1 ? 'country' : 'countries'} ready to drill`
                  : 'Drill unseen & challenging countries'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {weakList.length > 0 && (
              <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-rose-500 text-white tabular-nums">
                {weakList.length}
              </span>
            )}
            <ChevronRight className="w-5 h-5 text-rose-500 dark:text-rose-400" />
          </div>
        </button>
      </main>
    </div>
  );
}
