import borderData from '../data/borderData.json' with { type: 'json' };
import { filterByContinent, randomInt, shuffle } from '../data/countryMeta.js';

export function getBorderEntry(iso2) {
  return borderData[iso2] || null;
}

export function getNeighbors(iso2) {
  return borderData[iso2]?.neighbors || [];
}

/**
 * Computes shortest hop distances from every reachable node in allowedSet to targetIso,
 * avoiding any nodes in blockedSet.
 */
export function bfsDistancesTo(targetIso, allowedSet, blockedSet = new Set()) {
  const dist = new Map();
  if (!borderData[targetIso] || !allowedSet.has(targetIso)) return dist;

  dist.set(targetIso, 0);
  const queue = [targetIso];
  let head = 0;

  while (head < queue.length) {
    const cur = queue[head++];
    const d = dist.get(cur);
    const nbrs = borderData[cur]?.neighbors || [];
    for (const next of nbrs) {
      if (!allowedSet.has(next)) continue;
      if (blockedSet.has(next)) continue;
      if (dist.has(next)) continue;
      dist.set(next, d + 1);
      queue.push(next);
    }
  }

  return dist;
}

/**
 * Returns one shortest path [startIso, ..., goalIso] inside allowedSet (or null if disconnected).
 */
export function findShortestPath(startIso, goalIso, allowedSet) {
  if (startIso === goalIso) return [startIso];
  const prev = new Map();
  prev.set(startIso, null);
  const queue = [startIso];
  let head = 0;

  while (head < queue.length) {
    const cur = queue[head++];
    if (cur === goalIso) break;
    const nbrs = shuffle(borderData[cur]?.neighbors || []);
    for (const next of nbrs) {
      if (!allowedSet.has(next) || prev.has(next)) continue;
      prev.set(next, cur);
      queue.push(next);
    }
  }

  if (!prev.has(goalIso)) return null;

  const path = [];
  let node = goalIso;
  while (node !== null) {
    path.push(node);
    node = prev.get(node);
  }
  path.reverse();
  return path;
}

/**
 * Picks a fun randomized Start -> Goal route with a minimum of 4 intermediate countries
 * (4 to 6 countries between Start and Finish). Falls back to global routes for Oceania (all islands).
 */
export function pickBorderRoute(
  countries,
  continent,
  usedPairKeys = new Set(),
  minIntermediate = 4,
  maxIntermediate = 6
) {
  const effectiveContinent = continent === 'Oceania' ? 'All' : continent;
  const regionPool = filterByContinent(countries, effectiveContinent).filter(
    (c) => Boolean(borderData[c.iso2])
  );
  const allowedSet = new Set(regionPool.map((c) => c.iso2));
  const byIso = new Map(countries.map((c) => [c.iso2, c]));

  const shuffledStarts = shuffle(regionPool);

  for (const startCountry of shuffledStarts) {
    const distMap = bfsDistancesTo(startCountry.iso2, allowedSet);
    const candidates = [];
    for (const [iso, d] of distMap.entries()) {
      const intermediateCount = d - 1;
      if (intermediateCount >= minIntermediate && intermediateCount <= maxIntermediate) {
        const pairKey = [startCountry.iso2, iso].sort().join('-');
        if (!usedPairKeys.has(pairKey)) {
          candidates.push({ iso, intermediateCount, pairKey });
        }
      }
    }

    if (candidates.length > 0) {
      const picked = candidates[randomInt(candidates.length)];
      const path = findShortestPath(startCountry.iso2, picked.iso, allowedSet);
      if (path && path.length >= minIntermediate + 2) {
        usedPairKeys.add(picked.pairKey);
        return {
          start: startCountry,
          goal: byIso.get(picked.iso),
          shortestPath: path,
          hopsNeeded: path.length - 2, // intermediate countries to bridge
          effectiveContinent,
          allowedSet,
          regionPool,
        };
      }
    }
  }

  // Fallback if usedPairKeys exhausted in a region: allow repeats
  if (usedPairKeys.size > 0) {
    usedPairKeys.clear();
    return pickBorderRoute(countries, continent, usedPairKeys, minIntermediate, maxIntermediate);
  }

  return null;
}

/**
 * Great-circle distance in km between two [lon, lat] points (Haversine).
 */
export function haversineKm([lon1, lat1], [lon2, lat2]) {
  const toRad = Math.PI / 180;
  const dLat = (lat2 - lat1) * toRad;
  const dLon = (lon2 - lon1) * toRad;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * toRad) * Math.cos(lat2 * toRad) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Picks a high-difficulty Border Blitz ("Spot the Neighbors") round:
 * - Target country has >= 2 real land neighbors
 * - 6 total choices: 2..4 real neighbors + remaining decoys
 * - ALL decoys are strictly geographically nearby non-neighboring countries
 *   (same continent first, ranked closest by Haversine distance to target)
 */
export function pickBorderBlitzRound(countries, continent, usedTargets = new Set()) {
  const effectiveContinent = continent === 'Oceania' ? 'All' : continent;
  const byIso = new Map(countries.map((c) => [c.iso2, c]));

  const eligible = filterByContinent(countries, effectiveContinent).filter((c) => {
    const nbrs = borderData[c.iso2]?.neighbors || [];
    return nbrs.length >= 2;
  });

  let candidates = eligible.filter((c) => !usedTargets.has(c.iso2));
  if (candidates.length === 0) {
    usedTargets.clear();
    candidates = eligible;
  }

  const target = shuffle(candidates)[0];
  if (!target) return null;
  usedTargets.add(target.iso2);

  const realNeighborIsos = borderData[target.iso2].neighbors.filter((iso) => byIso.has(iso));
  const realNeighborSet = new Set(realNeighborIsos);

  // Pick 2..4 real neighbors (prefer 3 or 4 when available for strong challenge)
  const maxPick = Math.min(4, realNeighborIsos.length);
  const minPick = realNeighborIsos.length >= 3 ? 3 : 2;
  const numNeighbors = minPick + randomInt(maxPick - minPick + 1);
  const pickedNeighbors = shuffle(realNeighborIsos)
    .slice(0, numNeighbors)
    .map((iso) => byIso.get(iso));

  const decoyCount = 6 - pickedNeighbors.length;
  const targetCoord = borderData[target.iso2]?.c || [target.lon, target.lat];

  const rankClosest = (list) =>
    list
      .map((c) => {
        const coord = borderData[c.iso2]?.c || [c.lon, c.lat];
        return { country: c, dist: haversineKm(targetCoord, coord) };
      })
      .sort((a, b) => a.dist - b.dist)
      .map((x) => x.country);

  const isEligibleDecoy = (c) =>
    c.iso2 !== target.iso2 && !realNeighborSet.has(c.iso2);

  // Strictly pull decoys from geographically closest non-neighbors in the same continent first
  const sameContClosest = rankClosest(
    countries.filter((c) => c.continent === target.continent && isEligibleDecoy(c))
  );
  const windowSize = Math.min(sameContClosest.length, decoyCount + 3);
  const decoys = shuffle(sameContClosest.slice(0, windowSize)).slice(0, decoyCount);

  if (decoys.length < decoyCount) {
    const used = new Set([target.iso2, ...realNeighborIsos, ...decoys.map((c) => c.iso2)]);
    const globalClosest = rankClosest(
      countries.filter((c) => !used.has(c.iso2))
    );
    const need = decoyCount - decoys.length;
    decoys.push(...shuffle(globalClosest.slice(0, need + 2)).slice(0, need));
  }

  return {
    target,
    effectiveContinent,
    targetNeighborIsos: pickedNeighbors.map((c) => c.iso2),
    options: shuffle([...pickedNeighbors, ...decoys]),
  };
}

/**
 * Builds 4 (or 6 in Hardcore Tier 2) randomized Bento choices for the current frontier country:
 * - 1 valid optimal next neighbor on the shortest path toward goalIso
 * - Remaining decoys are geographically close countries from the SAME continent as the
 *   correct next country (sampled from the nearest non-neighboring candidates so choices are
 *   both genuinely challenging AND fresh every round), guaranteed NOT to border currIso.
 */
export function buildHopChoices(currIso, goalIso, chain, route, allCountries, choiceCount = 4) {
  const byIso = new Map(allCountries.map((c) => [c.iso2, c]));
  const blocked = new Set(chain.filter((iso) => iso !== currIso));
  const distToGoal = bfsDistancesTo(goalIso, route.allowedSet, blocked);
  const currDist = distToGoal.get(currIso);

  const currNeighbors = new Set(getNeighbors(currIso));
  const chainSet = new Set(chain);

  const optimalNeighbors = [];
  for (const nbr of currNeighbors) {
    if (nbr === goalIso || chainSet.has(nbr)) continue;
    const d = distToGoal.get(nbr);
    if (d !== undefined && currDist !== undefined && d === currDist - 1) {
      optimalNeighbors.push(nbr);
    }
  }

  // Fallback: any unvisited neighbor that can still reach goalIso
  let correctIso = null;
  if (optimalNeighbors.length > 0) {
    correctIso = optimalNeighbors[randomInt(optimalNeighbors.length)];
  } else {
    const reachable = [...currNeighbors].filter(
      (n) => n !== goalIso && !chainSet.has(n) && distToGoal.has(n)
    );
    if (reachable.length > 0) {
      reachable.sort((a, b) => distToGoal.get(a) - distToGoal.get(b));
      correctIso = reachable[0];
    }
  }

  const correctCountry = byIso.get(correctIso);
  if (!correctCountry) return [];

  const decoyCount = Math.max(3, choiceCount - 1);
  const targetCoord = borderData[correctIso]?.c || borderData[currIso]?.c;

  const isEligibleDecoy = (c) =>
    c.iso2 !== currIso &&
    c.iso2 !== goalIso &&
    c.iso2 !== correctIso &&
    !chainSet.has(c.iso2) &&
    !currNeighbors.has(c.iso2);

  const rankByDistance = (list) => {
    const withDist = list.map((c) => {
      const coord = borderData[c.iso2]?.c;
      const dist =
        targetCoord && coord ? haversineKm(targetCoord, coord) : 20000;
      return { country: c, dist };
    });
    withDist.sort((a, b) => a.dist - b.dist);
    return withDist.map((x) => x.country);
  };

  // 1) Strongly prefer countries in the SAME continent as the correct answer, closest first
  const sameContinent = rankByDistance(
    allCountries.filter((c) => c.continent === correctCountry.continent && isEligibleDecoy(c))
  );

  // Sample randomly from the closest window (decoyCount + 4) so choices stay tight geographically
  // while still feeling freshly randomized across rounds!
  const nearbyWindowSize = Math.min(sameContinent.length, decoyCount + 4);
  const decoys = shuffle(sameContinent.slice(0, nearbyWindowSize)).slice(0, decoyCount);

  // 2) If same-continent non-neighbors weren't enough, fill with geographically closest global non-neighbors
  if (decoys.length < decoyCount) {
    const used = new Set([currIso, goalIso, correctIso, ...chain, ...decoys.map((c) => c.iso2)]);
    const globalNearby = rankByDistance(
      allCountries.filter((c) => !used.has(c.iso2) && !currNeighbors.has(c.iso2))
    );
    const need = decoyCount - decoys.length;
    const extraWindow = Math.min(globalNearby.length, need + 3);
    decoys.push(...shuffle(globalNearby.slice(0, extraWindow)).slice(0, need));
  }

  return shuffle([correctCountry, ...decoys]);
}

function wrapDeltaLon(dLon) {
  let d = ((dLon + 540) % 360) - 180;
  if (d < -180) d += 360;
  return d;
}

/**
 * Projects a set of countries onto a shared SVG canvas (320 x 196) using a local
 * cos(lat)-corrected equirectangular projection centered on the route corridor.
 * Keeps camera rock-steady from Hop 0 through route completion so new countries
 * snap right into the blank space between Start and Goal.
 */
export function projectRouteMap(frameIsos, renderIsos, width = 320, height = 196, pad = 16) {
  const validFrame = frameIsos.filter((iso) => Boolean(borderData[iso]));
  if (validFrame.length === 0) {
    return { pathsByIso: {}, centroidsByIso: {} };
  }

  // Circular mean longitude handles antimeridian cleanly (e.g., Russia)
  let sumSin = 0;
  let sumCos = 0;
  let sumLat = 0;
  for (const iso of validFrame) {
    const [lon, lat] = borderData[iso].c;
    const rad = (lon * Math.PI) / 180;
    sumSin += Math.sin(rad);
    sumCos += Math.cos(rad);
    sumLat += lat;
  }

  const centerLon = (Math.atan2(sumSin, sumCos) * 180) / Math.PI;
  const centerLat = sumLat / validFrame.length;
  const cosLat = Math.max(0.25, Math.cos((centerLat * Math.PI) / 180));

  const toLocal = (lon, lat) => [wrapDeltaLon(lon - centerLon) * cosLat, -(lat - centerLat)];

  const unwrapRing = (ring) => {
    const out = [];
    let prevLon = wrapDeltaLon(ring[0][0] - centerLon);
    out.push([prevLon * cosLat, -(ring[0][1] - centerLat)]);
    for (let i = 1; i < ring.length; i++) {
      const step = wrapDeltaLon(ring[i][0] - centerLon - prevLon);
      prevLon += step;
      out.push([prevLon * cosLat, -(ring[i][1] - centerLat)]);
    }
    return out;
  };

  // Compute bounding box across the framing corridor
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  const includeIsoInBounds = (iso) => {
    const entry = borderData[iso];
    if (!entry) return;
    for (const ring of entry.rings) {
      if (ring.length < 3) continue;
      for (const [lx, ly] of unwrapRing(ring)) {
        if (lx < minX) minX = lx;
        if (lx > maxX) maxX = lx;
        if (ly < minY) minY = ly;
        if (ly > maxY) maxY = ly;
      }
    }
  };

  for (const iso of validFrame) includeIsoInBounds(iso);
  // Also ensure any rendered country stays inside frame if player took an alternate branch
  for (const iso of renderIsos) includeIsoInBounds(iso);

  const spanX = Math.max(0.5, maxX - minX);
  const spanY = Math.max(0.5, maxY - minY);
  const scale = Math.min((width - pad * 2) / spanX, (height - pad * 2) / spanY);

  const offsetX = (width - spanX * scale) / 2 - minX * scale;
  const offsetY = (height - spanY * scale) / 2 - minY * scale;

  const toSvg = (lon, lat) => {
    const [lx, ly] = toLocal(lon, lat);
    return [lx * scale + offsetX, ly * scale + offsetY];
  };

  const pathsByIso = {};
  const centroidsByIso = {};

  for (const iso of renderIsos) {
    const entry = borderData[iso];
    if (!entry) continue;

    const subpaths = [];
    for (const ring of entry.rings) {
      if (ring.length < 3) continue;
      const coords = unwrapRing(ring).map(([lx, ly]) => {
        const sx = lx * scale + offsetX;
        const sy = ly * scale + offsetY;
        return `${sx.toFixed(1)},${sy.toFixed(1)}`;
      });
      subpaths.push(`M${coords.join('L')}Z`);
    }

    pathsByIso[iso] = subpaths.join('');
    const [cx, cy] = toSvg(entry.c[0], entry.c[1]);
    centroidsByIso[iso] = [Number(cx.toFixed(1)), Number(cy.toFixed(1))];
  }

  return { pathsByIso, centroidsByIso };
}
