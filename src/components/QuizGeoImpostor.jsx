import { useEffect, useRef, useState } from 'react';
import { Check, Clock, Flame, Search, Skull, X } from 'lucide-react';
import { formatTimeMs } from '../data/countryMeta.js';
import { generateImpostorQuestion } from '../utils/impostorGenerator.js';
import { FlagSvg } from './FlagSvg.jsx';
import { haptics } from '../utils/haptics.js';

const STANDARD_ROUND_LENGTH = 10;
const HARDCORE_SIX_CHOICE_STREAK = 10;

export function QuizGeoImpostor({
  countries,
  continent,
  hardcore = false,
  onExit,
  onComplete,
}) {
  const usedKeysRef = useRef(new Set());

  const [qIndex, setQIndex] = useState(0);
  const [current, setCurrent] = useState(() =>
    generateImpostorQuestion(countries, continent, 4, usedKeysRef.current)
  );
  const [pickedIso, setPickedIso] = useState(null);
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

  if (!current) return null;

  const isSixChoiceTier = hardcore && current.options.length >= 6;
  const revealed = pickedIso !== null;
  const gotRight = pickedIso === current.impostor.iso2;
  const progressPct = hardcore
    ? ((qIndex % 10) + (revealed ? 1 : 0)) * 10
    : ((qIndex + (revealed ? 1 : 0)) / STANDARD_ROUND_LENGTH) * 100;

  const finishSession = (finalScore, finalBestStreak) => {
    const finalTime = Date.now() - startTimeRef.current;
    const correctCount = resultsRef.current.filter((r) => r.correct).length;

    onComplete({
      mode: hardcore ? 'geoImpostor_hardcore' : 'geoImpostor',
      continent,
      score: finalScore,
      bestStreak: finalBestStreak,
      timeMs: finalTime,
      correctCount,
      totalCount: resultsRef.current.length,
      hardcore,
      hardcoreCleared: false,
      itemResults: resultsRef.current,
    });
  };

  const handlePick = (option) => {
    if (pickedIso !== null) return;
    setPickedIso(option.iso2);

    const isCorrect = option.iso2 === current.impostor.iso2;
    const nextStreak = isCorrect ? streak + 1 : 0;
    const nextBestStreak = Math.max(bestStreak, nextStreak);
    const pts = isCorrect ? 100 + Math.min(nextStreak - 1, 5) * 15 + (isSixChoiceTier ? 30 : 0) : 0;
    const nextScore = score + pts;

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
      iso2: current.impostor.iso2,
      country: current.impostor,
      correct: isCorrect,
      detail: current.fact,
    });

    const isHardcoreFail = hardcore && !isCorrect;
    const isStandardEnd = !hardcore && qIndex + 1 >= STANDARD_ROUND_LENGTH;

    timeoutRef.current = setTimeout(() => {
      setPopStreak(false);
      if (isHardcoreFail || isStandardEnd) {
        finishSession(nextScore, nextBestStreak);
      } else {
        const nextChoiceCount =
          hardcore && nextStreak >= HARDCORE_SIX_CHOICE_STREAK ? 6 : 4;
        setPickedIso(null);
        setQIndex((prev) => prev + 1);
        setCurrent(
          generateImpostorQuestion(countries, continent, nextChoiceCount, usedKeysRef.current)
        );
      }
    }, isCorrect ? 1150 : 1550);
  };

  const getTileTextSize = (name, compact = false) => {
    if (compact) {
      if (name.length > 18) return 'text-xs leading-tight';
      return 'text-[13px] leading-tight';
    }
    if (name.length > 19) return 'text-xs leading-tight';
    if (name.length > 13) return 'text-sm leading-tight';
    return 'text-[16px] leading-tight';
  };

  return (
    <div className="h-full flex flex-col px-4 safe-top safe-bottom">
      {/* Header */}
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
            {hardcore ? (
              <Skull className="w-3.5 h-3.5 text-rose-500 dark:text-rose-400" />
            ) : (
              <Search className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" />
            )}
            <span>{continent}</span>
            <span className="text-slate-300 dark:text-slate-600">·</span>
            <span className="tabular-nums">
              {hardcore ? (
                <>
                  #<strong className="text-slate-900 dark:text-white">{qIndex + 1}</strong>
                </>
              ) : (
                <>
                  <strong className="text-slate-900 dark:text-white">{qIndex + 1}</strong>/{STANDARD_ROUND_LENGTH}
                </>
              )}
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

        {hardcore && (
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
                ? 'Hardcore Tier 2 · 6 choices active!'
                : `Hardcore · 1 mistake ends run · 6 choices at ${HARDCORE_SIX_CHOICE_STREAK}🔥`}
            </span>
          </div>
        )}

        <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              hardcore
                ? 'bg-gradient-to-r from-rose-500 to-amber-400'
                : 'bg-gradient-to-r from-amber-400 to-rose-400'
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </header>

      {/* Upper Clue / Fact Bento Card */}
      <section className="flex-1 flex flex-col items-center justify-center py-2 min-h-0">
        <div
          key={`clue-${qIndex}`}
          className="w-full rounded-3xl border border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#141B2D] p-5 shadow-sm dark:shadow-none flex flex-col items-center justify-center text-center gap-3 animate-fade-up"
        >
          <span className="px-3 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wider bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-400/30">
            {current.tag} · Odd One Out
          </span>

          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white leading-snug">
            {current.prompt}
          </h2>

          {revealed ? (
            <div
              className={`w-full rounded-2xl p-3 text-xs font-semibold border animate-fade-up ${
                gotRight
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-900 dark:bg-emerald-500/15 dark:border-emerald-400/35 dark:text-emerald-200'
                  : 'bg-rose-50 border-rose-300 text-rose-900 dark:bg-rose-500/15 dark:border-rose-400/35 dark:text-rose-200'
              }`}
            >
              {current.fact}
            </div>
          ) : (
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {current.options.length - 1} share the trait — spot the 1 impostor
            </p>
          )}
        </div>
      </section>

      {/* Lower Thumb-Zone 2x2 (or 2x3 at Hardcore Streak 10+) Bento Flag Cards */}
      <section className="pt-2 pb-1 shrink-0">
        <div className={`grid grid-cols-2 ${isSixChoiceTier ? 'gap-2' : 'gap-2.5'}`}>
          {current.options.map((opt) => {
            const isTarget = opt.iso2 === current.impostor.iso2;
            const isPicked = pickedIso === opt.iso2;

            let tileStyle =
              'bg-white border-slate-200 text-slate-900 shadow-sm dark:bg-[#141B2D] dark:border-white/[0.1] dark:text-slate-100 dark:shadow-none';
            let anim = '';
            let badge = null;

            if (revealed) {
              if (isTarget) {
                tileStyle =
                  'bg-emerald-50 border-emerald-500 text-emerald-950 dark:bg-emerald-500/20 dark:border-emerald-400 dark:text-emerald-100';
                anim = isPicked ? 'animate-pop' : '';
                badge = (
                  <span className="absolute top-2 right-2 w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center">
                    <Check className="w-3.5 h-3.5" strokeWidth={3} />
                  </span>
                );
              } else if (isPicked) {
                tileStyle =
                  'bg-rose-50 border-rose-500 text-rose-950 dark:bg-rose-500/20 dark:border-rose-400 dark:text-rose-100';
                anim = 'animate-shake';
                badge = (
                  <span className="absolute top-2 right-2 w-5 h-5 rounded-full bg-rose-500 text-white flex items-center justify-center">
                    <X className="w-3.5 h-3.5" strokeWidth={3} />
                  </span>
                );
              } else {
                tileStyle =
                  'bg-slate-100/70 border-slate-200/60 text-slate-400 dark:bg-[#141B2D]/40 dark:border-white/[0.04] dark:text-slate-500 opacity-65';
              }
            }

            return (
              <button
                key={`${qIndex}-${opt.iso2}`}
                type="button"
                disabled={revealed}
                onClick={() => handlePick(opt)}
                className={`bento-btn ${anim} relative rounded-2xl border flex items-center justify-center ${
                  isSixChoiceTier
                    ? 'min-h-[66px] px-2.5 py-2 flex-row gap-2 text-left'
                    : 'min-h-[112px] px-3 py-3 flex-col gap-2 text-center'
                } ${tileStyle}`}
              >
                {badge}
                <FlagSvg
                  svg={opt.flagSvg}
                  name={opt.name}
                  className={`${
                    isSixChoiceTier ? 'w-9 h-6 rounded' : 'w-16 h-11 rounded-lg shadow-xs'
                  } border border-black/10 dark:border-white/10 shrink-0`}
                />
                <span
                  className={`font-bold break-words ${
                    isSixChoiceTier ? 'flex-1 line-clamp-2 ' : ''
                  }${getTileTextSize(opt.name, isSixChoiceTier)}`}
                >
                  {opt.name}
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
