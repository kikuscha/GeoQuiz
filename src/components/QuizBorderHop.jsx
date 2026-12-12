import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Clock, Flame, Route, Skull, X } from 'lucide-react';
import { formatTimeMs } from '../data/countryMeta.js';
import {
  buildHopChoices,
  getNeighbors,
  pickBorderRoute,
  projectRouteMap,
} from '../utils/borderGraph.js';
import { FlagSvg } from './FlagSvg.jsx';
import { haptics } from '../utils/haptics.js';

const STANDARD_ROUTES = 5;

export function QuizBorderHop({
  countries,
  continent,
  hardcore = false,
  onExit,
  onComplete,
}) {
  const usedPairsRef = useRef(new Set());

  const [routeIdx, setRouteIdx] = useState(0);
  const [route, setRoute] = useState(() =>
    pickBorderRoute(countries, continent, usedPairsRef.current)
  );
  const [chain, setChain] = useState(() => (route ? [route.start.iso2] : []));
  const [lastAddedIso, setLastAddedIso] = useState(null);
  const [routeWon, setRouteWon] = useState(false);
  const [wrongIso, setWrongIso] = useState(null);
  const [routesCleared, setRoutesCleared] = useState(0);

  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [score, setScore] = useState(0);
  const [popStreak, setPopStreak] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);

  const startTimeRef = useRef(Date.now());
  const resultsRef = useRef([]);
  const timeoutRef = useRef(null);
  const byIso = useMemo(() => new Map(countries.map((c) => [c.iso2, c])), [countries]);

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

  const currIso = chain[chain.length - 1];
  const currCountry = byIso.get(currIso);
  const isSixChoiceTier = hardcore && streak >= 20;
  const choiceCount = isSixChoiceTier ? 6 : 4;

  const choices = useMemo(() => {
    if (!route || !currIso || routeWon) return [];
    return buildHopChoices(currIso, route.goal.iso2, chain, route, countries, choiceCount);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route, currIso, routeWon, choiceCount]);

  const mapProjection = useMemo(() => {
    if (!route) return { pathsByIso: {}, centroidsByIso: {} };
    const renderSet = Array.from(new Set([...chain, route.goal.iso2]));
    return projectRouteMap(route.shortestPath, renderSet, 320, 196, 16);
  }, [route, chain]);

  if (!route || !currCountry) return null;

  const hopsDone = chain.length - 1;
  const progressPct = hardcore
    ? routeWon
      ? 100
      : Math.min(95, (hopsDone / Math.max(1, route.hopsNeeded)) * 100)
    : ((routeIdx + (routeWon ? 1 : hopsDone / Math.max(1, route.hopsNeeded + 0.5))) /
        STANDARD_ROUTES) *
      100;

  const finishSession = (finalScore, finalBestStreak, clearedAll = false, finalRoutes = routesCleared) => {
    const finalTime = Date.now() - startTimeRef.current;
    const correctCount = resultsRef.current.filter((r) => r.correct).length;
    const totalCount = hardcore ? Math.max(1, resultsRef.current.length) : resultsRef.current.length;

    onComplete({
      mode: hardcore ? 'borderHop_hardcore' : 'borderHop',
      continent,
      score: finalScore,
      bestStreak: finalBestStreak,
      timeMs: finalTime,
      correctCount,
      totalCount,
      routesCleared: finalRoutes,
      hardcore,
      hardcoreCleared: clearedAll,
      itemResults: resultsRef.current,
    });
  };

  const advanceToNextRoute = (nextScore, nextBestStreak, nextRoutesCleared) => {
    if (!hardcore && routeIdx + 1 >= STANDARD_ROUTES) {
      finishSession(nextScore, nextBestStreak, false, nextRoutesCleared);
      return;
    }

    const nextRoute = pickBorderRoute(countries, continent, usedPairsRef.current);
    if (!nextRoute) {
      finishSession(nextScore, nextBestStreak, hardcore, nextRoutesCleared);
      return;
    }

    setRoute(nextRoute);
    setChain([nextRoute.start.iso2]);
    setLastAddedIso(null);
    setRouteWon(false);
    setWrongIso(null);
    setRouteIdx((i) => i + 1);
    setRoutesCleared(nextRoutesCleared);
  };

  const handlePick = (pickedCountry) => {
    if (routeWon || wrongIso !== null) return;

    const currNeighbors = getNeighbors(currIso);
    const isValid = currNeighbors.includes(pickedCountry.iso2) && !chain.includes(pickedCountry.iso2);

    if (isValid) {
      const nextChain = [...chain, pickedCountry.iso2];
      const connectedToGoal = getNeighbors(pickedCountry.iso2).includes(route.goal.iso2);

      const nextStreak = streak + 1;
      const nextBestStreak = Math.max(bestStreak, nextStreak);
      const hopPts = 100 + Math.min(nextStreak - 1, 5) * 15 + (connectedToGoal ? 80 : 0);
      const nextScore = score + hopPts;

      setChain(nextChain);
      setLastAddedIso(pickedCountry.iso2);
      setStreak(nextStreak);
      setBestStreak(nextBestStreak);
      setScore(nextScore);
      setPopStreak(true);
      haptics.correct();

      resultsRef.current.push({
        iso2: pickedCountry.iso2,
        country: pickedCountry,
        correct: true,
        detail: `${currCountry.name} → ${pickedCountry.name}${connectedToGoal ? ` → ${route.goal.name}` : ''}`,
      });

      setTimeout(() => setPopStreak(false), 280);

      if (connectedToGoal) {
        setRouteWon(true);
        const nextRoutesCleared = routesCleared + 1;
        timeoutRef.current = setTimeout(() => {
          advanceToNextRoute(nextScore, nextBestStreak, nextRoutesCleared);
        }, 1050);
      }
    } else {
      setWrongIso(pickedCountry.iso2);
      setStreak(0);
      setPopStreak(false);
      haptics.wrong();

      resultsRef.current.push({
        iso2: currCountry.iso2,
        country: currCountry,
        correct: false,
        detail: `${pickedCountry.name} doesn't border ${currCountry.name}`,
      });

      if (hardcore) {
        timeoutRef.current = setTimeout(() => {
          finishSession(score, bestStreak, false);
        }, 780);
      } else {
        timeoutRef.current = setTimeout(() => {
          setWrongIso(null);
        }, 480);
      }
    }
  };

  const getTileTextSize = (name) => {
    if (name.length > 20) return 'text-xs leading-tight';
    if (name.length > 13) return 'text-[14px] leading-tight';
    return 'text-[16px] leading-tight';
  };

  const fullVisible = Array.from(new Set([...chain, route.goal.iso2]));
  const startC = mapProjection.centroidsByIso[route.start.iso2];
  const goalC = mapProjection.centroidsByIso[route.goal.iso2];
  const currC = mapProjection.centroidsByIso[currIso];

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
              <Route className="w-3.5 h-3.5 text-cyan-500 dark:text-cyan-400" />
            )}
            <span>
              {continent === 'Oceania' ? 'Global' : continent}
            </span>
            <span className="text-slate-300 dark:text-slate-600">·</span>
            <span className="tabular-nums">
              {hardcore ? (
                <>
                  Route <strong className="text-slate-900 dark:text-white">{routeIdx + 1}</strong>
                </>
              ) : (
                <>
                  <strong className="text-slate-900 dark:text-white">{routeIdx + 1}</strong>/{STANDARD_ROUTES}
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
                : 'Hardcore · 1 wrong border ends run · 6 choices at 20🔥'}
            </span>
          </div>
        )}

        {/* Slim Glowing Progress Bar */}
        <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              hardcore
                ? 'bg-gradient-to-r from-rose-500 to-amber-400'
                : 'bg-gradient-to-r from-indigo-500 via-cyan-400 to-emerald-400'
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </header>

      {/* Top Half: Start -> Goal Banner + Blank Map Canvas Filling In With Real Shapes */}
      <section className="flex-1 min-h-0 flex flex-col gap-2 py-1">
        {/* Route Endpoints Pill Bar */}
        <div className="rounded-2xl border border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#141B2D] px-3 py-2 flex items-center justify-between gap-2 shrink-0 shadow-sm dark:shadow-none">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <FlagSvg
              svg={route.start.flagSvg}
              name={route.start.name}
              className="w-7 h-5 rounded border border-black/10 dark:border-white/10 shrink-0"
            />
            <span className="text-xs font-bold text-indigo-600 dark:text-indigo-300 truncate">
              {route.start.name}
            </span>
          </div>

          <span className="text-xs font-bold text-slate-400 dark:text-slate-500 shrink-0">→</span>

          <div className="flex items-center justify-end gap-2 min-w-0 flex-1">
            <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 truncate text-right">
              {route.goal.name}
            </span>
            <FlagSvg
              svg={route.goal.flagSvg}
              name={route.goal.name}
              className="w-7 h-5 rounded border border-black/10 dark:border-white/10 shrink-0"
            />
          </div>
        </div>

        {/* Live Interlocking Map Canvas */}
        <div className="flex-1 min-h-0 rounded-3xl border border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#141B2D] p-2.5 shadow-sm dark:shadow-none flex flex-col gap-2">
          <div className="flex-1 min-h-0 rounded-2xl overflow-hidden bg-slate-100 dark:bg-[#0E1424] border border-slate-200/70 dark:border-white/[0.05]">
            <svg viewBox="0 0 320 196" className="w-full h-full block">
              <defs>
                <pattern id="hop-grid" width="20" height="20" patternUnits="userSpaceOnUse">
                  <path
                    d="M 20 0 L 0 0 0 20"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="0.6"
                    opacity="0.09"
                  />
                </pattern>
              </defs>
              <rect width="320" height="196" fill="url(#hop-grid)" />

              {/* Subtle dashed gap line from current frontier to destination */}
              {!routeWon && currC && goalC && (
                <line
                  x1={currC[0]}
                  y1={currC[1]}
                  x2={goalC[0]}
                  y2={goalC[1]}
                  stroke="#6366F1"
                  strokeOpacity="0.35"
                  strokeWidth="1.6"
                  strokeDasharray="4 4"
                />
              )}

              {/* Discovered + Start + Goal Interlocking Silhouettes */}
              {fullVisible.map((iso) => {
                const d = mapProjection.pathsByIso[iso];
                if (!d) return null;
                const isStart = iso === route.start.iso2;
                const isGoal = iso === route.goal.iso2;
                const isJustAdded = iso === lastAddedIso;

                const fill = isStart
                  ? '#6366F1'
                  : isGoal
                    ? '#10B981'
                    : routeWon
                      ? '#10B981'
                      : '#38BDF8';

                return (
                  <path
                    key={iso}
                    d={d}
                    fill={fill}
                    stroke="#0B0F1A"
                    strokeOpacity="0.55"
                    strokeWidth="1.1"
                    strokeLinejoin="round"
                    className={isJustAdded ? 'animate-pop' : ''}
                    style={isJustAdded ? { transformBox: 'fill-box', transformOrigin: 'center' } : undefined}
                  />
                );
              })}

              {/* Glowing Connected Route Polyline on Completion */}
              {routeWon && (
                <polyline
                  points={[...chain, route.goal.iso2]
                    .map((iso) => mapProjection.centroidsByIso[iso]?.join(','))
                    .filter(Boolean)
                    .join(' ')}
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity="0.92"
                />
              )}

              {/* Crisp ISO2 Micro Badges on Start & Goal */}
              {startC && (
                <g transform={`translate(${Math.min(284, Math.max(4, startC[0] - 15))}, ${Math.min(178, Math.max(4, startC[1] - 7))})`}>
                  <rect width="30" height="14" rx="7" fill="#4338CA" />
                  <text x="15" y="10" textAnchor="middle" fill="#FFFFFF" fontSize="8.5" fontWeight="800">
                    {route.start.iso2}
                  </text>
                </g>
              )}
              {goalC && (
                <g transform={`translate(${Math.min(284, Math.max(4, goalC[0] - 15))}, ${Math.min(178, Math.max(4, goalC[1] - 7))})`}>
                  <rect width="30" height="14" rx="7" fill="#047857" />
                  <text x="15" y="10" textAnchor="middle" fill="#FFFFFF" fontSize="8.5" fontWeight="800">
                    {route.goal.iso2}
                  </text>
                </g>
              )}
            </svg>
          </div>

          {/* Current Frontier Status Strip */}
          <div className="flex items-center justify-between px-1.5 text-xs shrink-0">
            <span className="text-slate-500 dark:text-slate-400 font-medium">
              {routeWon ? 'Bridge complete!' : `Hop ${hopsDone + 1} · Bordering:`}
            </span>
            <span
              className={`font-bold flex items-center gap-1.5 ${
                routeWon ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-900 dark:text-white'
              }`}
            >
              {routeWon ? (
                <>
                  <Check className="w-4 h-4" strokeWidth={3} />
                  <span>Connected to {route.goal.name}</span>
                </>
              ) : (
                <>
                  <FlagSvg
                    svg={currCountry.flagSvg}
                    name={currCountry.name}
                    className="w-5 h-3.5 rounded-[3px] border border-black/10 dark:border-white/10"
                  />
                  <span>{currCountry.name}</span>
                </>
              )}
            </span>
          </div>
        </div>
      </section>

      {/* Bottom Thumb-Zone 2x2 Bento Step Choices (Centered Flag + Bold Name) */}
      <section className="pt-2 pb-1 shrink-0">
        {routeWon ? (
          <div className="h-[178px] rounded-2xl border border-emerald-500/40 bg-emerald-500/10 dark:bg-emerald-500/15 flex flex-col items-center justify-center text-center px-4 animate-fade-up">
            <div className="w-10 h-10 rounded-full bg-emerald-500 text-white flex items-center justify-center mb-2 animate-pop">
              <Check className="w-5 h-5" strokeWidth={3} />
            </div>
            <div className="text-base font-extrabold text-emerald-700 dark:text-emerald-300">
              Route Connected!
            </div>
            <div className="text-xs font-medium text-slate-600 dark:text-slate-300 mt-1 line-clamp-2">
              {[...chain, route.goal.iso2].map((iso) => byIso.get(iso)?.name).join(' → ')}
            </div>
          </div>
        ) : (
          <div className={`grid grid-cols-2 ${isSixChoiceTier ? 'gap-2' : 'gap-2.5'}`}>
            {choices.map((choice) => {
              const isWrong = wrongIso === choice.iso2;
              const tileStyle = isWrong
                ? 'bg-rose-50 border-rose-500 text-rose-950 dark:bg-rose-500/20 dark:border-rose-400 dark:text-rose-100 animate-shake'
                : 'bg-white border-slate-200 text-slate-900 shadow-sm dark:bg-[#141B2D] dark:border-white/[0.1] dark:text-slate-100 dark:shadow-none';

              return (
                <button
                  key={`${currIso}-${choice.iso2}`}
                  type="button"
                  disabled={wrongIso !== null}
                  onClick={() => handlePick(choice)}
                  className={`bento-btn relative rounded-2xl border flex items-center justify-center ${
                    isSixChoiceTier
                      ? 'min-h-[60px] px-2.5 py-2 flex-row gap-2 text-left'
                      : 'min-h-[84px] px-3 py-2.5 flex-col gap-1.5 text-center'
                  } ${tileStyle}`}
                >
                  {isWrong && (
                    <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-rose-500 text-white flex items-center justify-center">
                      <X className="w-3 h-3" strokeWidth={3} />
                    </span>
                  )}
                  <FlagSvg
                    svg={choice.flagSvg}
                    name={choice.name}
                    className={`${
                      isSixChoiceTier ? 'w-8 h-5.5' : 'w-9 h-6'
                    } rounded border border-black/10 dark:border-white/10 shadow-xs shrink-0`}
                  />
                  <span
                    className={`font-bold break-words ${
                      isSixChoiceTier
                        ? 'text-[13px] leading-tight line-clamp-2 flex-1'
                        : getTileTextSize(choice.name)
                    }`}
                  >
                    {choice.name}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
