import { useState } from 'react';
import {
  ArrowUpDown,
  Award,
  Check,
  Clock,
  Compass,
  Crown,
  Flag,
  Flame,
  Globe,
  Lock,
  Map as MapIcon,
  Radar,
  Route,
  Search,
  Skull,
  Sparkles,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import { CONTINENTS, formatTimeMs } from '../data/countryMeta.js';
import { getModeRecord } from '../utils/storage.js';
import { computeRegionMastery, evaluateAchievements } from '../utils/achievements.js';
import { haptics } from '../utils/haptics.js';

const ICON_MAP = {
  globe: Globe,
  sparkles: Sparkles,
  flame: Flame,
  zap: Zap,
  compass: Compass,
  map: MapIcon,
  clock: Clock,
  route: Route,
  award: Award,
  crown: Crown,
  trophy: Trophy,
  skull: Skull,
};

const TIER_STYLES = {
  starter: {
    badge: 'bg-sky-500/15 text-sky-600 dark:text-sky-300 border-sky-400/30',
    icon: 'bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400',
  },
  skill: {
    badge: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 border-indigo-400/30',
    icon: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400',
  },
  mastery: {
    badge: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-400/30',
    icon: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400',
  },
  hardcore: {
    badge: 'bg-rose-500/15 text-rose-600 dark:text-rose-300 border-rose-400/30',
    icon: 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400',
  },
};

export function RecordsModal({ countries, save, initialContinent, initialHardcore, onClose }) {
  const [tab, setTab] = useState('records'); // 'records' | 'achievements'
  const [region, setRegion] = useState(initialContinent || 'All');
  const [recordMode, setRecordMode] = useState(initialHardcore ? 'hc' : 'std');

  const mastery = computeRegionMastery(countries, save.mastery, region);
  const masteryPct = mastery.total > 0 ? Math.round((mastery.mastered / mastery.total) * 100) : 0;

  const achievements = evaluateAchievements(save);
  const unlockedCount = achievements.filter((a) => a.unlocked).length;
  const achPct = Math.round((unlockedCount / achievements.length) * 100);

  const standardRows = [
    { key: 'flags', label: 'Flags (10)', Icon: Flag, tint: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400' },
    { key: 'flags_30', label: 'Flags (30)', Icon: Flag, tint: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400' },
    { key: 'flags_50', label: 'Flags (50)', Icon: Flag, tint: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400' },
    { key: 'flags_all', label: 'Flags (All)', Icon: Flag, tint: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400' },
    { key: 'shapes', label: 'Country Shapes', Icon: MapIcon, tint: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400' },
    { key: 'capitals', label: 'Capitals Match', Icon: Zap, tint: 'bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-400' },
    { key: 'borderHop', label: 'Border Hop', Icon: Route, tint: 'bg-cyan-50 text-cyan-600 dark:bg-cyan-500/15 dark:text-cyan-400' },
    { key: 'borderBlitz', label: 'Border Blitz', Icon: Radar, tint: 'bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-400' },
    { key: 'geoImpostor', label: 'Geo Impostor', Icon: Search, tint: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400' },
  ];

  const hardcoreRows = [
    { key: 'flags_hardcore', label: 'Flags · Hardcore', Icon: Flag, tint: 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400' },
    { key: 'shapes_hardcore', label: 'Shapes · Hardcore', Icon: MapIcon, tint: 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400' },
    { key: 'capitals_hardcore', label: 'Capitals · Hardcore', Icon: Zap, tint: 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400' },
    { key: 'borderHop_hardcore', label: 'Border Hop · Hardcore', Icon: Route, tint: 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400' },
    { key: 'borderBlitz_hardcore', label: 'Border Blitz · Hardcore', Icon: Radar, tint: 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400' },
    { key: 'geoImpostor_hardcore', label: 'Geo Impostor · Hardcore', Icon: Search, tint: 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400' },
  ];

  const rows = recordMode === 'hc' ? hardcoreRows : standardRows;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-3"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[420px] max-h-[88dvh] flex flex-col rounded-3xl border border-slate-200 dark:border-white/[0.1] bg-[#F3F5FA] dark:bg-[#0E1424] p-4 shadow-2xl animate-fade-up safe-bottom">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <Trophy className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white leading-tight">
                Records & Achievements
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {unlockedCount}/{achievements.length} badges unlocked
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              haptics.tap();
              onClose();
            }}
            aria-label="Close records"
            className="bento-btn w-9 h-9 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#141B2D] flex items-center justify-center text-slate-600 dark:text-slate-300"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Main 2-Tab Switcher */}
        <div className="grid grid-cols-2 gap-1.5 bg-slate-200/70 dark:bg-[#0B0F1A] p-1 rounded-2xl mb-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              haptics.tap();
              setTab('records');
            }}
            className={`bento-btn py-2 rounded-xl text-xs font-bold transition-colors ${
              tab === 'records'
                ? 'bg-white dark:bg-[#1C253D] text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            Records
          </button>
          <button
            type="button"
            onClick={() => {
              haptics.tap();
              setTab('achievements');
            }}
            className={`bento-btn py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
              tab === 'achievements'
                ? 'bg-white dark:bg-[#1C253D] text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Award className="w-3.5 h-3.5 text-amber-500" />
            <span>Achievements ({unlockedCount}/{achievements.length})</span>
          </button>
        </div>

        {/* Tab 1: Per-Mode Records */}
        {tab === 'records' ? (
          <div className="flex-1 min-h-0 flex flex-col gap-2.5 overflow-hidden">
            {/* Region Filter Strip */}
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar shrink-0 pb-0.5">
              {CONTINENTS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    haptics.tap();
                    setRegion(c);
                  }}
                  className={`bento-btn shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold border ${
                    region === c
                      ? 'bg-slate-900 text-white border-slate-900 dark:bg-indigo-500 dark:text-white dark:border-indigo-400'
                      : 'bg-white text-slate-600 border-slate-200 dark:bg-[#141B2D] dark:text-slate-300 dark:border-white/[0.08]'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>

            {/* Compact Region Mastery Bar */}
            <div className="rounded-2xl border border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#141B2D] p-3 space-y-1.5 shrink-0">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-900 dark:text-white">
                  {region} Mastery
                </span>
                <span className="font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                  <strong className="text-emerald-600 dark:text-emerald-400">{mastery.mastered}</strong>/{mastery.total} mastered · {mastery.explored} seen
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-cyan-400 to-emerald-400 transition-all duration-300"
                  style={{ width: `${masteryPct}%` }}
                />
              </div>
            </div>

            {/* Standard vs Hardcore Records Switch */}
            <div className="grid grid-cols-2 gap-1.5 bg-slate-200/60 dark:bg-[#0B0F1A] p-1 rounded-xl shrink-0">
              <button
                type="button"
                onClick={() => {
                  haptics.tap();
                  setRecordMode('std');
                }}
                className={`py-1.5 rounded-lg text-xs font-bold ${
                  recordMode === 'std'
                    ? 'bg-white dark:bg-[#1C253D] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                Standard
              </button>
              <button
                type="button"
                onClick={() => {
                  haptics.tap();
                  setRecordMode('hc');
                }}
                className={`py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1 ${
                  recordMode === 'hc'
                    ? 'bg-gradient-to-r from-rose-600 to-amber-500 text-white'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Skull className="w-3.5 h-3.5" />
                <span>Hardcore</span>
              </button>
            </div>

            {/* Scrollable Per-Mode Records List */}
            <div className="flex-1 overflow-y-auto space-y-2 pr-0.5">
              {rows.map(({ key, label, Icon, tint }) => {
                const rec = getModeRecord(save, key, region);
                const played = rec.gamesPlayed > 0;
                return (
                  <div
                    key={key}
                    className="rounded-2xl border border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#141B2D] px-3.5 py-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${tint}`}>
                        <Icon className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {label}
                        </div>
                        {played ? (
                          <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                            Score {rec.highScore.toLocaleString()} · {rec.bestTimeMs ? formatTimeMs(rec.bestTimeMs) : `${rec.bestAccuracy}%`}
                          </div>
                        ) : (
                          <div className="text-xs text-slate-400 dark:text-slate-500">
                            Not played yet
                          </div>
                        )}
                      </div>
                    </div>

                    {played ? (
                      <div className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300 text-xs font-bold tabular-nums shrink-0">
                        <Flame className="w-3.5 h-3.5 fill-current" />
                        <span>{rec.bestStreak}</span>
                      </div>
                    ) : (
                      <span className="text-xs font-semibold text-slate-300 dark:text-slate-600">—</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          /* Tab 2: Achievements */
          <div className="flex-1 min-h-0 flex flex-col gap-2.5 overflow-hidden">
            {/* Overall Unlock Bar */}
            <div className="rounded-2xl border border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#141B2D] p-3 space-y-1.5 shrink-0">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-900 dark:text-white">Badge Collection</span>
                <span className="font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                  {unlockedCount} / {achievements.length} ({achPct}%)
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-500 via-yellow-400 to-emerald-400 transition-all duration-300"
                  style={{ width: `${achPct}%` }}
                />
              </div>
            </div>

            {/* Scrollable Achievements List (Unlocked First!) */}
            <div className="flex-1 overflow-y-auto space-y-2 pr-0.5">
              {[...achievements]
                .sort((a, b) => Number(b.unlocked) - Number(a.unlocked))
                .map((ach) => {
                  const IconComp = ICON_MAP[ach.icon] || Trophy;
                  const style = TIER_STYLES[ach.tier] || TIER_STYLES.starter;
                  const progPct =
                    ach.target > 0 ? Math.min(100, Math.round((ach.current / ach.target) * 100)) : 0;

                  return (
                    <div
                      key={ach.id}
                      className={`rounded-2xl border p-3 flex items-center gap-3 ${
                        ach.unlocked
                          ? 'border-slate-200/90 dark:border-white/[0.1] bg-white dark:bg-[#141B2D]'
                          : 'border-slate-200/60 dark:border-white/[0.05] bg-white/60 dark:bg-[#141B2D]/50 opacity-80'
                      }`}
                    >
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                          ach.unlocked
                            ? style.icon
                            : 'bg-slate-100 text-slate-400 dark:bg-white/[0.05] dark:text-slate-500'
                        }`}
                      >
                        {ach.unlocked ? (
                          <IconComp className="w-5 h-5" />
                        ) : (
                          <Lock className="w-4 h-4" />
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                            {ach.title}
                          </span>
                          {ach.unlocked ? (
                            <span
                              className={`px-2 py-0.5 rounded-full border text-[10px] font-extrabold uppercase tracking-wide flex items-center gap-0.5 shrink-0 ${style.badge}`}
                            >
                              <Check className="w-3 h-3" strokeWidth={3} />
                              <span>Unlocked</span>
                            </span>
                          ) : (
                            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                              {ach.current}/{ach.target}
                            </span>
                          )}
                        </div>

                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                          {ach.desc}
                        </p>

                        {!ach.unlocked && ach.target > 1 && (
                          <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-indigo-500/70 dark:bg-indigo-400/70"
                              style={{ width: `${progPct}%` }}
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
