import { TextShortcut } from '../types/keyboard';

/**
 * Editable Nuer (Thok Naath) starter dictionary example.
 * Replace, add, or remove entries here anytime — suggestions and glide typing
 * read directly from these exports.
 */
export const NUER_DICTIONARY_WORDS: string[] = Array.from(
  new Set([
    // Pronouns & common grammar words
    'ɣän',
    'ji̱n',
    'jɛn',
    'kɔn',
    'kɔɔn',
    'yɛn',
    'kɛn',
    'ci',
    'cɛ',
    'cä',
    'ciɛ̈',
    'bä',
    'bi',
    'bɛ',
    'kɛ',
    'kɛ̈',
    'tɛ̈n',
    'rɛy',
    'mɔ',
    'ɛn',
    'ɛ̱̈',
    'yɛ̈',
    'dɛ̈',
    'dɛ̈t',
    'ti̱',
    'tɔ̈',
    'të',

    // Greetings & everyday phrases
    'thok',
    'naath',
    'male',
    'gɔaa',
    'gɔɔy',
    'jiäk',
    'bɛ̈n',
    'wɔ̈c',
    'ruac',
    'wɛ̈l',
    'wɛ̈t',
    'lɛ̈k',
    'cɔl',
    'ŋäc',
    'nhök',
    'puɔny',
    'lɔc',
    'jɔc',
    'la̱t',
    'kuɛ̈n',
    'gɔ̈ɔ̈r',
    'nyuɔth',
    'thɛ̈k',
    'ti̱t',
    'mɛ̈t',
    'nyɔk',
    'pɛ̈n',
    'pɛl',
    'dhil',
    'ŋot',
    'thil',

    // Family, people & places
    'raan',
    'nyɛn',
    'nyaal',
    'dhɔl',
    'gat',
    'dhuŋ',
    'muɔny',
    'wuɔt',
    'bɛ̈ŋ',
    'ciɛŋ',
    'duɛ̈ɛ̈l',
    'dɔɔr',
    'piny',
    'nhial',
    'nhialic',
    'kuɔth',

    // Nature, food & daily life
    'cäŋ',
    'päi',
    'ruɔ̈n',
    'pi̱',
    'ca̱k',
    'mi̱th',
    'yaŋ',
    'ɣɔk',
    'duɔ̈p',
    'dhi̱ɛ̈th',
    'li̱w',
    'nyin',
    'caar',
    'mɛ̈ɛ̈n',
    'di̱t',
    'tɔt',
    'kɔ̈ɔ̈c',
    'kɔɔr',
    'ŋɔm',
    'ŋɔɔp',
    'tɔc',
    'yiɛn',
    'thɔl',
    'dɔŋ',

    // Numbers
    'kɛl',
    'rɛw',
    'diɔk',
    'ŋuan',
    'dhieec',
    'bäkɛl',
    'bärɛw',
    'bädiɔk',
    'bäŋuan',
    'waal',
    'wäl',
  ])
);

export const NUER_WORD_RANK: Map<string, number> = new Map(
  NUER_DICTIONARY_WORDS.map((word, idx) => [word, idx])
);

/**
 * Editable next-word suggestions (bigrams) for Nuer.
 * Key = previous word typed (lowercase), Value = suggested next words.
 */
export const NUER_BIGRAMS: Record<string, string[]> = {
  thok: ['naath', 'gɔaa', 'ruac'],
  ɣän: ['bä', 'cä', 'ci'],
  ji̱n: ['bi', 'ci', 'cɔl'],
  jɛn: ['ci', 'cɛ', 'bɛ'],
  kɔn: ['bi', 'ci', 'bɛ̈n'],
  ci: ['bɛ̈n', 'wɔ̈c', 'la̱t', 'cɔl'],
  cä: ['bɛ̈n', 'wɔ̈c', 'gɔ̈ɔ̈r'],
  bä: ['bɛ̈n', 'wɔ̈c', 'la̱t', 'gɔ̈ɔ̈r'],
  bi: ['bɛ̈n', 'wɔ̈c', 'la̱t'],
  nhialic: ['kuɔth', 'tɔ̈', 'gɔaa'],
  male: ['gɔaa', 'naath', 'raan'],
  ciɛ̈: ['ŋäc', 'gɔaa', 'bɛ̈n'],
  raan: ['di̱t', 'gɔaa', 'naath'],
  gat: ['naath', 'dhuŋ', 'nyɛn'],
  kɛ: ['thok', 'naath', 'kɛn'],
};

/**
 * Example Nuer text shortcuts (merged into shortcut list when desired).
 */
export const NUER_DEFAULT_SHORTCUTS: TextShortcut[] = [
  { id: 'nuer-tn', shortcut: 'tn', phrase: 'Thok Naath' },
  { id: 'nuer-mg', shortcut: 'mg', phrase: 'Male, ciɛ̈ gɔaa?' },
];
