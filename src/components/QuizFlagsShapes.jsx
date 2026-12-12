import { useEffect, useRef, useState } from 'react';
import { Check, Clock, Flame, Skull, X } from 'lucide-react';
import {
  FLAG_ROUND_OPTIONS,
  filterByContinent,
  filterForShapes,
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

function resolveTargetCount(mode, flagsLength, poolSize, hardcore) {
  if (hardcore && (mode === 'flags' || mode === 'shapes')) return poolSize;
  if (mode !== 'flags') return Math.min(DEFAULT_ROUND_LENGTH, poolSize);
  if (flagsLength === 'all') return poolSize;
  return Math.min(Number(flagsLength) || DEFAULT_ROUND_LENGTH, poolSize);
}

function buildQuestions(mode, countries, continent, mastery, flagsLength, hardcore) {
  const pool =
    mode === 'shapes'
      ? filterForShapes(countries, continent)
      : filterByContinent(countries, continent);
  const count = resolveTargetCount(mode, flagsLength, pool.length, hardcore);

  let targets = [];

  if (mode === 'weakSpots') {
    const weakEntries = getWeakCountries(countries, mastery, continent);
    targets = weakEntries.slice(0, count).map((w) => ({
      country: w.country,
      weakBadge: `${w.country.iso2} · ${Math.round(w.acc * 100)}% acc`,
    }));

    if (targets.length < count) {
      const used = new Set(targets.map((t) => t.country.iso2));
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
    targets = shuffle(targets);
  } else {
    targets = shuffle(pool)
      .slice(0, count)
      .map((c) => ({ country: c, weakBadge: null }));
  }

  let recentDistractorIsos = new Set();

  return targets.map((t, idx) => {
    const canShowShape = t.country.shapeQuiz !== false;
    const kind =
      mode === 'weakSpots'
        ? idx % 2 === 0 || !canShowShape
          ? 'flags'
          : 'shapes'
        : mode;

    // In Hardcore mode, once the player hits a streak of 20 (index >= 20), escalate from 4 to 6 choices
    const distractorCount = hardcore && idx >= 20 ? 5 : 3;
    const choices = pickDistractors(
      t.country,
      pool,
      countries,
      distractorCount,
      recentDistractorIsos
    );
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
  hardcore = false,
  flagsLength = 10,
  onChangeFlagsLength,
  onExit,
  onComplete,
}) {
  const poolSize =
    mode === 'shapes'
      ? filterForShapes(countries, continent).length
      : filterByContinent(countries, continent).length;
  const isHardcore = hardcore && (mode === 'flags' || mode === 'shapes');
  const effectiveFlagsLength = resolveEffectiveFlagsLength(flagsLength, poolSize);

  const [questions] = useState(() =>
    buildQuestions(mode, countries, continent, mastery, effectiveFlagsLength, isHardcore)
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
  const isSixChoiceTier = isHardcore && current.choices.length >= 6;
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

    const isHardcoreFail = isHardcore && !isCorrect;
    const isLastQuestion = qIndex + 1 >= questions.length;

    timeoutRef.current = setTimeout(() => {
      setPopStreak(false);
      if (isHardcoreFail || isLastQuestion) {
        const finalTime = Date.now() - startTimeRef.current;
        const correctCount = resultsRef.current.filter((r) => r.correct).length;
        const recordModeKey = isHardcore
          ? `${mode}_hardcore`
          : mode === 'flags'
            ? getFlagsRecordKey(effectiveFlagsLength)
            : mode;

        onComplete({
          mode: recordModeKey,
          continent,
          score: nextScore,
          bestStreak: nextBestStreak,
          timeMs: finalTime,
          correctCount,
          totalCount: questions.length,
          hardcore: isHardcore,
          hardcoreCleared: isHardcore && !isHardcoreFail && correctCount === questions.length,
          itemResults: resultsRef.current,
        });
      } else {
        setSelectedIso(null);
        setQIndex((prev) => prev + 1);
      }
    }, isCorrect ? 640 : 1050);
  };

  const getTileTextSize = (name, compact = false) => {
    if (compact) {
      if (name.length > 20) return 'text-xs leading-tight';
      if (name.length > 13) return 'text-[14px] leading-tight';
      return 'text-[15px] leading-tight';
    }
    if (name.length > 20) return 'text-sm leading-tight';
    if (name.length > 13) return 'text-[16px] leading-tight';
    return 'text-[18px] leading-tight';
  };

  return (
    <div className="h-full flex flex-col px-4 safe-top safe-bottom">
      {/* Top Quiz Header */}
      <header className="pt-1 pb-2 space-y-2 shrink-0">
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

          <div className="px-3 py-1.5 rounded-full border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#141B2D] text-xs font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1.5 shadow-sm dark:shadow-none">
            {isHardcore && (
              <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400 font-bold">
                <Skull className="w-3.5 h-3.5" />
                <span>HC</span>
                <span className="text-slate-300 dark:text-slate-600">·</span>
              </span>
            )}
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

        {/* Quick 10 / 30 / 50 / All Switcher in Standard Flags Mode (or Hardcore Sudden-Death Banner) */}
        {isHardcore ? (
          <div
            className={`flex items-center justify-center gap-1.5 py-1 px-3 rounded-full border text-[11px] font-bold ${
              isSixChoiceTier
                ? 'bg-amber-500/15 border-amber-400/40 text-amber-700 dark:text-amber-300 animate-pop'
                : 'bg-rose-500/10 border-rose-500/25 text-rose-600 dark:text-rose-300'
            }`}
          >
            <Skull className="w-3.5 h-3.5" />
            <span>
              {isSixChoiceTier
                ? `Hardcore Tier 2 · 6 choices active! · Clear all ${questions.length}`
                : `Hardcore · 1 mistake ends run · 6 choices at 20🔥`}
            </span>
          </div>
        ) : (
          mode === 'flags' &&
          onChangeFlagsLength && (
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
          )
        )}

        {/* Slim Glowing Progress Bar */}
        <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              isHardcore
                ? 'bg-gradient-to-r from-rose-500 to-amber-400'
                : 'bg-gradient-to-r from-indigo-500 to-cyan-400'
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </header>

      {/* Upper Visual Prompt Bento Stage (Full, Generous Showcase) */}
      <section className="flex-1 flex flex-col items-center justify-center py-2 min-h-0">
        <div
          key={`${current.country.iso2}-${qIndex}`}
          className="w-full rounded-3xl border border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#141B2D] px-4 py-4 shadow-sm dark:shadow-none flex flex-col items-center animate-fade-up"
        >
          {current.weakBadge && (
            <span className="mb-2.5 px-2.5 py-0.5 rounded-full bg-rose-500/10 border border-rose-500/25 text-rose-600 dark:text-rose-300 text-[11px] font-semibold">
              {current.weakBadge}
            </span>
          )}

          {current.kind === 'flags' ? (
            <FlagSvg
              svg={current.country.flagSvg}
              name="Mystery country"
              className="w-full max-w-[308px] aspect-[4/3] rounded-2xl shadow-md border border-black/10 dark:border-white/10"
            />
          ) : (
            <div className="w-full max-w-[276px] aspect-square rounded-2xl bg-slate-50 dark:bg-[#0E1424] border border-slate-200/80 dark:border-white/[0.06] p-2 flex items-center justify-center">
              <CountrySilhouette
                path={current.country.silhouettePath}
                name="Mystery country"
                className="w-full h-full"
              />
            </div>
          )}
        </div>
      </section>

      {/* Lower Thumb-Zone 2x2 (or 2x3 at Hardcore Streak 20+) Bento Touch Answer Grid */}
      <section className="pt-2 pb-1 shrink-0">
        <div className={`grid grid-cols-2 ${isSixChoiceTier ? 'gap-2' : 'gap-2.5'}`}>
          {current.choices.map((choice) => {
            const isTarget = choice.iso2 === current.country.iso2;
            const isPicked = selectedIso === choice.iso2;

            let tileStyle =
              'bg-white border-slate-200 text-slate-900 shadow-sm dark:bg-[#141B2D] dark:border-white/[0.1] dark:text-slate-100 dark:shadow-none';
            let anim = '';
            let badge = null;

            if (selectedIso !== null) {
              if (isTarget) {
                tileStyle =
                  'bg-emerald-50 border-emerald-500 text-emerald-950 dark:bg-emerald-500/20 dark:border-emerald-400 dark:text-emerald-100';
                anim = isPicked ? 'animate-pop' : '';
                badge = (
                  <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center">
                    <Check className="w-3.5 h-3.5" strokeWidth={3} />
                  </span>
                );
              } else if (isPicked) {
                tileStyle =
                  'bg-rose-50 border-rose-500 text-rose-950 dark:bg-rose-500/20 dark:border-rose-400 dark:text-rose-100';
                anim = 'animate-shake';
                badge = (
                  <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-rose-500 text-white flex items-center justify-center">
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
                className={`bento-btn ${anim} relative rounded-2xl border flex items-center justify-center text-center ${
                  isSixChoiceTier ? 'min-h-[62px] px-2.5 py-2' : 'min-h-[84px] px-3 py-3'
                } ${tileStyle}`}
              >
                {badge}
                <span className={`font-bold break-words ${getTileTextSize(choice.name, isSixChoiceTier)}`}>
                  {choice.name}
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
