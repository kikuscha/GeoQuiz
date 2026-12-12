import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Clock, Flame, Radar, Skull, X } from 'lucide-react';
import { formatTimeMs } from '../data/countryMeta.js';
import { pickBorderBlitzRound, projectRouteMap } from '../utils/borderGraph.js';
import { FlagSvg } from './FlagSvg.jsx';
import { haptics } from '../utils/haptics.js';

const STANDARD_ROUNDS = 8;

export function QuizBorderBlitz({
  countries,
  continent,
  hardcore = false,
  onExit,
  onComplete,
}) {
  const usedTargetsRef = useRef(new Set());

  const [roundIdx, setRoundIdx] = useState(0);
  const [round, setRound] = useState(() =>
    pickBorderBlitzRound(countries, continent, usedTargetsRef.current)
  );
  const [foundIsos, setFoundIsos] = useState([]);
  const [lastFoundIso, setLastFoundIso] = useState(null);
  const [wrongIso, setWrongIso] = useState(null);
  const [roundComplete, setRoundComplete] = useState(false);
  const [hardcoreFailed, setHardcoreFailed] = useState(false);

  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [score, setScore] = useState(0);
  const [popStreak, setPopStreak] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);

  const startTimeRef = useRef(Date.now());
  const roundHadMissRef = useRef(false);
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

  const mapProjection = useMemo(() => {
    if (!round) return { pathsByIso: {}, centroidsByIso: {} };
    const frameSet = [round.target.iso2, ...round.targetNeighborIsos];
    const visibleSet = hardcoreFailed
      ? frameSet
      : [round.target.iso2, ...foundIsos];
    return projectRouteMap(frameSet, visibleSet, 320, 196, 16);
  }, [round, foundIsos, hardcoreFailed]);

  if (!round) return null;

  const targetCount = round.targetNeighborIsos.length;
  const remaining = targetCount - foundIsos.length;
  const progressPct = hardcore
    ? ((roundIdx % 10) + foundIsos.length / Math.max(1, targetCount)) * 10
    : ((roundIdx + foundIsos.length / Math.max(1, targetCount)) / STANDARD_ROUNDS) * 100;

  const finishSession = (finalScore, finalBestStreak, clearedAll = false) => {
    const finalTime = Date.now() - startTimeRef.current;
    const correctCount = resultsRef.current.filter((r) => r.correct).length;
    const totalCount = resultsRef.current.length;

    onComplete({
      mode: hardcore ? 'borderBlitz_hardcore' : 'borderBlitz',
      continent,
      score: finalScore,
      bestStreak: finalBestStreak,
      timeMs: finalTime,
      correctCount,
      totalCount,
      hardcore,
      hardcoreCleared: clearedAll,
      itemResults: resultsRef.current,
    });
  };

  const advanceRound = (nextScore, nextBestStreak) => {
    if (!hardcore && roundIdx + 1 >= STANDARD_ROUNDS) {
      finishSession(nextScore, nextBestStreak, false);
      return;
    }

    const next = pickBorderBlitzRound(countries, continent, usedTargetsRef.current);
    if (!next) {
      finishSession(nextScore, nextBestStreak, hardcore);
      return;
    }

    roundHadMissRef.current = false;
    setRound(next);
    setFoundIsos([]);
    setLastFoundIso(null);
    setWrongIso(null);
    setRoundComplete(false);
    setRoundIdx((i) => i + 1);
  };

  const handleTapOption = (optionCountry) => {
    if (roundComplete || hardcoreFailed || wrongIso !== null || foundIsos.includes(optionCountry.iso2)) {
      return;
    }

    const isNeighbor = round.targetNeighborIsos.includes(optionCountry.iso2);

    if (isNeighbor) {
      const nextFound = [...foundIsos, optionCountry.iso2];
      const nextStreak = streak + 1;
      const nextBestStreak = Math.max(bestStreak, nextStreak);
      const pts = 80 + Math.min(nextStreak - 1, 6) * 15;
      const nextScore = score + pts;

      setFoundIsos(nextFound);
      setLastFoundIso(optionCountry.iso2);
      setStreak(nextStreak);
      setBestStreak(nextBestStreak);
      setScore(nextScore);
      setPopStreak(true);
      haptics.pair();

      setTimeout(() => setPopStreak(false), 260);

      if (nextFound.length >= targetCount) {
        setRoundComplete(true);
        haptics.correct();
        resultsRef.current.push({
          iso2: round.target.iso2,
          country: round.target,
          correct: !roundHadMissRef.current,
          detail: `Neighbors: ${round.options
            .filter((o) => round.targetNeighborIsos.includes(o.iso2))
            .map((o) => o.name)
            .join(', ')}`,
        });

        timeoutRef.current = setTimeout(() => {
          advanceRound(nextScore, nextBestStreak);
        }, 900);
      }
    } else {
      roundHadMissRef.current = true;
      setWrongIso(optionCountry.iso2);
      setStreak(0);
      setPopStreak(false);
      haptics.wrong();

      if (hardcore) {
        setHardcoreFailed(true);
        resultsRef.current.push({
          iso2: round.target.iso2,
          country: round.target,
          correct: false,
          detail: `${optionCountry.name} doesn't border ${round.target.name}`,
        });
        timeoutRef.current = setTimeout(() => {
          finishSession(score, bestStreak, false);
        }, 1050);
      } else {
        timeoutRef.current = setTimeout(() => {
          setWrongIso(null);
        }, 460);
      }
    }
  };

  const targetC = mapProjection.centroidsByIso[round.target.iso2];
  const visibleMapIsos = hardcoreFailed
    ? [round.target.iso2, ...round.targetNeighborIsos]
    : [round.target.iso2, ...foundIsos];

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
              <Radar className="w-3.5 h-3.5 text-teal-500 dark:text-teal-400" />
            )}
            <span>{continent === 'Oceania' ? 'Global' : continent}</span>
            <span className="text-slate-300 dark:text-slate-600">·</span>
            <span className="tabular-nums">
              {hardcore ? (
                <>
                  #<strong className="text-slate-900 dark:text-white">{roundIdx + 1}</strong>
                </>
              ) : (
                <>
                  <strong className="text-slate-900 dark:text-white">{roundIdx + 1}</strong>/{STANDARD_ROUNDS}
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
          <div className="flex items-center justify-center gap-1.5 py-1 px-3 rounded-full bg-rose-500/10 border border-rose-500/25 text-[11px] font-bold text-rose-600 dark:text-rose-300">
            <Skull className="w-3.5 h-3.5" />
            <span>Hardcore · Endless neighbors · 1 wrong tap ends run</span>
          </div>
        )}

        <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              hardcore
                ? 'bg-gradient-to-r from-rose-500 to-amber-400'
                : 'bg-gradient-to-r from-teal-400 to-emerald-400'
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </header>

      {/* Top Half: Target Country + Live Interlocking Neighbor Map */}
      <section className="flex-1 min-h-0 flex flex-col py-1">
        <div className="flex-1 min-h-0 rounded-3xl border border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#141B2D] p-3 shadow-sm dark:shadow-none flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <FlagSvg
                svg={round.target.flagSvg}
                name={round.target.name}
                className="w-9 h-6 rounded-md border border-black/10 dark:border-white/10 shrink-0"
              />
              <div className="min-w-0">
                <div className="text-base font-extrabold text-slate-900 dark:text-white leading-tight truncate">
                  {round.target.name}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {roundComplete
                    ? 'All neighbors spotted!'
                    : hardcoreFailed
                      ? 'Revealing true neighbors...'
                      : `Spot all ${targetCount} bordering neighbors`}
                </div>
              </div>
            </div>

            <span
              className={`px-2.5 py-1 rounded-full text-xs font-extrabold tabular-nums shrink-0 ${
                roundComplete
                  ? 'bg-emerald-500 text-white'
                  : 'bg-teal-50 text-teal-700 border border-teal-200 dark:bg-teal-500/15 dark:text-teal-300 dark:border-teal-400/30'
              }`}
            >
              {foundIsos.length}/{targetCount}
            </span>
          </div>

          <div className="flex-1 min-h-0 rounded-2xl overflow-hidden bg-slate-100 dark:bg-[#0E1424] border border-slate-200/70 dark:border-white/[0.05]">
            <svg viewBox="0 0 320 196" className="w-full h-full block">
              <defs>
                <pattern id="blitz-grid" width="18" height="18" patternUnits="userSpaceOnUse">
                  <path
                    d="M 18 0 L 0 0 0 18"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="0.6"
                    opacity="0.09"
                  />
                </pattern>
              </defs>
              <rect width="320" height="196" fill="url(#blitz-grid)" />

              {visibleMapIsos.map((iso) => {
                const d = mapProjection.pathsByIso[iso];
                if (!d) return null;
                const isTarget = iso === round.target.iso2;
                const wasFound = foundIsos.includes(iso);
                const fill = isTarget
                  ? '#6366F1'
                  : wasFound
                    ? '#10B981'
                    : '#F59E0B';
                const isJust = iso === lastFoundIso;

                return (
                  <path
                    key={iso}
                    d={d}
                    fill={fill}
                    stroke="#0B0F1A"
                    strokeOpacity="0.55"
                    strokeWidth="1.1"
                    strokeLinejoin="round"
                    className={isJust ? 'animate-pop' : ''}
                    style={isJust ? { transformBox: 'fill-box', transformOrigin: 'center' } : undefined}
                  />
                );
              })}

              {targetC && (
                <g transform={`translate(${Math.min(284, Math.max(4, targetC[0] - 15))}, ${Math.min(178, Math.max(4, targetC[1] - 7))})`}>
                  <rect width="30" height="14" rx="7" fill="#312E81" />
                  <text x="15" y="10" textAnchor="middle" fill="#FFFFFF" fontSize="8.5" fontWeight="800">
                    {round.target.iso2}
                  </text>
                </g>
              )}
            </svg>
          </div>

          <div className="text-center text-xs font-semibold shrink-0 text-slate-500 dark:text-slate-400">
            {roundComplete
              ? '✓ Moving to next country...'
              : hardcoreFailed
                ? 'Missed! Ending hardcore run...'
                : `${remaining} more ${remaining === 1 ? 'neighbor' : 'neighbors'} to find`}
          </div>
        </div>
      </section>

      {/* Bottom Thumb-Zone 2x3 Nearby Country Choices */}
      <section className="pt-2 pb-1 shrink-0">
        <div className="grid grid-cols-2 gap-2">
          {round.options.map((opt) => {
            const isFound = foundIsos.includes(opt.iso2);
            const isWrong = wrongIso === opt.iso2;
            const revealMissedNeighbor =
              hardcoreFailed &&
              round.targetNeighborIsos.includes(opt.iso2) &&
              !isFound;

            let tileStyle =
              'bg-white border-slate-200 text-slate-900 shadow-sm dark:bg-[#141B2D] dark:border-white/[0.1] dark:text-slate-100 dark:shadow-none';
            let anim = '';

            if (isFound) {
              tileStyle =
                'bg-emerald-50 border-emerald-500 text-emerald-950 dark:bg-emerald-500/20 dark:border-emerald-400 dark:text-emerald-100';
              if (opt.iso2 === lastFoundIso) anim = 'animate-pop';
            } else if (isWrong) {
              tileStyle =
                'bg-rose-50 border-rose-500 text-rose-950 dark:bg-rose-500/20 dark:border-rose-400 dark:text-rose-100';
              anim = 'animate-shake';
            } else if (revealMissedNeighbor) {
              tileStyle =
                'bg-amber-50 border-amber-400 text-amber-950 dark:bg-amber-500/20 dark:border-amber-400 dark:text-amber-100';
            }

            return (
              <button
                key={`${round.target.iso2}-${opt.iso2}`}
                type="button"
                disabled={isFound || roundComplete || hardcoreFailed || wrongIso !== null}
                onClick={() => handleTapOption(opt)}
                className={`bento-btn ${anim} relative min-h-[62px] px-2.5 py-2 rounded-2xl border flex items-center gap-2 text-left ${tileStyle}`}
              >
                <FlagSvg
                  svg={opt.flagSvg}
                  name={opt.name}
                  className="w-8 h-5.5 rounded border border-black/10 dark:border-white/10 shadow-xs shrink-0"
                />
                <span className="text-[13px] font-bold leading-tight line-clamp-2 flex-1">
                  {opt.name}
                </span>
                {isFound && (
                  <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center">
                    <Check className="w-3 h-3" strokeWidth={3} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
