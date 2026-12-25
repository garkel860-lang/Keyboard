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

interface GlideEntry {
  word: string;
  baseChars: string[];
  uniqueChars: string[];
  first: string;
  last: string;
  rank: number;
}

function buildGlideEntry(word: string, rank: number): GlideEntry | null {
  if (word.includes('/')) return null;
  const baseWord = stripCombining(word);
  if (baseWord.length < 2 || baseWord.length > 16) return null;
  const baseChars = Array.from(baseWord);
  return {
    word,
    baseChars,
    uniqueChars: Array.from(new Set(baseChars)),
    first: baseChars[0],
    last: baseChars[baseChars.length - 1],
    rank,
  };
}

function buildGlideIndex(words: string[], rankMap: Map<string, number>): GlideEntry[] {
  const entries: GlideEntry[] = [];
  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const entry = buildGlideEntry(word, rankMap.get(word) ?? i);
    if (entry) entries.push(entry);
  }
  return entries;
}

const ENGLISH_GLIDE_INDEX = buildGlideIndex(DICTIONARY_WORDS, WORD_RANK);
const NUER_GLIDE_INDEX = buildGlideIndex(NUER_DICTIONARY_WORDS, NUER_WORD_RANK);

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
  const activeIndex = isNuer ? NUER_GLIDE_INDEX : ENGLISH_GLIDE_INDEX;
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
  const seenWords = new Set<string>();
  const candidates: GlideEntry[] = [];
  for (const raw of extraWords) {
    const lower = raw.toLowerCase();
    if (seenWords.has(lower)) continue;
    const entry = buildGlideEntry(lower, activeRank.get(lower) ?? 0);
    if (entry) {
      seenWords.add(lower);
      candidates.push(entry);
    }
  }

  const scored: { word: string; score: number }[] = [];

  const scoreEntry = (entry: GlideEntry) => {
    if (!startCandidates.has(entry.first) || !endCandidates.has(entry.last)) return;

    let overlapCount = 0;
    for (const c of entry.uniqueChars) {
      if (visitedSet.has(c)) overlapCount++;
    }
    if (overlapCount / entry.uniqueChars.length < 0.45) return;

    const ideal = buildIdealPath(entry.word, keyMap, baseKeyMap);
    if (!ideal) return;

    let shapeDist = 0;
    for (let i = 0; i < 24; i++) {
      shapeDist += dist(userNorm[i], ideal[i]);
    }
    shapeDist /= 24;

    const startRect = baseKeyMap.get(entry.first);
    const endRect = baseKeyMap.get(entry.last);
    if (!startRect || !endRect) return;
    const startErr = dist(start, { x: startRect.cx, y: startRect.cy });
    const endErr = dist(end, { x: endRect.cx, y: endRect.cy });

    const freqBonus = Math.min(entry.rank, 5000) * 0.006;

    let subIdx = 0;
    for (const ch of visited) {
      if (ch === entry.baseChars[subIdx]) subIdx++;
      if (subIdx === entry.baseChars.length) break;
    }
    const subMissPenalty = (entry.baseChars.length - subIdx) * (avgKeyW * 0.14);

    const score = shapeDist + startErr * 0.55 + endErr * 0.55 + freqBonus + subMissPenalty;
    scored.push({ word: entry.word, score });
  };

  for (const entry of candidates) {
    scoreEntry(entry);
  }
  for (let i = 0; i < activeIndex.length; i++) {
    const entry = activeIndex[i];
    if (seenWords.size > 0 && seenWords.has(entry.word)) continue;
    scoreEntry(entry);
  }

  scored.sort((a, b) => a.score - b.score);
  return scored.slice(0, limit).map((s) => s.word);
}
