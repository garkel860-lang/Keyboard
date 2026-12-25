import { BIGRAMS, DICTIONARY_WORDS, WORD_RANK } from '../data/dictionary';
import { NUER_BIGRAMS, NUER_DICTIONARY_WORDS, NUER_WORD_RANK } from '../data/nuerDictionary';
import { LayoutId, TextShortcut } from '../types/keyboard';

export interface PredictionItem {
  label: string;
  insertText: string;
  isShortcut?: boolean;
  isPrimary?: boolean;
}

function editDistanceAtMostOne(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
    } else {
      edits++;
      if (edits > 1) return false;
      if (a.length > b.length) i++;
      else if (b.length > a.length) j++;
      else {
        i++;
        j++;
      }
    }
  }
  if (i < a.length || j < b.length) edits++;
  return edits <= 1;
}

function stripCombining(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

interface IndexedWord {
  word: string;
  stripped: string;
  rank: number;
}

const FALLBACK_RANK = 999999;

function buildIndex(words: string[], rankMap: Map<string, number>): IndexedWord[] {
  return words.map((word, idx) => ({
    word,
    stripped: stripCombining(word),
    rank: rankMap.get(word) ?? idx,
  }));
}

const ENGLISH_INDEX = buildIndex(DICTIONARY_WORDS, WORD_RANK);
const NUER_INDEX = buildIndex(NUER_DICTIONARY_WORDS, NUER_WORD_RANK);

const WORD_BEFORE_CURSOR_RE = /(?:^|[\s([{"'“‘.,;:!?])(\/[\p{L}\p{M}'’\/-]*|[\p{L}\p{M}][\p{L}\p{M}'’\/-]*)$/u;

export function getWordContextBeforeCursor(text: string, cursor: number): {
  currentWord: string;
  previousWord: string;
  wordStart: number;
  isSentenceStart: boolean;
} {
  const before = text.slice(0, cursor);
  const wordMatch = before.match(WORD_BEFORE_CURSOR_RE);
  const currentWord = wordMatch ? wordMatch[1] : '';
  const wordStart = wordMatch ? cursor - currentWord.length : cursor;

  const beforeCurrent = before.slice(0, wordStart).trimEnd();
  const prevMatch = beforeCurrent.match(WORD_BEFORE_CURSOR_RE);
  const previousWord = prevMatch ? prevMatch[1].toLowerCase() : '';

  const trimmed = before.slice(0, wordStart).trimEnd();
  const isSentenceStart =
    trimmed.length === 0 || /[.!?]\s*$/.test(trimmed) || /\n$/.test(before.slice(0, wordStart));

  return { currentWord, previousWord, wordStart, isSentenceStart };
}

function matchCasing(suggestion: string, template: string): string {
  if (!template) return suggestion;
  const firstTemplate = Array.from(template)[0];
  if (template.length > 1 && template === template.toUpperCase() && template !== template.toLowerCase()) {
    return suggestion.toUpperCase();
  }
  if (firstTemplate && firstTemplate === firstTemplate.toUpperCase() && firstTemplate !== firstTemplate.toLowerCase()) {
    const chars = Array.from(suggestion);
    chars[0] = chars[0].toUpperCase();
    return chars.join('');
  }
  return suggestion;
}

export function getPredictions(
  text: string,
  cursor: number,
  shortcuts: TextShortcut[],
  personalWords: string[],
  layoutId: LayoutId = 'nuer'
): PredictionItem[] {
  const isNuer = layoutId === 'nuer';
  const activeIndex = isNuer ? NUER_INDEX : ENGLISH_INDEX;
  const activeRank = isNuer ? NUER_WORD_RANK : WORD_RANK;
  const activeBigrams = isNuer ? NUER_BIGRAMS : BIGRAMS;

  const { currentWord, previousWord, isSentenceStart } = getWordContextBeforeCursor(text, cursor);

  // If no active word, suggest bigram next words
  if (!currentWord) {
    const defaultNext = isNuer
      ? isSentenceStart
        ? ['Male', 'Ɣän', 'Thok']
        : ['kɛ', 'ci', 'bä']
      : isSentenceStart
        ? ['The', 'I', 'Hey']
        : ['the', 'to', 'and'];
    const nextList = activeBigrams[previousWord] || activeBigrams[stripCombining(previousWord)] || defaultNext;
    const formatted = nextList.slice(0, 3).map((w) => {
      const chars = Array.from(w);
      const display = isSentenceStart && chars[0] ? chars[0].toUpperCase() + chars.slice(1).join('') : w;
      return {
        label: display,
        insertText: display,
      };
    });
    // Place best match in the middle like real Gboard
    if (formatted.length === 3) {
      return [formatted[1], { ...formatted[0], isPrimary: true }, formatted[2]];
    }
    return formatted;
  }

  const lower = currentWord.toLowerCase();
  const baseLower = stripCombining(lower);
  const shortcutMatch = shortcuts.find((s) => s.shortcut.toLowerCase() === lower);

  const prefixMatches: string[] = [];
  const fuzzyMatches: string[] = [];
  const seen = new Set<string>();
  const exactExistsInPersonal = personalWords.some((w) => w.toLowerCase() === lower);

  // 1. Check personal words first
  for (const raw of personalWords) {
    const w = raw.toLowerCase();
    if (seen.has(w)) continue;
    const stripped = stripCombining(w);
    if (w.startsWith(lower)) {
      seen.add(w);
      prefixMatches.push(w);
    } else if (isNuer && baseLower.length >= 1 && stripped.startsWith(baseLower)) {
      seen.add(w);
      fuzzyMatches.push(w);
    } else if (lower.length >= 3 && Math.abs(w.length - lower.length) <= 1 && editDistanceAtMostOne(lower, w)) {
      seen.add(w);
      fuzzyMatches.push(w);
    }
  }

  // 2. Ensure exact dictionary match is always included before capping
  if (!exactExistsInPersonal && activeRank.has(lower) && !seen.has(lower)) {
    seen.add(lower);
    prefixMatches.push(lower);
  }

  // 3. Scan frequency-ordered precomputed index (no per-keystroke normalize calls)
  const MAX_PREFIX = 40;
  const MAX_FUZZY = 40;
  const allowStrippedPrefix = isNuer && baseLower.length >= 1;
  const allowEditDist = lower.length >= 3;

  for (let i = 0; i < activeIndex.length; i++) {
    if (prefixMatches.length >= MAX_PREFIX && fuzzyMatches.length >= MAX_FUZZY) break;
    const entry = activeIndex[i];
    if (seen.has(entry.word)) continue;

    if (prefixMatches.length < MAX_PREFIX && entry.word.startsWith(lower)) {
      seen.add(entry.word);
      prefixMatches.push(entry.word);
    } else if (fuzzyMatches.length < MAX_FUZZY) {
      if (allowStrippedPrefix && entry.stripped.startsWith(baseLower)) {
        seen.add(entry.word);
        fuzzyMatches.push(entry.word);
      } else if (allowEditDist && Math.abs(entry.word.length - lower.length) <= 1 && editDistanceAtMostOne(lower, entry.word)) {
        seen.add(entry.word);
        fuzzyMatches.push(entry.word);
      }
    }
  }

  prefixMatches.sort((a, b) => {
    if (a === lower) return -1;
    if (b === lower) return 1;
    return (activeRank.get(a) ?? FALLBACK_RANK) - (activeRank.get(b) ?? FALLBACK_RANK);
  });

  fuzzyMatches.sort((a, b) => (activeRank.get(a) ?? FALLBACK_RANK) - (activeRank.get(b) ?? FALLBACK_RANK));

  const combined = [...prefixMatches, ...fuzzyMatches];
  const items: PredictionItem[] = [];

  if (shortcutMatch) {
    items.push({
      label: shortcutMatch.phrase.length > 22 ? shortcutMatch.phrase.slice(0, 21) + '…' : shortcutMatch.phrase,
      insertText: shortcutMatch.phrase,
      isShortcut: true,
      isPrimary: true,
    });
  }

  for (const word of combined) {
    if (items.length >= 3) break;
    const cased = matchCasing(word, currentWord);
    if (items.some((i) => i.insertText.toLowerCase() === cased.toLowerCase())) continue;
    items.push({ label: cased, insertText: cased });
  }

  if (items.length < 3 && !items.some((i) => i.insertText === currentWord)) {
    items.unshift({ label: currentWord, insertText: currentWord });
  }

  // Ensure middle slot is the primary suggestion like Gboard
  if (items.length === 3) {
    const primaryIdx = items.findIndex((i) => i.isPrimary);
    if (primaryIdx === 0) {
      return [items[1], items[0], items[2]];
    }
    if (primaryIdx === -1) {
      return [items[1], { ...items[0], isPrimary: true }, items[2]];
    }
  }

  return items.slice(0, 3);
}

// Unicode text stylers for Gboard-like quick formatting strip
export const TEXT_FORMATTERS = [
  {
    id: 'title',
    label: 'Title Case',
    transform: (s: string) => s.replace(/\b\w/g, (c) => c.toUpperCase()),
  },
  {
    id: 'upper',
    label: 'UPPER',
    transform: (s: string) => s.toUpperCase(),
  },
  {
    id: 'lower',
    label: 'lower',
    transform: (s: string) => s.toLowerCase(),
  },
  {
    id: 'bold',
    label: '𝐁𝐨𝐥𝐝',
    transform: (s: string) => mapUnicode(s, 0x1d400, 0x1d41a, 0x1d7ce),
  },
  {
    id: 'italic',
    label: '𝐼𝑡𝑎𝑙𝑖𝑐',
    transform: (s: string) => mapUnicode(s, 0x1d434, 0x1d44e),
  },
  {
    id: 'mono',
    label: '𝙼𝚘𝚗𝚘',
    transform: (s: string) => mapUnicode(s, 0x1d670, 0x1d68a, 0x1d7f6),
  },
];

function mapUnicode(str: string, upperStart: number, lowerStart: number, digitStart?: number): string {
  return Array.from(str)
    .map((ch) => {
      const code = ch.charCodeAt(0);
      if (code >= 65 && code <= 90) return String.fromCodePoint(upperStart + (code - 65));
      if (code >= 97 && code <= 122) return String.fromCodePoint(lowerStart + (code - 97));
      if (digitStart !== undefined && code >= 48 && code <= 57) return String.fromCodePoint(digitStart + (code - 48));
      return ch;
    })
    .join('');
}
