import { useEffect, useRef, useState } from 'react';
import { Check, Clock, Flame, X } from 'lucide-react';
import {
  FLAG_ROUND_OPTIONS,
  filterByContinent,
  formatTimeMs,
  getFlagsRecordKey,
  pickDistractors,
  resolveEffectiveFlagsLength,
  shuffle,
} from '../data/countryMeta.js';
import { getWeakCountries } from '../utils/storage.js';
import { CountrySilhouette, FlagSvg } from './FlagSvg.jsx';
import { haptics } from '../utils/haptics.js';

const DEFAULT_ROUND_LENGTH = 10;

function resolveTargetCount(mode, flagsLength, poolSize) {
  if (mode !== 'flags') return Math.min(DEFAULT_ROUND_LENGTH, poolSize);
  if (flagsLength === 'all') return poolSize;
  return Math.min(Number(flagsLength) || DEFAULT_ROUND_LENGTH, poolSize);
}

function buildQuestions(mode, countries, continent, mastery, flagsLength) {
  const pool = filterByContinent(countries, continent);
  const count = resolveTargetCount(mode, flagsLength, pool.length);

  let targets = [];

  if (mode === 'weakSpots') {
    const weakEntries = getWeakCountries(countries, mastery, continent);
    targets = weakEntries.slice(0, count).map((w) => ({
      country: w.country,
      weakBadge: `${w.country.iso2} · ${Math.round(w.acc * 100)}% acc`,
    }));

    if (targets.length < count) {
      const used = new Set(targets.map((t) => t.country.iso2));
      // Shuffle first with unbiased Fisher-Yates so ties are truly randomized, then prefer least-seen
      const remaining = shuffle(pool.filter((c) => !used.has(c.iso2))).sort((a, b) => {
        const ma = mastery?.[a.iso2];
        const mb = mastery?.[b.iso2];
        const seenA = ma ? ma.correct + ma.missed : 0;
        const seenB = mb ? mb.correct + mb.missed : 0;
        return seenA - seenB;
      });

      for (const c of remaining.slice(0, count - targets.length)) {
        targets.push({ country: c, weakBadge: 'Practice drill' });
      }
    }
    // Shuffle the order of weak-spot targets so drills don't follow a predictable sequence
    targets = shuffle(targets);
  } else {
    targets = shuffle(pool)
      .slice(0, count)
      .map((c) => ({ country: c, weakBadge: null }));
  }

  let recentDistractorIsos = new Set();

  return targets.map((t, idx) => {
    const kind =
      mode === 'weakSpots'
        ? idx % 2 === 0
          ? 'flags'
          : 'shapes'
        : mode;

    const choices = pickDistractors(t.country, pool, countries, 3, recentDistractorIsos);
    recentDistractorIsos = new Set(
      choices.filter((c) => c.iso2 !== t.country.iso2).map((c) => c.iso2)
    );

    return {
      country: t.country,
      kind,
      weakBadge: t.weakBadge,
      choices,
    };
  });
}

export function QuizFlagsShapes({
  mode,
  countries,
  continent,
  mastery,
  flagsLength = 10,
  onChangeFlagsLength,
  onExit,
  onComplete,
}) {
  const poolSize = filterByContinent(countries, continent).length;
  const effectiveFlagsLength = resolveEffectiveFlagsLength(flagsLength, poolSize);

  // Generated fresh per mounted round with unbiased Fisher-Yates randomization
  const [questions] = useState(() =>
    buildQuestions(mode, countries, continent, mastery, effectiveFlagsLength)
  );

  const [qIndex, setQIndex] = useState(0);
  const [selectedIso, setSelectedIso] = useState(null);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [score, setScore] = useState(0);
  const [popStreak, setPopStreak] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);

  const startTimeRef = useRef(Date.now());
  const resultsRef = useRef([]);
  const timeoutRef = useRef(null);

  useEffect(() => {
    startTimeRef.current = Date.now();
    const interval = setInterval(() => {
      setElapsedMs(Date.now() - startTimeRef.current);
    }, 100);
    return () => {
      clearInterval(interval);
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  const current = questions[qIndex];
  const progressPct = ((qIndex + (selectedIso ? 1 : 0)) / questions.length) * 100;

  const handleAnswer = (choice) => {
    if (selectedIso !== null) return;

    const isCorrect = choice.iso2 === current.country.iso2;
    setSelectedIso(choice.iso2);

    const nextStreak = isCorrect ? streak + 1 : 0;
    const nextBestStreak = Math.max(bestStreak, nextStreak);
    const pointsEarned = isCorrect ? 100 + Math.min(nextStreak - 1, 5) * 15 : 0;
    const nextScore = score + pointsEarned;

    setStreak(nextStreak);
    setBestStreak(nextBestStreak);
    setScore(nextScore);

    if (isCorrect) {
      setPopStreak(true);
      haptics.correct();
    } else {
      setPopStreak(false);
      haptics.wrong();
    }

    resultsRef.current.push({
      iso2: current.country.iso2,
      country: current.country,
      correct: isCorrect,
      detail:
        current.kind === 'shapes'
          ? `Shape · Capital: ${current.country.capital}`
          : `Flag · Capital: ${current.country.capital}`,
    });

    timeoutRef.current = setTimeout(() => {
      setPopStreak(false);
      if (qIndex + 1 >= questions.length) {
        const finalTime = Date.now() - startTimeRef.current;
        const correctCount = resultsRef.current.filter((r) => r.correct).length;
        const recordModeKey = mode === 'flags' ? getFlagsRecordKey(effectiveFlagsLength) : mode;
        onComplete({
          mode: recordModeKey,
          continent,
          score: nextScore,
          bestStreak: nextBestStreak,
          timeMs: finalTime,
          correctCount,
          totalCount: questions.length,
          itemResults: resultsRef.current,
        });
      } else {
        setSelectedIso(null);
        setQIndex((prev) => prev + 1);
      }
    }, isCorrect ? 680 : 1050);
  };

  const getTileTextSize = (name) => {
    if (name.length > 19) return 'text-xs leading-snug';
    if (name.length > 13) return 'text-sm leading-snug';
    return 'text-[15px] leading-snug';
  };

  return (
    <div className="h-full flex flex-col px-4 safe-top safe-bottom">
      {/* Top Quiz Header */}
      <header className="pt-1 pb-2 space-y-2.5 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              haptics.tap();
              onExit();
            }}
            aria-label="Exit quiz"
            className="bento-btn w-10 h-10 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#141B2D] flex items-center justify-center text-slate-600 dark:text-slate-300 shadow-sm dark:shadow-none shrink-0"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="px-3 py-1.5 rounded-full border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#141B2D] text-xs font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-2 shadow-sm dark:shadow-none">
            <span>{continent}</span>
            <span className="text-slate-300 dark:text-slate-600">·</span>
            <span className="tabular-nums">
              <strong className="text-slate-900 dark:text-white">{qIndex + 1}</strong>/{questions.length}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div className="flex items-center gap-1 px-2.5 py-1.5 rounded-full border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#141B2D] text-xs font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
              <Clock className="w-3.5 h-3.5 text-cyan-500 dark:text-cyan-400" />
              <span>{formatTimeMs(elapsedMs)}</span>
            </div>

            <div
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-full border text-xs font-bold tabular-nums ${
                streak > 0
                  ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-400/25'
                  : 'bg-white text-slate-500 border-slate-200 dark:bg-[#141B2D] dark:text-slate-400 dark:border-white/[0.08]'
              } ${popStreak ? 'animate-pop' : ''}`}
            >
              <Flame className="w-3.5 h-3.5 fill-current" />
              <span>{streak}</span>
            </div>
          </div>
        </div>

        {/* Quick 10 / 30 / 50 / All Round Length Switcher inside Flags Quiz */}
        {mode === 'flags' && onChangeFlagsLength && (
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Round Size
            </span>
            <div className="inline-flex rounded-full border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#141B2D] p-0.5 text-[11px] font-semibold">
              {FLAG_ROUND_OPTIONS.map((opt) => {
                const disabled = opt !== 'all' && opt >= poolSize;
                const active = effectiveFlagsLength === opt;
                const label = opt === 'all' ? `All (${poolSize})` : String(opt);
                return (
                  <button
                    key={String(opt)}
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      if (!active && !disabled) {
                        haptics.tap();
                        onChangeFlagsLength(opt);
                      }
                    }}
                    className={`px-2.5 py-1 rounded-full transition-colors ${
                      active
                        ? 'bg-slate-900 text-white dark:bg-indigo-500 dark:text-white'
                        : disabled
                          ? 'text-slate-300 dark:text-slate-600 cursor-not-allowed'
                          : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Slim Glowing Progress Bar */}
        <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-cyan-400 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </header>

      {/* Upper Visual Prompt Bento Stage */}
      <section className="flex-1 flex flex-col items-center justify-center py-2 min-h-0">
        <div
          key={`${current.country.iso2}-${qIndex}`}
          className="w-full rounded-3xl border border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#141B2D] p-5 shadow-sm dark:shadow-none flex flex-col items-center animate-fade-up"
        >
          {current.weakBadge && (
            <span className="mb-3 px-2.5 py-0.5 rounded-full bg-rose-500/10 border border-rose-500/25 text-rose-600 dark:text-rose-300 text-[11px] font-semibold">
              {current.weakBadge}
            </span>
          )}

          {current.kind === 'flags' ? (
            <FlagSvg
              svg={current.country.flagSvg}
              name="Mystery country"
              className="w-full max-w-[248px] aspect-[4/3] rounded-2xl shadow-md border border-black/10 dark:border-white/10"
            />
          ) : (
            <div className="w-full max-w-[224px] aspect-square rounded-2xl bg-slate-50 dark:bg-[#0E1424] border border-slate-200/80 dark:border-white/[0.06] p-3 flex items-center justify-center">
              <CountrySilhouette
                path={current.country.silhouettePath}
                name="Mystery country"
                className="w-full h-full"
              />
            </div>
          )}

          <p className="mt-3.5 text-xs font-medium text-slate-500 dark:text-slate-400">
            {current.kind === 'flags'
              ? 'Identify this sovereign flag'
              : 'Identify this country silhouette'}
          </p>
        </div>
      </section>

      {/* Lower Thumb-Zone 2x2 Bento Touch Answer Grid */}
      <section className="pt-2 pb-1 shrink-0">
        <div className="grid grid-cols-2 gap-3">
          {current.choices.map((choice) => {
            const isTarget = choice.iso2 === current.country.iso2;
            const isPicked = selectedIso === choice.iso2;

            let tileStyle =
              'bg-white border-slate-200 text-slate-900 shadow-sm dark:bg-[#141B2D] dark:border-white/[0.09] dark:text-slate-100 dark:shadow-none';
            let anim = '';
            let badge = null;

            if (selectedIso !== null) {
              if (isTarget) {
                tileStyle =
                  'bg-emerald-50 border-emerald-500 text-emerald-950 dark:bg-emerald-500/20 dark:border-emerald-400 dark:text-emerald-100';
                anim = isPicked ? 'animate-pop' : '';
                badge = (
                  <span className="w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center">
                    <Check className="w-3.5 h-3.5" strokeWidth={3} />
                  </span>
                );
              } else if (isPicked) {
                tileStyle =
                  'bg-rose-50 border-rose-500 text-rose-950 dark:bg-rose-500/20 dark:border-rose-400 dark:text-rose-100';
                anim = 'animate-shake';
                badge = (
                  <span className="w-5 h-5 rounded-full bg-rose-500 text-white flex items-center justify-center">
                    <X className="w-3.5 h-3.5" strokeWidth={3} />
                  </span>
                );
              } else {
                tileStyle =
                  'bg-slate-100/70 border-slate-200/60 text-slate-400 dark:bg-[#141B2D]/40 dark:border-white/[0.04] dark:text-slate-500';
              }
            }

            return (
              <button
                key={choice.iso2}
                type="button"
                disabled={selectedIso !== null}
                onClick={() => handleAnswer(choice)}
                className={`bento-btn ${anim} min-h-[104px] p-4 rounded-2xl border text-left flex flex-col justify-between ${tileStyle}`}
              >
                <div className="flex justify-end h-5">{badge}</div>
                <div className={`font-bold ${getTileTextSize(choice.name)}`}>
                  {choice.name}
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
