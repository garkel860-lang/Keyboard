import { KeyRect, LayoutId, Point } from '../types/keyboard';
import { DICTIONARY_WORDS, WORD_RANK } from '../data/dictionary';
import { NUER_DICTIONARY_WORDS, NUER_WORD_RANK } from '../data/nuerDictionary';

function dist(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function stripCombining(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function isLetterGlyph(key: string): boolean {
  return /^[\p{L}\p{M}]+$/u.test(key);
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

function buildIdealPath(word: string, keyMap: Map<string, KeyRect>, baseKeyMap: Map<string, KeyRect>): Point[] | null {
  const chars = Array.from(word.toLowerCase());
  const pts: Point[] = [];
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const stripped = stripCombining(ch);
    if (i > 0 && ch === chars[i - 1]) continue;
    const rect = keyMap.get(ch) || baseKeyMap.get(stripped);
    if (!rect) continue;
    // Skip combining marks that map to same key coordinate as previous point
    if (pts.length > 0 && pts[pts.length - 1].x === rect.cx && pts[pts.length - 1].y === rect.cy) continue;
    pts.push({ x: rect.cx, y: rect.cy });
  }
  if (pts.length === 0) return null;
  return normalizePath(pts, 24);
}

/**
 * Matches a pointer glide path against dictionary + personal words
 * supporting both English and Nuer (Unicode letters + combining marks).
 */
export function matchGlideWords(
  rawPoints: Point[],
  keyRects: KeyRect[],
  extraWords: string[] = [],
  limit = 3,
  layoutId: LayoutId = 'nuer'
): string[] {
  if (rawPoints.length < 3 || keyRects.length === 0) return [];

  const isNuer = layoutId === 'nuer';
  const activeDict = isNuer ? NUER_DICTIONARY_WORDS : DICTIONARY_WORDS;
  const activeRank = isNuer ? NUER_WORD_RANK : WORD_RANK;

  const keyMap = new Map<string, KeyRect>();
  const baseKeyMap = new Map<string, KeyRect>();
  for (const r of keyRects) {
    if (isLetterGlyph(r.key)) {
      const k = r.key.toLowerCase();
      keyMap.set(k, r);
      const base = stripCombining(k);
      if (!baseKeyMap.has(base)) baseKeyMap.set(base, r);
    }
  }

  const start = rawPoints[0];
  const end = rawPoints[rawPoints.length - 1];

  const visited: string[] = [];
  for (const pt of rawPoints) {
    let bestKey: string | null = null;
    let bestD = Infinity;
    for (const [k, rect] of keyMap) {
      const d = dist(pt, { x: rect.cx, y: rect.cy });
      if (d < bestD && d < Math.max(rect.w, rect.h) * 0.95) {
        bestD = d;
        bestKey = stripCombining(k);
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

  for (const [k, rect] of baseKeyMap) {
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
  const pool =
    extraWords.length > 0
      ? Array.from(new Set([...extraWords.map((w) => w.toLowerCase()), ...activeDict]))
      : activeDict;

  const scored: { word: string; score: number }[] = [];

  for (const word of pool) {
    const baseWord = stripCombining(word);
    if (baseWord.length < 2 || baseWord.length > 16) continue;
    const baseChars = Array.from(baseWord);
    const first = baseChars[0];
    const last = baseChars[baseChars.length - 1];
    if (!startCandidates.has(first) || !endCandidates.has(last)) continue;

    const uniqueChars = new Set(baseChars);
    const overlapCount = Array.from(uniqueChars).filter((c) => visitedSet.has(c)).length;
    if (overlapCount / uniqueChars.size < 0.45) continue;

    const ideal = buildIdealPath(word, keyMap, baseKeyMap);
    if (!ideal) continue;

    let shapeDist = 0;
    for (let i = 0; i < 24; i++) {
      shapeDist += dist(userNorm[i], ideal[i]);
    }
    shapeDist /= 24;

    const startRect = baseKeyMap.get(first);
    const endRect = baseKeyMap.get(last);
    if (!startRect || !endRect) continue;
    const startErr = dist(start, { x: startRect.cx, y: startRect.cy });
    const endErr = dist(end, { x: endRect.cx, y: endRect.cy });

    const rank = activeRank.get(word) ?? 900;
    const freqBonus = Math.min(rank, 1500) * 0.011;

    let subIdx = 0;
    for (const ch of visited) {
      if (ch === baseChars[subIdx]) subIdx++;
      if (subIdx === baseChars.length) break;
    }
    const subMissPenalty = (baseChars.length - subIdx) * (avgKeyW * 0.14);

    const score = shapeDist + startErr * 0.55 + endErr * 0.55 + freqBonus + subMissPenalty;
    scored.push({ word, score });
  }

  scored.sort((a, b) => a.score - b.score);
  return scored.slice(0, limit).map((s) => s.word);
}
