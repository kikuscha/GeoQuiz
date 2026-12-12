import { useEffect } from 'react';
import {
  Award,
  Check,
  Clock,
  Flame,
  Home,
  RotateCcw,
  Skull,
  Sparkles,
  Target,
  Trophy,
  X,
} from 'lucide-react';
import { formatTimeMs, getModeRoundLabel, isHardcoreModeKey } from '../data/countryMeta.js';
import { FlagSvg } from './FlagSvg.jsx';
import { haptics } from '../utils/haptics.js';

export function RoundSummary({ result, onPlayAgain, onGoHome }) {
  const {
    mode,
    continent,
    score,
    bestStreak,
    timeMs,
    correctCount,
    totalCount,
    routesCleared,
    hardcore,
    hardcoreCleared,
    itemResults,
    newRecords,
    updatedRecord,
    newlyUnlockedAchievements = [],
  } = result;

  const isHardcore = Boolean(hardcore || isHardcoreModeKey(mode));
  const isEndlessBorder = mode === 'borderHop_hardcore';
  const isEndlessSurvival =
    mode === 'higherLower_hardcore' ||
    mode === 'borderBlitz_hardcore' ||
    mode === 'geoImpostor_hardcore';
  const accuracy = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;
  const anyNewRecord =
    newRecords.highScore ||
    newRecords.bestStreak ||
    newRecords.bestTime ||
    newRecords.bestAccuracy;

  // In Hardcore mode, show the newest items (including the fatal miss!) first so you see it immediately
  const displayResults = isHardcore ? [...itemResults].reverse() : itemResults;

  useEffect(() => {
    if (anyNewRecord || newlyUnlockedAchievements.length > 0) {
      haptics.record();
    }
  }, [anyNewRecord, newlyUnlockedAchievements.length]);

  const modeLabel = getModeRoundLabel(mode);

  return (
    <div className="h-full flex flex-col px-4 safe-top safe-bottom animate-fade-up">
      {/* Header Banner */}
      <div className="pt-2 pb-3 text-center shrink-0">
        {anyNewRecord ? (
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/35 text-amber-600 dark:text-amber-300 text-xs font-bold uppercase tracking-wider mb-2 animate-pop">
            <Sparkles className="w-3.5 h-3.5" />
            <span>New Record!</span>
          </div>
        ) : (
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-200/70 dark:bg-white/[0.06] text-slate-600 dark:text-slate-300 text-xs font-semibold mb-2">
            <span>{modeLabel}</span>
            <span>·</span>
            <span>{continent}</span>
          </div>
        )}

        <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center justify-center gap-2">
          {isHardcore && !hardcoreCleared && (
            <Skull className="w-6 h-6 text-rose-500 shrink-0" />
          )}
          <span>
            {isHardcore
              ? hardcoreCleared
                ? 'Flawless Hardcore Clear!'
                : 'Hardcore Run Ended'
              : accuracy >= 90
                ? 'Outstanding Run!'
                : accuracy >= 70
                  ? 'Great Session!'
                  : accuracy >= 50
                    ? 'Solid Practice!'
                    : 'Keep Drilling!'}
          </span>
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          {isEndlessBorder
            ? `${modeLabel} · ${continent} · ${routesCleared ?? 0} routes · ${correctCount} hops`
            : isEndlessSurvival
              ? `${modeLabel} · ${continent} · Survived ${correctCount} rounds`
              : isHardcore
                ? `${modeLabel} · ${continent} · Cleared ${correctCount}/${totalCount}`
                : `${modeLabel} · ${continent} · ${correctCount}/${totalCount} correct`}
        </p>
      </div>

      {/* Newly Unlocked Achievements Celebration Banner */}
      {newlyUnlockedAchievements.length > 0 && (
        <section className="mb-2.5 rounded-2xl border border-amber-400/45 bg-gradient-to-r from-amber-500/15 via-yellow-500/10 to-emerald-500/10 p-3 space-y-1.5 shrink-0 animate-pop">
          <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-300">
            <Award className="w-3.5 h-3.5" />
            <span>
              {newlyUnlockedAchievements.length === 1
                ? 'Achievement Unlocked!'
                : `${newlyUnlockedAchievements.length} Achievements Unlocked!`}
            </span>
          </div>
          <div className="space-y-1">
            {newlyUnlockedAchievements.map((ach) => (
              <div key={ach.id} className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-slate-900 dark:text-white truncate">
                  {ach.title}
                </span>
                <span className="text-slate-600 dark:text-slate-300 truncate text-right">
                  {ach.desc}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 2x2 Bento Metrics Grid */}
      <section className="grid grid-cols-2 gap-2.5 shrink-0">
        <MetricTile
          label="Score"
          value={score.toLocaleString()}
          sub={`Best: ${updatedRecord.highScore.toLocaleString()}`}
          icon={<Trophy className="w-4 h-4 text-indigo-500 dark:text-indigo-400" />}
          isNew={newRecords.highScore}
        />
        <MetricTile
          label={isEndlessBorder ? 'Routes' : isEndlessSurvival ? 'Survived' : isHardcore ? 'Cleared' : 'Accuracy'}
          value={
            isEndlessBorder
              ? String(routesCleared ?? 0)
              : isEndlessSurvival
                ? String(correctCount)
                : isHardcore
                  ? `${correctCount}/${totalCount}`
                  : `${accuracy}%`
          }
          sub={
            isEndlessBorder
              ? `${correctCount} border hops`
              : isEndlessSurvival
                ? `Best streak: ${updatedRecord.bestStreak}`
                : isHardcore
                  ? `Best: ${updatedRecord.bestStreak}/${totalCount}`
                  : `Best: ${updatedRecord.bestAccuracy}%`
          }
          icon={<Target className="w-4 h-4 text-emerald-500 dark:text-emerald-400" />}
          isNew={isHardcore ? newRecords.bestStreak : newRecords.bestAccuracy}
        />
        <MetricTile
          label="Best Streak"
          value={String(bestStreak)}
          sub={`Record: ${updatedRecord.bestStreak}`}
          icon={<Flame className="w-4 h-4 text-amber-500 dark:text-amber-400 fill-current" />}
          isNew={newRecords.bestStreak}
        />
        <MetricTile
          label="Round Time"
          value={formatTimeMs(timeMs)}
          sub={`Best: ${formatTimeMs(updatedRecord.bestTimeMs)}`}
          icon={<Clock className="w-4 h-4 text-cyan-500 dark:text-cyan-400" />}
          isNew={newRecords.bestTime}
        />
      </section>

      {/* Scrollable Per-Country Recap List */}
      <section className="flex-1 min-h-0 mt-3 rounded-2xl border border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#141B2D] flex flex-col overflow-hidden shadow-sm dark:shadow-none">
        <div className="px-3.5 py-2.5 border-b border-slate-200/80 dark:border-white/[0.06] flex items-center justify-between shrink-0">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Round Breakdown
          </span>
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Mastery updated
          </span>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-white/[0.05]">
          {displayResults.map((item, idx) => (
            <div key={`${item.iso2}-${idx}`} className="px-3.5 py-2.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <FlagSvg
                  svg={item.country.flagSvg}
                  name={item.country.name}
                  className="w-8 h-6 rounded-md border border-black/10 dark:border-white/10 shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {item.country.name}
                  </div>
                  {item.detail && (
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {item.detail}
                    </div>
                  )}
                </div>
              </div>

              <span
                className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                  item.correct
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                    : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                }`}
              >
                {item.correct ? <Check className="w-3.5 h-3.5" strokeWidth={3} /> : <X className="w-3.5 h-3.5" strokeWidth={3} />}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Bottom Thumb-Zone CTAs */}
      <footer className="pt-3 flex gap-2.5 shrink-0">
        <button
          type="button"
          onClick={() => {
            haptics.tap();
            onGoHome();
          }}
          className="bento-btn h-14 px-5 rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#141B2D] text-slate-700 dark:text-slate-200 font-semibold text-sm flex items-center justify-center gap-2 shadow-sm dark:shadow-none"
        >
          <Home className="w-4 h-4" />
          <span>Home</span>
        </button>

        <button
          type="button"
          onClick={() => {
            haptics.tap();
            onPlayAgain();
          }}
          className="bento-btn flex-1 h-14 rounded-2xl bg-gradient-to-r from-indigo-600 to-cyan-600 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/25"
        >
          <RotateCcw className="w-4 h-4" />
          <span>Play Again</span>
        </button>
      </footer>
    </div>
  );
}

function MetricTile({ label, value, sub, icon, isNew }) {
  return (
    <div
      className={`rounded-2xl border p-3.5 relative ${
        isNew
          ? 'border-amber-400/50 bg-amber-50/70 dark:bg-amber-500/[0.09] dark:border-amber-400/40'
          : 'border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#141B2D] shadow-sm dark:shadow-none'
      }`}
    >
      <div className="flex items-center justify-between gap-1 mb-1">
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</span>
        {isNew ? (
          <span className="px-1.5 py-0.5 rounded-md bg-amber-500 text-white text-[10px] font-extrabold uppercase tracking-wide">
            NEW RECORD!
          </span>
        ) : (
          icon
        )}
      </div>
      <div className="text-xl font-bold text-slate-900 dark:text-white tabular-nums leading-tight">
        {value}
      </div>
      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">{sub}</div>
    </div>
  );
}
