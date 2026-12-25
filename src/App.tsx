import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, SlidersHorizontal } from 'lucide-react';
import {
  ChatMessage,
  ComposeMode,
  KeyboardOverlay,
  KeyboardSettings,
  LayoutId,
  ShiftState,
  SidebarTab,
  TextShortcut,
  ClipboardItem,
} from './types/keyboard';
import { DEFAULT_SHORTCUTS } from './data/dictionary';
import { NUER_DEFAULT_SHORTCUTS } from './data/nuerDictionary';
import { LETTER_LAYOUTS } from './data/layouts';
import { getThemeById } from './data/themes';
import {
  getPredictions,
  getWordContextBeforeCursor,
  PredictionItem,
} from './utils/predict';
import { ComposeArea } from './components/ComposeArea';
import { KeyboardView } from './components/KeyboardView';
import { StudioSidebar } from './components/StudioSidebar';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';

const STORAGE_KEYS = {
  settings: 'gboard_web_settings_v2',
  text: 'gboard_web_text_v1',
  messages: 'gboard_web_messages_v1',
  clipboard: 'gboard_web_clipboard_v1',
  shortcuts: 'gboard_web_shortcuts_v2',
  dictionary: 'gboard_web_dictionary_v1',
  recentEmojis: 'gboard_web_recent_emojis_v1',
};

const DEFAULT_SETTINGS: KeyboardSettings = {
  themeId: 'pixel-light',
  layoutId: 'nuer',
  showNumberRow: false,
  showKeyBorders: true,
  showPopupPreview: true,
  soundEnabled: true,
  hapticsEnabled: true,
  autoCapitalize: true,
  doubleSpacePeriod: true,
  glideTyping: true,
  showSuggestions: true,
  oneHandedMode: 'off',
  height: 'normal',
  phonePreview: false,
  syncPhysicalKeyboard: true,
};

const INITIAL_CLIPS: ClipboardItem[] = [
  {
    id: 'clip-1',
    text: 'Sounds good — see you at 3:00 PM!',
    pinned: true,
    createdAt: Date.now() - 3600000,
  },
  {
    id: 'clip-2',
    text: 'I just sent over the updated notes for review.',
    pinned: false,
    createdAt: Date.now() - 1800000,
  },
];

const INITIAL_MESSAGES: ChatMessage[] = [
  {
    id: 'msg-1',
    text: 'Hey! Want to grab coffee after the meeting?',
    sender: 'other',
    timestamp: Date.now() - 120000,
  },
];

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export default function App() {
  const [settings, setSettings] = useState<KeyboardSettings>(() => ({
    ...DEFAULT_SETTINGS,
    ...loadJson<Partial<KeyboardSettings>>(STORAGE_KEYS.settings, {}),
  }));
  const [text, setText] = useState<string>(() => {
    try {
      return window.localStorage.getItem(STORAGE_KEYS.text) ?? '';
    } catch {
      return '';
    }
  });
  const [cursor, setCursor] = useState<number>(() => text.length);
  const [selectionEnd, setSelectionEnd] = useState<number>(() => text.length);
  const [mode, setMode] = useState<ComposeMode>('notes');
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('themes');
  const [overlay, setOverlay] = useState<KeyboardOverlay>('none');
  const [shiftState, setShiftState] = useState<ShiftState>(() =>
    DEFAULT_SETTINGS.autoCapitalize ? 'shift' : 'off'
  );
  const [messages, setMessages] = useState<ChatMessage[]>(() =>
    loadJson<ChatMessage[]>(STORAGE_KEYS.messages, INITIAL_MESSAGES)
  );
  const [clipboardItems, setClipboardItems] = useState<ClipboardItem[]>(() =>
    loadJson<ClipboardItem[]>(STORAGE_KEYS.clipboard, INITIAL_CLIPS)
  );
  const [shortcuts, setShortcuts] = useState<TextShortcut[]>(() =>
    loadJson<TextShortcut[]>(STORAGE_KEYS.shortcuts, [
      ...NUER_DEFAULT_SHORTCUTS,
      ...DEFAULT_SHORTCUTS,
    ])
  );
  const [personalWords, setPersonalWords] = useState<string[]>(() =>
    loadJson<string[]>(STORAGE_KEYS.dictionary, [])
  );
  const [recentEmojis, setRecentEmojis] = useState<string[]>(() =>
    loadJson<string[]>(STORAGE_KEYS.recentEmojis, ['😊', '👍', '🎉', '❤️', '🔥', '🙏', '✨', '☕'])
  );

  const [physicalPressedKey, setPhysicalPressedKey] = useState<string | null>(null);
  const [copiedJustNow, setCopiedJustNow] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [wpm, setWpm] = useState(0);
  const [mobilePanelOpen, setMobilePanelOpen] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const lastSpaceTimeRef = useRef<number>(0);
  const toastTimerRef = useRef<number | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const typingTimestampsRef = useRef<number[]>([]);
  const pendingSelectionRef = useRef<number | null>(null);

  const theme = useMemo(() => getThemeById(settings.themeId), [settings.themeId]);

  const speechSupported = useMemo(() => {
    if (typeof window === 'undefined') return false;
    const w = window as unknown as {
      SpeechRecognition?: unknown;
      webkitSpeechRecognition?: unknown;
    };
    return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
  }, []);

  // Sync dark mode class and Android status bar color with selected keyboard theme
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme.isDark);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme.isDark ? '#0F1115' : '#0255CF');
    }
  }, [theme.isDark]);

  // Persist to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
    } catch {
      // ignore quota errors
    }
  }, [settings]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.text, text);
    } catch {
      // ignore
    }
  }, [text]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.messages, JSON.stringify(messages));
    } catch {
      // ignore
    }
  }, [messages]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.clipboard, JSON.stringify(clipboardItems));
    } catch {
      // ignore
    }
  }, [clipboardItems]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.shortcuts, JSON.stringify(shortcuts));
    } catch {
      // ignore
    }
  }, [shortcuts]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.dictionary, JSON.stringify(personalWords));
    } catch {
      // ignore
    }
  }, [personalWords]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.recentEmojis, JSON.stringify(recentEmojis));
    } catch {
      // ignore
    }
  }, [recentEmojis]);

  // Apply queued selection index after React updates textarea value
  useEffect(() => {
    if (pendingSelectionRef.current !== null && textareaRef.current) {
      const pos = Math.max(0, Math.min(text.length, pendingSelectionRef.current));
      textareaRef.current.setSelectionRange(pos, pos);
      pendingSelectionRef.current = null;
    }
  }, [text, cursor]);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2000);
  }, []);

  const recordKeystroke = useCallback(() => {
    const now = Date.now();
    const recent = [...typingTimestampsRef.current.filter((t) => now - t < 15000), now];
    typingTimestampsRef.current = recent;
    if (recent.length >= 4) {
      const spanMin = Math.max((now - recent[0]) / 60000, 0.08);
      setWpm(Math.round((recent.length / 5) / spanMin));
    }
  }, []);

  // Re-evaluate auto-capitalization whenever caret lands at sentence start
  const updateAutoShift = useCallback(
    (nextText: string, nextCursor: number) => {
      if (shiftState === 'caps') return;
      if (!settings.autoCapitalize) {
        setShiftState('off');
        return;
      }
      const { isSentenceStart, currentWord } = getWordContextBeforeCursor(nextText, nextCursor);
      setShiftState(isSentenceStart && currentWord.length === 0 ? 'shift' : 'off');
    },
    [settings.autoCapitalize, shiftState]
  );

  const replaceRange = useCallback(
    (start: number, end: number, insert: string, keepFocus = false) => {
      const nextText = text.slice(0, start) + insert + text.slice(end);
      const nextCursor = start + insert.length;
      pendingSelectionRef.current = nextCursor;
      setText(nextText);
      setCursor(nextCursor);
      setSelectionEnd(nextCursor);
      if (keepFocus) {
        textareaRef.current?.focus({ preventScroll: true });
      }
      return { nextText, nextCursor };
    },
    [text]
  );

  const handleCharInput = useCallback(
    (ch: string) => {
      recordKeystroke();
      const start = Math.min(cursor, selectionEnd);
      const end = Math.max(cursor, selectionEnd);
      const { nextText, nextCursor } = replaceRange(start, end, ch);
      if (shiftState === 'shift') {
        setShiftState('off');
      } else if (settings.autoCapitalize && shiftState !== 'caps' && /[.!?]\s$/.test(nextText.slice(0, nextCursor))) {
        setShiftState('shift');
      }
    },
    [cursor, selectionEnd, replaceRange, shiftState, settings.autoCapitalize, recordKeystroke]
  );

  const handleSpace = useCallback(() => {
    recordKeystroke();
    const start = Math.min(cursor, selectionEnd);
    const end = Math.max(cursor, selectionEnd);
    const now = Date.now();

    // Double-space period
    if (
      settings.doubleSpacePeriod &&
      start === end &&
      now - lastSpaceTimeRef.current < 420 &&
      start >= 2 &&
      text[start - 1] === ' ' &&
      /[a-zA-Z0-9)]/.test(text[start - 2])
    ) {
      const { nextText, nextCursor } = replaceRange(start - 1, end, '. ');
      lastSpaceTimeRef.current = 0;
      updateAutoShift(nextText, nextCursor);
      return;
    }

    lastSpaceTimeRef.current = now;
    const { nextText, nextCursor } = replaceRange(start, end, ' ');
    updateAutoShift(nextText, nextCursor);
  }, [cursor, selectionEnd, settings.doubleSpacePeriod, text, replaceRange, updateAutoShift, recordKeystroke]);

  const handleBackspace = useCallback(
    (wholeWord = false) => {
      const start = Math.min(cursor, selectionEnd);
      const end = Math.max(cursor, selectionEnd);
      if (start !== end) {
        const { nextText, nextCursor } = replaceRange(start, end, '');
        updateAutoShift(nextText, nextCursor);
        return;
      }
      if (start === 0) return;

      if (wholeWord) {
        const before = text.slice(0, start);
        const match = before.match(/(\s+|\S+\s*)$/);
        const deleteStart = match ? start - match[0].length : 0;
        const { nextText, nextCursor } = replaceRange(deleteStart, start, '');
        updateAutoShift(nextText, nextCursor);
        return;
      }

      const { nextText, nextCursor } = replaceRange(start - 1, start, '');
      updateAutoShift(nextText, nextCursor);
    },
    [cursor, selectionEnd, text, replaceRange, updateAutoShift]
  );

  const handleSendMessage = useCallback(() => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setMessages((prev) => [
      ...prev,
      { id: `msg-${Date.now()}`, text: trimmed, sender: 'me', timestamp: Date.now() },
    ]);
    setText('');
    setCursor(0);
    setSelectionEnd(0);
    pendingSelectionRef.current = 0;
    if (settings.autoCapitalize) setShiftState('shift');
  }, [text, settings.autoCapitalize]);

  const handleEnter = useCallback(() => {
    if (mode === 'chat') {
      handleSendMessage();
      return;
    }
    if (mode === 'search') {
      if (text.trim()) {
        showToast(`Ready to search "${text.trim()}"`);
      }
      return;
    }
    const start = Math.min(cursor, selectionEnd);
    const end = Math.max(cursor, selectionEnd);
    const { nextText, nextCursor } = replaceRange(start, end, '\n');
    updateAutoShift(nextText, nextCursor);
  }, [mode, handleSendMessage, text, showToast, cursor, selectionEnd, replaceRange, updateAutoShift]);

  const handleMoveCursor = useCallback(
    (delta: number) => {
      const next = Math.max(0, Math.min(text.length, cursor + delta));
      setCursor(next);
      setSelectionEnd(next);
      pendingSelectionRef.current = next;
      if (textareaRef.current) {
        textareaRef.current.focus({ preventScroll: true });
        textareaRef.current.setSelectionRange(next, next);
      }
    },
    [text.length, cursor]
  );

  const handleSelectPrediction = useCallback(
    (item: PredictionItem) => {
      recordKeystroke();
      const { currentWord, wordStart } = getWordContextBeforeCursor(text, cursor);
      const after = text.slice(cursor);
      const needsTrailingSpace = !after.startsWith(' ') && !/^[.,!?;:]/.test(after);
      const insert = item.insertText + (needsTrailingSpace ? ' ' : '');

      if (currentWord) {
        const { nextText, nextCursor } = replaceRange(wordStart, cursor, insert);
        updateAutoShift(nextText, nextCursor);
      } else {
        const beforeChar = text[cursor - 1];
        const needsLeadingSpace = cursor > 0 && beforeChar !== ' ' && beforeChar !== '\n';
        const { nextText, nextCursor } = replaceRange(
          cursor,
          cursor,
          (needsLeadingSpace ? ' ' : '') + insert
        );
        updateAutoShift(nextText, nextCursor);
      }
    },
    [text, cursor, replaceRange, updateAutoShift, recordKeystroke]
  );

  const handleGlideWord = useCallback(
    (word: string) => {
      recordKeystroke();
      const start = Math.min(cursor, selectionEnd);
      const end = Math.max(cursor, selectionEnd);
      const before = text.slice(0, start);
      const needsLeadingSpace = before.length > 0 && !/[\s(\n"']$/.test(before);
      const insert = (needsLeadingSpace ? ' ' : '') + word;
      const { nextText, nextCursor } = replaceRange(start, end, insert);
      if (shiftState === 'shift') {
        setShiftState('off');
      } else {
        updateAutoShift(nextText, nextCursor);
      }
    },
    [cursor, selectionEnd, text, replaceRange, shiftState, updateAutoShift, recordKeystroke]
  );

  const handleInsertText = useCallback(
    (snippet: string) => {
      const start = Math.min(cursor, selectionEnd);
      const end = Math.max(cursor, selectionEnd);
      const { nextText, nextCursor } = replaceRange(start, end, snippet);
      updateAutoShift(nextText, nextCursor);
    },
    [cursor, selectionEnd, replaceRange, updateAutoShift]
  );

  const handleFormatText = useCallback(
    (transform: (s: string) => string, label: string) => {
      if (!text) {
        showToast('Type some text first');
        return;
      }
      const start = Math.min(cursor, selectionEnd);
      const end = Math.max(cursor, selectionEnd);
      if (start !== end) {
        const transformed = transform(text.slice(start, end));
        replaceRange(start, end, transformed);
        showToast(`Applied ${label}`);
      } else {
        const transformed = transform(text);
        setText(transformed);
        setCursor(transformed.length);
        setSelectionEnd(transformed.length);
        pendingSelectionRef.current = transformed.length;
        showToast(`Applied ${label}`);
      }
    },
    [text, cursor, selectionEnd, replaceRange, showToast]
  );

  const addClip = useCallback((clipText: string) => {
    const clean = clipText.trim();
    if (!clean) return;
    setClipboardItems((prev) => {
      const deduped = prev.filter((c) => c.text !== clean);
      const next: ClipboardItem[] = [
        { id: `clip-${Date.now()}`, text: clean, pinned: false, createdAt: Date.now() },
        ...deduped,
      ];
      const pinned = next.filter((c) => c.pinned);
      const unpinned = next.filter((c) => !c.pinned).slice(0, 18);
      return [...pinned, ...unpinned];
    });
  }, []);

  const handleCopyText = useCallback(async () => {
    if (!text) {
      showToast('Nothing to copy yet');
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Fallback for restricted iframe clipboard permissions
      textareaRef.current?.select();
    }
    addClip(text);
    setCopiedJustNow(true);
    showToast('Copied to clipboard');
    window.setTimeout(() => setCopiedJustNow(false), 1600);
  }, [text, addClip, showToast]);

  const handleToggleVoice = useCallback(() => {
    if (!speechSupported) {
      showToast('Voice typing is not supported in this browser');
      return;
    }
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }
    try {
      const w = window as unknown as {
        SpeechRecognition?: new () => SpeechRecognitionInstance;
        webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
      };
      const Recognition = w.SpeechRecognition || w.webkitSpeechRecognition;
      if (!Recognition) return;
      const rec = new Recognition();
      rec.continuous = true;
      rec.interimResults = false;
      rec.lang = 'en-US';
      rec.onresult = (event) => {
        let finalTranscript = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          if (event.results[i].isFinal) {
            finalTranscript += event.results[i][0].transcript;
          }
        }
        if (finalTranscript.trim()) {
          setText((prev) => {
            const sep = prev.length > 0 && !/\s$/.test(prev) ? ' ' : '';
            const next = prev + sep + finalTranscript.trim();
            setCursor(next.length);
            setSelectionEnd(next.length);
            pendingSelectionRef.current = next.length;
            return next;
          });
        }
      };
      rec.onerror = () => {
        setIsListening(false);
        showToast('Microphone access denied or unavailable');
      };
      rec.onend = () => {
        setIsListening(false);
      };
      recognitionRef.current = rec;
      rec.start();
      setIsListening(true);
    } catch {
      setIsListening(false);
      showToast('Could not start voice typing');
    }
  }, [speechSupported, isListening, showToast]);

  // Mirror physical hardware key presses onto virtual Gboard
  useEffect(() => {
    if (!settings.syncPhysicalKeyboard) return;
    let clearTimer: number | null = null;
    const onKeyDown = (e: KeyboardEvent) => {
      const key =
        e.key === ' '
          ? 'SPACE'
          : e.key === 'Backspace'
            ? 'BACKSPACE'
            : e.key.length === 1
              ? e.key
              : null;
      if (key) {
        setPhysicalPressedKey(key);
        if (clearTimer !== null) window.clearTimeout(clearTimer);
        clearTimer = window.setTimeout(() => setPhysicalPressedKey(null), 140);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      if (clearTimer !== null) window.clearTimeout(clearTimer);
    };
  }, [settings.syncPhysicalKeyboard]);

  const predictions = useMemo(
    () => getPredictions(text, cursor, shortcuts, personalWords, settings.layoutId),
    [text, cursor, shortcuts, personalWords, settings.layoutId]
  );

  const handleOpenSidebarTab = useCallback((tab: SidebarTab) => {
    setSidebarTab(tab);
    if (window.innerWidth < 1024) {
      setMobilePanelOpen(true);
    }
  }, []);

  const handleCycleLayout = useCallback(() => {
    const ids = Object.keys(LETTER_LAYOUTS) as LayoutId[];
    const idx = ids.indexOf(settings.layoutId);
    const nextId = ids[(idx + 1) % ids.length];
    setSettings((s) => ({ ...s, layoutId: nextId }));
    showToast(`Layout: ${LETTER_LAYOUTS[nextId].label}`);
  }, [settings.layoutId, showToast]);

  const updateSettings = useCallback((patch: Partial<KeyboardSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const sidebarElement = (onClose?: () => void) => (
    <StudioSidebar
      activeTab={sidebarTab}
      settings={settings}
      clipboardItems={clipboardItems}
      shortcuts={shortcuts}
      personalWords={personalWords}
      onTabChange={setSidebarTab}
      onUpdateSettings={updateSettings}
      onInsertText={(snippet) => {
        handleInsertText(snippet);
        showToast('Inserted snippet');
        if (onClose) onClose();
      }}
      onAddClip={(clip) => {
        addClip(clip);
        showToast('Snippet added');
      }}
      onTogglePinClip={(id) =>
        setClipboardItems((prev) =>
          prev
            .map((c) => (c.id === id ? { ...c, pinned: !c.pinned } : c))
            .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.createdAt - a.createdAt)
        )
      }
      onDeleteClip={(id) =>
        setClipboardItems((prev) => prev.filter((c) => c.id !== id))
      }
      onAddShortcut={(shortcut, phrase) => {
        setShortcuts((prev) => [
          { id: `sc-${Date.now()}`, shortcut, phrase },
          ...prev.filter((s) => s.shortcut.toLowerCase() !== shortcut.toLowerCase()),
        ]);
        showToast(`Added shortcut "${shortcut}"`);
      }}
      onDeleteShortcut={(id) =>
        setShortcuts((prev) => prev.filter((s) => s.id !== id))
      }
      onAddPersonalWord={(word) => {
        setPersonalWords((prev) => (prev.includes(word) ? prev : [word, ...prev]));
        showToast(`Saved "${word}"`);
      }}
      onDeletePersonalWord={(word) =>
        setPersonalWords((prev) => prev.filter((w) => w !== word))
      }
      onResetDefaults={() => {
        setSettings(DEFAULT_SETTINGS);
        showToast('Preferences reset');
      }}
      onClose={onClose}
    />
  );

  return (
    <div className="fixed inset-0 flex h-dvh flex-col overflow-hidden overscroll-none bg-[#F5F7FA] text-slate-900 transition-colors duration-200 dark:bg-[#0F1115] dark:text-slate-100">
      {/* Fixed Compact Top Bar */}
      <header className="shrink-0 border-b border-slate-200/80 bg-[#F5F7FA]/95 pt-[env(safe-area-inset-top)] backdrop-blur-md dark:border-slate-800/80 dark:bg-[#0F1115]/95">
        <div className="mx-auto flex h-12 max-w-7xl items-center justify-between gap-3 px-3 sm:h-14 sm:gap-6 sm:px-6 lg:px-8">
          {/* Zone 1: Single text element wordmark */}
          <span className="font-display whitespace-nowrap shrink-0 text-lg font-bold tracking-tight text-slate-900 sm:text-xl dark:text-slate-100">
            Gboard
          </span>

          {/* Zone 2: Clean single-line navigation links (desktop) */}
          <nav className="hidden items-center gap-6 text-sm font-medium text-slate-600 lg:flex dark:text-slate-400">
            {(
              [
                { id: 'themes', label: 'Themes' },
                { id: 'clipboard', label: 'Clipboard' },
                { id: 'shortcuts', label: 'Shortcuts' },
                { id: 'settings', label: 'Settings' },
              ] as { id: SidebarTab; label: string }[]
            ).map((nav) => {
              const active = sidebarTab === nav.id;
              return (
                <button
                  key={nav.id}
                  type="button"
                  onClick={() => handleOpenSidebarTab(nav.id)}
                  className={`whitespace-nowrap shrink-0 py-1 transition-colors hover:text-slate-900 dark:hover:text-slate-100 ${
                    active
                      ? 'text-slate-900 underline decoration-2 underline-offset-8 dark:text-slate-100'
                      : ''
                  }`}
                >
                  {nav.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Mobile panel toggle + Install + Copy */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setMobilePanelOpen(true)}
              aria-label="Open themes, clipboard, shortcuts, and settings"
              className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl border border-slate-300/90 bg-white px-2.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 active:scale-[0.98] lg:hidden dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Customize</span>
            </button>
            <PWAInstallButton />
            <button
              type="button"
              onClick={handleCopyText}
              className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl px-3 text-xs font-semibold transition-transform active:scale-[0.98] sm:h-9 sm:px-4"
              style={{
                backgroundColor: theme.accentBg,
                color: theme.accentText,
              }}
            >
              {copiedJustNow ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedJustNow ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Fixed-Viewport Workspace (Zero outer page scroll) */}
      <main className="mx-auto flex min-h-0 w-full max-w-7xl flex-1 overflow-hidden px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:px-6 sm:py-4 lg:px-8">
        <div className="grid h-full min-h-0 w-full grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-6">
          {/* Primary Compose (fills top) + Pinned Keyboard (anchored bottom) */}
          <section className="flex h-full min-h-0 flex-col lg:col-span-7 xl:col-span-8">
            <div
              className={`flex h-full min-h-0 flex-col gap-2 transition-all duration-200 sm:gap-3 ${
                settings.phonePreview
                  ? 'mx-auto w-full max-w-[420px] rounded-[2rem] border border-slate-300/80 bg-white p-2.5 shadow-lg dark:border-slate-700 dark:bg-slate-950'
                  : 'w-full'
              }`}
            >
              <ComposeArea
                mode={mode}
                text={text}
                cursor={cursor}
                messages={messages}
                theme={theme}
                wpm={wpm}
                phonePreview={settings.phonePreview}
                textareaRef={textareaRef}
                onModeChange={(m) => {
                  setMode(m);
                  if (m !== 'notes' && overlay === 'format') setOverlay('none');
                }}
                onTextChange={(val, sel) => {
                  setText(val);
                  setCursor(sel);
                  setSelectionEnd(sel);
                  recordKeystroke();
                }}
                onSelectionChange={(start, end) => {
                  setCursor(start);
                  setSelectionEnd(end);
                }}
                onSendMessage={handleSendMessage}
                onCopyText={handleCopyText}
                onSaveClip={() => {
                  if (!text.trim()) return;
                  addClip(text);
                  showToast('Saved to clipboard');
                }}
                onClearText={() => {
                  setText('');
                  setCursor(0);
                  setSelectionEnd(0);
                  pendingSelectionRef.current = 0;
                  if (settings.autoCapitalize) setShiftState('shift');
                }}
                onClearMessages={() => {
                  setMessages([]);
                  showToast('Conversation cleared');
                }}
                onTogglePhonePreview={() =>
                  updateSettings({ phonePreview: !settings.phonePreview })
                }
              />

              <div className="shrink-0">
                <KeyboardView
                  theme={theme}
                  settings={settings}
                  predictions={predictions}
                  clipboardItems={clipboardItems}
                  recentEmojis={recentEmojis}
                  personalWords={personalWords}
                  shiftState={shiftState}
                  physicalPressedKey={physicalPressedKey}
                  enterLabel={mode === 'chat' ? 'send' : mode === 'search' ? 'search' : 'return'}
                  overlay={overlay}
                  isListening={isListening}
                  speechSupported={speechSupported}
                  onOverlayChange={setOverlay}
                  onShiftChange={setShiftState}
                  onCharInput={handleCharInput}
                  onSpace={handleSpace}
                  onBackspace={handleBackspace}
                  onEnter={handleEnter}
                  onMoveCursor={handleMoveCursor}
                  onSelectPrediction={handleSelectPrediction}
                  onGlideWord={handleGlideWord}
                  onInsertText={handleInsertText}
                  onFormatText={handleFormatText}
                  onToggleVoice={handleToggleVoice}
                  onEmojiUsed={(em) =>
                    setRecentEmojis((prev) => [em, ...prev.filter((x) => x !== em)].slice(0, 32))
                  }
                  onOpenSidebarTab={handleOpenSidebarTab}
                  onUpdateSettings={updateSettings}
                  onCycleLayout={handleCycleLayout}
                />
              </div>
            </div>
          </section>

          {/* Desktop Contextual Rail (fixed height, scrolls internally only) */}
          <aside className="hidden h-full min-h-0 overflow-hidden lg:col-span-5 lg:block xl:col-span-4">
            {sidebarElement()}
          </aside>
        </div>
      </main>

      {/* Mobile Instant Overlay Drawer (zero page scroll) */}
      {mobilePanelOpen && (
        <div
          className="fixed inset-0 z-40 flex flex-col justify-end bg-black/45 p-2 pt-12 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-[2px] lg:hidden"
          onClick={() => setMobilePanelOpen(false)}
        >
          <div
            className="animate-sheet-up flex h-full max-h-[82dvh] w-full flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {sidebarElement(() => setMobilePanelOpen(false))}
          </div>
        </div>
      )}

      {/* Offline Status Banner */}
      <OfflineIndicator />

      {/* Transient Feedback Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-full bg-slate-900 px-4 py-2 text-xs font-medium text-white shadow-lg dark:bg-slate-100 dark:text-slate-900"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
