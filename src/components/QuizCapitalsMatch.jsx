import { useEffect, useRef, useState } from 'react';
import { Check, Clock, Flame, Skull, X, Zap } from 'lucide-react';
import {
  filterByContinent,
  formatTimeMs,
  shuffle,
  shuffleDifferentOrder,
} from '../data/countryMeta.js';
import { FlagSvg } from './FlagSvg.jsx';
import { haptics } from '../utils/haptics.js';

const PAIRS_PER_BOARD = 5;
const STANDARD_BOARDS = 2; // 2 × 5 = 10 pairs per standard timed round

function buildBoards(countries, continent, hardcore) {
  const pool = filterByContinent(countries, continent);
  const boards = [];

  if (hardcore) {
    // Cover EVERY country in the active continent without duplicates.
    // Avoid a trivial 1- or 2-pair final board by splitting the last 6 or 7 items into 3+3 or 4+3.
    const allShuffled = shuffle(pool);
    const chunks = [];
    let idx = 0;
    while (idx < allShuffled.length) {
      const remaining = allShuffled.length - idx;
      if (remaining === 6) {
        chunks.push(allShuffled.slice(idx, idx + 3));
        chunks.push(allShuffled.slice(idx + 3, idx + 6));
        break;
      }
      if (remaining === 7) {
        chunks.push(allShuffled.slice(idx, idx + 4));
        chunks.push(allShuffled.slice(idx + 4, idx + 7));
        break;
      }
      const size = Math.min(PAIRS_PER_BOARD, remaining);
      chunks.push(allShuffled.slice(idx, idx + size));
      idx += size;
    }

    for (const slice of chunks) {
      const left = shuffle(slice);
      boards.push({
        countries: left,
        capitals: shuffleDifferentOrder(left),
      });
    }
    return boards;
  }

  if (pool.length >= PAIRS_PER_BOARD * STANDARD_BOARDS) {
    const picked = shuffle(pool).slice(0, PAIRS_PER_BOARD * STANDARD_BOARDS);
    for (let b = 0; b < STANDARD_BOARDS; b++) {
      const slice = picked.slice(b * PAIRS_PER_BOARD, (b + 1) * PAIRS_PER_BOARD);
      const left = shuffle(slice);
      boards.push({
        countries: left,
        capitals: shuffleDifferentOrder(left),
      });
    }
  } else {
    for (let b = 0; b < STANDARD_BOARDS; b++) {
      const slice = shuffle(pool).slice(0, Math.min(PAIRS_PER_BOARD, pool.length));
      const left = shuffle(slice);
      boards.push({
        countries: left,
        capitals: shuffleDifferentOrder(left),
      });
    }
  }

  return boards;
}

export function QuizCapitalsMatch({
  countries,
  continent,
  hardcore = false,
  onExit,
  onComplete,
}) {
  const [boards] = useState(() => buildBoards(countries, continent, hardcore));
  const totalPairs = boards.reduce((sum, b) => sum + b.countries.length, 0);

  const [boardIdx, setBoardIdx] = useState(0);
  const [selectedCountry, setSelectedCountry] = useState(null);
  const [selectedCapital, setSelectedCapital] = useState(null);
  const [matchedIsos, setMatchedIsos] = useState([]);
  const [justMatchedIso, setJustMatchedIso] = useState(null);
  const [wrongPair, setWrongPair] = useState(null);
  const [clearedTotal, setClearedTotal] = useState(0);

  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [score, setScore] = useState(0);
  const [popStreak, setPopStreak] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);

  const startTimeRef = useRef(Date.now());
  const missedOnPairRef = useRef(new Set());
  const resultsRef = useRef([]);
  const timerRef = useRef(null);

  useEffect(() => {
    startTimeRef.current = Date.now();
    const interval = setInterval(() => {
      setElapsedMs(Date.now() - startTimeRef.current);
    }, 100);
    return () => {
      clearInterval(interval);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const board = boards[boardIdx];
  const progressPct = (clearedTotal / totalPairs) * 100;

  const getCountryTextSize = (name) => {
    if (name.length > 18) return 'text-[13px] leading-tight';
    if (name.length > 12) return 'text-[14px] leading-tight';
    return 'text-[15px] leading-tight';
  };

  const getCapitalTextSize = (capital) => {
    if (capital.length > 18) return 'text-[13px] leading-tight';
    if (capital.length > 12) return 'text-[15px] leading-tight';
    return 'text-[16px] leading-tight';
  };

  const evaluateMatch = (cIso, capIso) => {
    if (cIso === capIso) {
      const matchedCountry = board.countries.find((c) => c.iso2 === cIso);
      const hadMistake = missedOnPairRef.current.has(`${boardIdx}-${cIso}`);

      const nextStreak = streak + 1;
      const nextBestStreak = Math.max(bestStreak, nextStreak);
      const pts = hadMistake ? 70 : 100 + Math.min(nextStreak - 1, 5) * 15;
      const nextScore = score + pts;
      const nextMatched = [...matchedIsos, cIso];
      const nextClearedTotal = clearedTotal + 1;

      setStreak(nextStreak);
      setBestStreak(nextBestStreak);
      setScore(nextScore);
      setPopStreak(true);
      setJustMatchedIso(cIso);
      setMatchedIsos(nextMatched);
      setClearedTotal(nextClearedTotal);
      setSelectedCountry(null);
      setSelectedCapital(null);
      haptics.pair();

      resultsRef.current.push({
        iso2: matchedCountry.iso2,
        country: matchedCountry,
        correct: !hadMistake,
        detail: `Capital: ${matchedCountry.capital}`,
      });

      setTimeout(() => setPopStreak(false), 300);

      if (nextMatched.length >= board.countries.length) {
        timerRef.current = setTimeout(() => {
          if (boardIdx + 1 >= boards.length) {
            const finalTime = Date.now() - startTimeRef.current;
            const correctCount = resultsRef.current.filter((r) => r.correct).length;
            onComplete({
              mode: hardcore ? 'capitals_hardcore' : 'capitals',
              continent,
              score: nextScore,
              bestStreak: nextBestStreak,
              timeMs: finalTime,
              correctCount,
              totalCount: totalPairs,
              hardcore,
              hardcoreCleared: hardcore && correctCount === totalPairs,
              itemResults: resultsRef.current,
            });
          } else {
            setBoardIdx((prev) => prev + 1);
            setMatchedIsos([]);
            setJustMatchedIso(null);
            setSelectedCountry(null);
            setSelectedCapital(null);
          }
        }, 420);
      }
    } else {
      missedOnPairRef.current.add(`${boardIdx}-${cIso}`);
      setWrongPair({ countryIso: cIso, capitalIso: capIso });
      setStreak(0);
      setPopStreak(false);
      haptics.wrong();

      if (hardcore) {
        const missedCountry = board.countries.find((c) => c.iso2 === cIso);
        const pickedCapCountry = board.capitals.find((c) => c.iso2 === capIso);
        if (missedCountry) {
          resultsRef.current.push({
            iso2: missedCountry.iso2,
            country: missedCountry,
            correct: false,
            detail: `Capital is ${missedCountry.capital} (picked ${pickedCapCountry?.capital || 'wrong'})`,
          });
        }

        timerRef.current = setTimeout(() => {
          const finalTime = Date.now() - startTimeRef.current;
          const correctCount = resultsRef.current.filter((r) => r.correct).length;
          onComplete({
            mode: 'capitals_hardcore',
            continent,
            score,
            bestStreak,
            timeMs: finalTime,
            correctCount,
            totalCount: totalPairs,
            hardcore: true,
            hardcoreCleared: false,
            itemResults: resultsRef.current,
          });
        }, 780);
      } else {
        timerRef.current = setTimeout(() => {
          setWrongPair(null);
          setSelectedCountry(null);
          setSelectedCapital(null);
        }, 420);
      }
    }
  };

  const handleTapCountry = (iso2) => {
    if (wrongPair || matchedIsos.includes(iso2)) return;
    haptics.tap();

    if (selectedCountry === iso2) {
      setSelectedCountry(null);
      return;
    }

    if (selectedCapital) {
      evaluateMatch(iso2, selectedCapital);
    } else {
      setSelectedCountry(iso2);
    }
  };

  const handleTapCapital = (iso2) => {
    if (wrongPair || matchedIsos.includes(iso2)) return;
    haptics.tap();

    if (selectedCapital === iso2) {
      setSelectedCapital(null);
      return;
    }

    if (selectedCountry) {
      evaluateMatch(selectedCountry, iso2);
    } else {
      setSelectedCapital(iso2);
    }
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
              <Zap className="w-3.5 h-3.5 text-violet-500 dark:text-violet-400" />
            )}
            <span>
              <strong className="text-slate-900 dark:text-white">{boardIdx + 1}</strong>/{boards.length}
            </span>
            <span className="text-slate-300 dark:text-slate-600">·</span>
            <span className="tabular-nums">
              {clearedTotal}/{totalPairs}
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
          <div className="flex items-center justify-center gap-1.5 py-1 px-3 rounded-full bg-rose-500/10 border border-rose-500/25 text-[11px] font-bold text-rose-600 dark:text-rose-300">
            <Skull className="w-3.5 h-3.5" />
            <span>Hardcore · 1 wrong pair ends the run · Clear all {totalPairs}</span>
          </div>
        )}

        {/* Glowing Progress Bar */}
        <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              hardcore
                ? 'bg-gradient-to-r from-rose-500 to-amber-400'
                : 'bg-gradient-to-r from-violet-500 to-indigo-400'
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </header>

      {/* Column Headers */}
      <div className="pt-1 pb-2 shrink-0 flex items-center justify-between px-1">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Country
        </span>
        <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
          Tap matching pairs
        </span>
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Capital
        </span>
      </div>

      {/* Full-Height 5-Pair Speed Match Board (Generous Flags + Centered Bold Text) */}
      <main
        key={`board-${boardIdx}`}
        className="flex-1 flex flex-col justify-center pb-1 min-h-0 animate-fade-up"
      >
        <div className="grid grid-cols-2 gap-2.5 flex-1 max-h-[470px]">
          {/* Left Column: Countries */}
          <div className="flex flex-col gap-2.5 h-full">
            {board.countries.map((c) => {
              const isMatched = matchedIsos.includes(c.iso2);
              const isSelected = selectedCountry === c.iso2;
              const isWrong = wrongPair?.countryIso === c.iso2;
              const isJustMatched = justMatchedIso === c.iso2;

              let style =
                'bg-white border-slate-200 text-slate-900 shadow-sm dark:bg-[#141B2D] dark:border-white/[0.1] dark:text-slate-100 dark:shadow-none';
              let anim = '';

              if (isMatched) {
                style =
                  'bg-emerald-50/70 border-emerald-400/50 text-emerald-700/60 dark:bg-emerald-500/10 dark:border-emerald-500/30 dark:text-emerald-300/50 opacity-55';
                if (isJustMatched) anim = 'animate-pop';
              } else if (isWrong) {
                style =
                  'bg-rose-50 border-rose-500 text-rose-900 dark:bg-rose-500/20 dark:border-rose-400 dark:text-rose-100';
                anim = 'animate-shake';
              } else if (isSelected) {
                style =
                  'bg-indigo-50 border-indigo-500 text-indigo-950 ring-2 ring-indigo-500/30 dark:bg-indigo-500/20 dark:border-indigo-400 dark:text-white dark:ring-indigo-400/30';
              }

              return (
                <button
                  key={c.iso2}
                  type="button"
                  disabled={isMatched}
                  onClick={() => handleTapCountry(c.iso2)}
                  className={`bento-btn ${anim} relative flex-1 min-h-[68px] px-2.5 py-2 rounded-2xl border text-left flex items-center gap-2.5 ${style}`}
                >
                  <FlagSvg
                    svg={c.flagSvg}
                    name={c.name}
                    className="w-11 h-8 rounded-md border border-black/10 dark:border-white/10 shadow-xs shrink-0"
                  />
                  <span className={`font-bold line-clamp-2 flex-1 ${getCountryTextSize(c.name)}`}>
                    {c.name}
                  </span>
                  {isMatched && (
                    <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center">
                      <Check className="w-3 h-3" strokeWidth={3} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Right Column: Shuffled Capitals */}
          <div className="flex flex-col gap-2.5 h-full">
            {board.capitals.map((c) => {
              const isMatched = matchedIsos.includes(c.iso2);
              const isSelected = selectedCapital === c.iso2;
              const isWrong = wrongPair?.capitalIso === c.iso2;
              const isJustMatched = justMatchedIso === c.iso2;

              let style =
                'bg-white border-slate-200 text-slate-900 shadow-sm dark:bg-[#141B2D] dark:border-white/[0.1] dark:text-slate-100 dark:shadow-none';
              let anim = '';

              if (isMatched) {
                style =
                  'bg-emerald-50/70 border-emerald-400/50 text-emerald-700/60 dark:bg-emerald-500/10 dark:border-emerald-500/30 dark:text-emerald-300/50 opacity-55';
                if (isJustMatched) anim = 'animate-pop';
              } else if (isWrong) {
                style =
                  'bg-rose-50 border-rose-500 text-rose-900 dark:bg-rose-500/20 dark:border-rose-400 dark:text-rose-100';
                anim = 'animate-shake';
              } else if (isSelected) {
                style =
                  'bg-violet-50 border-violet-500 text-violet-950 ring-2 ring-violet-500/30 dark:bg-violet-500/20 dark:border-violet-400 dark:text-white dark:ring-violet-400/30';
              }

              return (
                <button
                  key={`cap-${c.iso2}`}
                  type="button"
                  disabled={isMatched}
                  onClick={() => handleTapCapital(c.iso2)}
                  className={`bento-btn ${anim} relative flex-1 min-h-[68px] px-3 py-2 rounded-2xl border flex items-center justify-center text-center ${style}`}
                >
                  <span className={`font-bold line-clamp-2 ${getCapitalTextSize(c.capital)}`}>
                    {c.capital}
                  </span>
                  {isMatched && (
                    <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center">
                      <Check className="w-3 h-3" strokeWidth={3} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </main>
    </div>
  );
}
