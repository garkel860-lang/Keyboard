import { KeyRect, Point } from '../types/keyboard';
import { DICTIONARY_WORDS, WORD_RANK } from '../data/dictionary';

function dist(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function normalizePath(points: Point[], targetCount = 24): Point[] {
  if (points.length === 0) return [];
  if (points.length === 1) return Array(targetCount).fill(points[0]);

  let totalLen = 0;
  for (let i = 1; i < points.length; i++) {
    totalLen += dist(points[i - 1], points[i]);
  }
  if (totalLen < 1) return Array(targetCount).fill(points[0]);

  const step = totalLen / (targetCount - 1);
  const resampled: Point[] = [points[0]];
  let accum = 0;

  for (let i = 1; i < points.length && resampled.length < targetCount; i++) {
    let p1 = points[i - 1];
    const p2 = points[i];
    let d = dist(p1, p2);
    while (accum + d >= step && resampled.length < targetCount) {
      const t = (step - accum) / d;
      const np = { x: p1.x + (p2.x - p1.x) * t, y: p1.y + (p2.y - p1.y) * t };
      resampled.push(np);
      p1 = np;
      d = dist(p1, p2);
      accum = 0;
    }
    accum += d;
  }

  while (resampled.length < targetCount) {
    resampled.push(points[points.length - 1]);
  }
  return resampled;
}

function buildIdealPath(word: string, keyMap: Map<string, KeyRect>): Point[] | null {
  const pts: Point[] = [];
  for (let i = 0; i < word.length; i++) {
    const ch = word[i];
    // Skip consecutive duplicate letters for gesture matching
    if (i > 0 && ch === word[i - 1]) continue;
    const rect = keyMap.get(ch);
    if (!rect) return null;
    pts.push({ x: rect.cx, y: rect.cy });
  }
  if (pts.length === 0) return null;
  return normalizePath(pts, 24);
}

/**
 * Matches a pointer glide path against dictionary + personal words
 * using endpoint affinity, normalized polyline distance, and key subsequence overlap.
 */
export function matchGlideWords(
  rawPoints: Point[],
  keyRects: KeyRect[],
  extraWords: string[] = [],
  limit = 3
): string[] {
  if (rawPoints.length < 3 || keyRects.length === 0) return [];

  const keyMap = new Map<string, KeyRect>();
  for (const r of keyRects) {
    if (r.key.length === 1 && /[a-z]/i.test(r.key)) {
      keyMap.set(r.key.toLowerCase(), r);
    }
  }

  const start = rawPoints[0];
  const end = rawPoints[rawPoints.length - 1];

  // Collect keys crossed in sequence (deduplicated consecutive)
  const visited: string[] = [];
  for (const pt of rawPoints) {
    let bestKey: string | null = null;
    let bestD = Infinity;
    for (const [k, rect] of keyMap) {
      const d = dist(pt, { x: rect.cx, y: rect.cy });
      if (d < bestD && d < Math.max(rect.w, rect.h) * 0.95) {
        bestD = d;
        bestKey = k;
      }
    }
    if (bestKey && visited[visited.length - 1] !== bestKey) {
      visited.push(bestKey);
    }
  }

  if (visited.length === 0) return [];

  const startCandidates = new Set<string>();
  const endCandidates = new Set<string>();
  const avgKeyW = keyRects.reduce((sum, k) => sum + k.w, 0) / keyRects.length;
  const endpointRadius = avgKeyW * 1.45;

  for (const [k, rect] of keyMap) {
    if (dist(start, { x: rect.cx, y: rect.cy }) <= endpointRadius) {
      startCandidates.add(k);
    }
    if (dist(end, { x: rect.cx, y: rect.cy }) <= endpointRadius) {
      endCandidates.add(k);
    }
  }
  if (startCandidates.size === 0) startCandidates.add(visited[0]);
  if (endCandidates.size === 0) endCandidates.add(visited[visited.length - 1]);

  const userNorm = normalizePath(rawPoints, 24);
  const visitedSet = new Set(visited);
  const pool = extraWords.length > 0
    ? Array.from(new Set([...extraWords.map((w) => w.toLowerCase()), ...DICTIONARY_WORDS]))
    : DICTIONARY_WORDS;

  const scored: { word: string; score: number }[] = [];

  for (const word of pool) {
    if (word.length < 2 || word.length > 16) continue;
    const first = word[0];
    const last = word[word.length - 1];
    if (!startCandidates.has(first) || !endCandidates.has(last)) continue;
    if (!/^[a-z]+$/.test(word)) continue;

    // Quick length sanity check
    const uniqueRatio = Array.from(new Set(word.split(''))).filter((c) => visitedSet.has(c)).length / new Set(word.split('')).size;
    if (uniqueRatio < 0.45) continue;

    const ideal = buildIdealPath(word, keyMap);
    if (!ideal) continue;

    let shapeDist = 0;
    for (let i = 0; i < 24; i++) {
      shapeDist += dist(userNorm[i], ideal[i]);
    }
    shapeDist /= 24;

    const startRect = keyMap.get(first)!;
    const endRect = keyMap.get(last)!;
    const startErr = dist(start, { x: startRect.cx, y: startRect.cy });
    const endErr = dist(end, { x: endRect.cx, y: endRect.cy });

    const rank = WORD_RANK.get(word) ?? 900;
    const freqBonus = Math.min(rank, 1500) * 0.011;

    // Subsequence bonus
    let subIdx = 0;
    for (const ch of visited) {
      if (ch === word[subIdx]) subIdx++;
      if (subIdx === word.length) break;
    }
    const subMissPenalty = (word.length - subIdx) * (avgKeyW * 0.14);

    const score = shapeDist + startErr * 0.55 + endErr * 0.55 + freqBonus + subMissPenalty;
    scored.push({ word, score });
  }

  scored.sort((a, b) => a.score - b.score);
  return scored.slice(0, limit).map((s) => s.word);
}
