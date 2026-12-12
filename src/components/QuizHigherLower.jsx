import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Clock, Flame, Maximize2, Skull, Users, X } from 'lucide-react';
import {
  filterByContinent,
  formatArea,
  formatPopulation,
  formatTimeMs,
  randomInt,
  shuffle,
} from '../data/countryMeta.js';
import { FlagSvg } from './FlagSvg.jsx';
import { haptics } from '../utils/haptics.js';

const STANDARD_ROUND_LENGTH = 10;

function pickNextPair(pool, metricMode, index, usedPairs) {
  const metric =
    metricMode === 'mix' ? (index % 2 === 0 ? 'population' : 'area_km2') : metricMode;

  let left = null;
  let right = null;

  for (let attempt = 0; attempt < 35; attempt++) {
    const picks = shuffle(pool);
    const a = picks[0];
    const b = picks[1];
    if (!a || !b || a.iso2 === b.iso2) continue;
    if (a[metric] === b[metric]) continue;
    const key = [a.iso2, b.iso2, metric].sort().join('-');
    if (!usedPairs.has(key) || attempt > 22) {
      usedPairs.add(key);
      if (usedPairs.size > 60) usedPairs.clear();
      left = a;
      right = b;
      break;
    }
  }

  if (!left || !right) return null;
  const swap = randomInt(2) === 1;
  return { top: swap ? right : left, bottom: swap ? left : right, metric };
}

export function QuizHigherLower({
  countries,
  continent,
  hardcore = false,
  onExit,
  onComplete,
}) {
  const pool = useMemo(() => filterByContinent(countries, continent), [countries, continent]);

  const [metricMode, setMetricMode] = useState('mix');
  const usedPairsRef = useRef(new Set());

  const [qIndex, setQIndex] = useState(0);
  const [current, setCurrent] = useState(() =>
    pickNextPair(pool, 'mix', 0, usedPairsRef.current)
  );
  const [pickedSide, setPickedSide] = useState(null);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [score, setScore] = useState(0);
  const [popStreak, setPopStreak] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);

  const startTimeRef = useRef(Date.now());
  const resultsRef = useRef([]);
  const timeoutRef = useRef(null);

  useEffect(() => {
    usedPairsRef.current = new Set();
    startTimeRef.current = Date.now();
    resultsRef.current = [];
    setQIndex(0);
    setCurrent(pickNextPair(pool, metricMode, 0, usedPairsRef.current));
    setPickedSide(null);
    setStreak(0);
    setBestStreak(0);
    setScore(0);
    setElapsedMs(0);

    const interval = setInterval(() => {
      setElapsedMs(Date.now() - startTimeRef.current);
    }, 100);
    return () => {
      clearInterval(interval);
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, [metricMode, pool]);

  if (!current) return null;

  const progressPct = hardcore
    ? Math.min(100, ((qIndex % 10) + (pickedSide ? 1 : 0)) * 10)
    : ((qIndex + (pickedSide ? 1 : 0)) / STANDARD_ROUND_LENGTH) * 100;

  const isPop = current.metric === 'population';
  const topVal = current.top[current.metric];
  const bottomVal = current.bottom[current.metric];
  const winnerSide = topVal >= bottomVal ? 'top' : 'bottom';
  const formatVal = isPop ? formatPopulation : formatArea;

  const handlePick = (side) => {
    if (pickedSide !== null) return;
    setPickedSide(side);

    const isCorrect = side === winnerSide;
    const nextStreak = isCorrect ? streak + 1 : 0;
    const nextBestStreak = Math.max(bestStreak, nextStreak);
    const pts = isCorrect ? 100 + Math.min(nextStreak - 1, 5) * 15 : 0;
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

    const winnerCountry = winnerSide === 'top' ? current.top : current.bottom;
    const loserCountry = winnerSide === 'top' ? current.bottom : current.top;

    resultsRef.current.push({
      iso2: winnerCountry.iso2,
      country: winnerCountry,
      correct: isCorrect,
      detail: `${isPop ? 'Pop' : 'Area'}: ${formatVal(winnerCountry[current.metric])} vs ${loserCountry.name} (${formatVal(loserCountry[current.metric])})`,
    });

    const isHardcoreFail = hardcore && !isCorrect;
    const isStandardEnd = !hardcore && qIndex + 1 >= STANDARD_ROUND_LENGTH;

    timeoutRef.current = setTimeout(() => {
      setPopStreak(false);
      if (isHardcoreFail || isStandardEnd) {
        const finalTime = Date.now() - startTimeRef.current;
        const correctCount = resultsRef.current.filter((r) => r.correct).length;
        onComplete({
          mode: hardcore ? 'higherLower_hardcore' : 'higherLower',
          continent,
          score: nextScore,
          bestStreak: nextBestStreak,
          timeMs: finalTime,
          correctCount,
          totalCount: resultsRef.current.length,
          hardcore,
          hardcoreCleared: false,
          itemResults: resultsRef.current,
        });
      } else {
        const nextIdx = qIndex + 1;
        setPickedSide(null);
        setQIndex(nextIdx);
        setCurrent(pickNextPair(pool, metricMode, nextIdx, usedPairsRef.current));
      }
    }, 1100);
  };

  const renderCard = (country, side) => {
    const isWinner = side === winnerSide;
    const isPicked = pickedSide === side;
    const revealed = pickedSide !== null;
    const val = country[current.metric];
    const maxVal = Math.max(topVal, bottomVal);
    const barPct = Math.max(12, Math.round((val / maxVal) * 100));

    let style =
      'bg-white border-slate-200/90 shadow-sm dark:bg-[#141B2D] dark:border-white/[0.1] dark:shadow-none';
    let anim = '';

    if (revealed) {
      if (isWinner) {
        style =
          'bg-emerald-50 border-emerald-500 dark:bg-emerald-500/15 dark:border-emerald-400';
        anim = isPicked ? 'animate-pop' : '';
      } else if (isPicked) {
        style = 'bg-rose-50 border-rose-500 dark:bg-rose-500/15 dark:border-rose-400';
        anim = 'animate-shake';
      } else {
        style =
          'bg-slate-100/70 border-slate-200/60 dark:bg-[#141B2D]/45 dark:border-white/[0.05] opacity-75';
      }
    }

    return (
      <button
        type="button"
        disabled={revealed}
        onClick={() => handlePick(side)}
        className={`bento-btn ${anim} relative w-full flex-1 rounded-3xl border px-4 py-4 flex flex-col items-center justify-center text-center gap-2.5 min-h-[176px] ${style}`}
      >
        {revealed && isWinner && (
          <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-emerald-500 text-white text-[11px] font-bold flex items-center gap-1 shadow-xs">
            <Check className="w-3 h-3" strokeWidth={3} />
            <span>Higher</span>
          </span>
        )}
        {revealed && isPicked && !isWinner && (
          <span className="absolute top-3 right-3 w-6 h-6 rounded-full bg-rose-500 text-white flex items-center justify-center">
            <X className="w-3.5 h-3.5" strokeWidth={3} />
          </span>
        )}

        <FlagSvg
          svg={country.flagSvg}
          name={country.name}
          className="w-[128px] aspect-[4/3] rounded-xl border border-black/10 dark:border-white/10 shadow-md shrink-0"
        />

        <div className="max-w-full px-1">
          <div className="text-xl font-extrabold text-slate-900 dark:text-white leading-tight">
            {country.name}
          </div>
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
            {country.continent} · {country.capital}
          </div>
        </div>

        {revealed ? (
          <div className="w-full max-w-[280px] space-y-1.5 pt-0.5 animate-fade-up">
            <div className="text-xl font-black text-slate-900 dark:text-white tabular-nums leading-none">
              {formatVal(val)}
            </div>
            <div className="h-2.5 w-full rounded-full bg-slate-200/80 dark:bg-white/10 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  isWinner ? 'bg-emerald-500' : 'bg-slate-400 dark:bg-slate-500'
                }`}
                style={{ width: `${barPct}%` }}
              />
            </div>
          </div>
        ) : (
          <span className="px-3 py-1 rounded-full bg-indigo-500/10 dark:bg-indigo-400/15 text-xs font-bold text-indigo-600 dark:text-indigo-300">
            {isPop ? 'Tap for larger population' : 'Tap for larger land area'}
          </span>
        )}
      </button>
    );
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

          {/* Quick Metric Switcher Pill (Mix / Pop / Area) */}
          <div className="inline-flex rounded-full border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#141B2D] p-0.5 text-[11px] font-semibold">
            {[
              { id: 'mix', label: 'Mix' },
              { id: 'population', label: 'Pop' },
              { id: 'area_km2', label: 'Area' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  if (metricMode !== tab.id) {
                    haptics.tap();
                    setMetricMode(tab.id);
                  }
                }}
                className={`px-2.5 py-1 rounded-full transition-colors ${
                  metricMode === tab.id
                    ? hardcore
                      ? 'bg-rose-600 text-white'
                      : 'bg-slate-900 text-white dark:bg-indigo-500 dark:text-white'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div className="flex items-center gap-1 px-2 py-1.5 rounded-full border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#141B2D] text-xs font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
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
          <div className="flex items-center justify-center gap-1.5 py-1 px-3 rounded-full bg-rose-500/10 border border-rose-500/25 text-[11px] font-bold text-rose-600 dark:text-rose-300">
            <Skull className="w-3.5 h-3.5" />
            <span>Hardcore · Endless survival · 1 mistake ends run</span>
          </div>
        )}

        {/* Progress Bar */}
        <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              hardcore
                ? 'bg-gradient-to-r from-rose-500 to-amber-400'
                : 'bg-gradient-to-r from-sky-500 to-emerald-400'
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </header>

      {/* Active Comparison Question Banner */}
      <div className="py-1.5 flex items-center justify-between shrink-0">
        <div
          className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-bold border ${
            isPop
              ? 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-400/30'
              : 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/30'
          }`}
        >
          {isPop ? <Users className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          <span>{isPop ? 'Larger Population?' : 'Larger Land Area?'}</span>
        </div>

        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
          {hardcore ? `Round #${qIndex + 1}` : `${qIndex + 1} / ${STANDARD_ROUND_LENGTH}`}
        </span>
      </div>

      {/* Two Full Centered Bento Comparison Cards */}
      <main
        key={`pair-${qIndex}-${current.top.iso2}-${current.bottom.iso2}`}
        className="flex-1 flex flex-col justify-center gap-2.5 pb-1 min-h-0 relative animate-fade-up"
      >
        {renderCard(current.top, 'top')}

        <div className="flex items-center justify-center -my-2 z-10 pointer-events-none">
          <span className="px-3 py-0.5 rounded-full bg-slate-900 text-white dark:bg-slate-800 dark:text-slate-200 border border-white/15 text-[11px] font-extrabold tracking-widest shadow-md">
            VS
          </span>
        </div>

        {renderCard(current.bottom, 'bottom')}
      </main>
    </div>
  );
}
