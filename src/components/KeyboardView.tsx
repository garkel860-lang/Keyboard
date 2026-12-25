import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  CornerDownLeft,
  Delete,
  Globe,
  LayoutGrid,
  Maximize2,
  Mic,
  MicOff,
  Palette,
  Pin,
  Search,
  Settings,
  Smile,
  Smartphone,
  Sparkles,
  Type,
  X,
} from 'lucide-react';
import {
  ClipboardItem,
  KeyboardLayer,
  KeyboardOverlay,
  KeyboardSettings,
  KeyboardTheme,
  KeyRect,
  Point,
  ShiftState,
} from '../types/keyboard';
import {
  EMOJI_CATEGORIES,
  LETTER_LAYOUTS,
  LONG_PRESS_MAP,
  NUER_KEY_HINTS,
  NUER_LONG_PRESS_MAP,
  NUMBER_ROW,
  SYMBOL_ROWS_1,
  SYMBOL_ROWS_2,
} from '../data/layouts';
import { PredictionItem, TEXT_FORMATTERS } from '../utils/predict';
import { matchGlideWords } from '../utils/glide';
import { playKeySound, triggerHaptic } from '../utils/sound';

interface KeyboardViewProps {
  theme: KeyboardTheme;
  settings: KeyboardSettings;
  predictions: PredictionItem[];
  clipboardItems: ClipboardItem[];
  recentEmojis: string[];
  personalWords: string[];
  shiftState: ShiftState;
  physicalPressedKey: string | null;
  enterLabel: 'return' | 'send' | 'search';
  overlay: KeyboardOverlay;
  isListening: boolean;
  speechSupported: boolean;
  onOverlayChange: (overlay: KeyboardOverlay) => void;
  onShiftChange: (next: ShiftState) => void;
  onCharInput: (ch: string) => void;
  onSpace: () => void;
  onBackspace: (wholeWord?: boolean) => void;
  onEnter: () => void;
  onMoveCursor: (delta: number) => void;
  onSelectPrediction: (item: PredictionItem) => void;
  onGlideWord: (word: string) => void;
  onInsertText: (text: string) => void;
  onFormatText: (transform: (s: string) => string, label: string) => void;
  onToggleVoice: () => void;
  onEmojiUsed: (emoji: string) => void;
  onOpenSidebarTab: (tab: 'themes' | 'clipboard' | 'shortcuts' | 'settings') => void;
  onUpdateSettings: (patch: Partial<KeyboardSettings>) => void;
  onCycleLayout: () => void;
}

const HEIGHT_CLASSES: Record<KeyboardSettings['height'], string> = {
  short: 'h-[40px]',
  normal: 'h-[46px]',
  tall: 'h-[52px]',
  extra: 'h-[58px]',
};

interface ActiveAccentMenu {
  baseKey: string;
  options: string[];
  selectedIdx: number;
  rect: { left: number; top: number; width: number };
}

export const KeyboardView: React.FC<KeyboardViewProps> = ({
  theme,
  settings,
  predictions,
  clipboardItems,
  recentEmojis,
  personalWords,
  shiftState,
  physicalPressedKey,
  enterLabel,
  overlay,
  isListening,
  speechSupported,
  onOverlayChange,
  onShiftChange,
  onCharInput,
  onSpace,
  onBackspace,
  onEnter,
  onMoveCursor,
  onSelectPrediction,
  onGlideWord,
  onInsertText,
  onFormatText,
  onToggleVoice,
  onEmojiUsed,
  onOpenSidebarTab,
  onUpdateSettings,
  onCycleLayout,
}) => {
  const [layer, setLayer] = useState<KeyboardLayer>('letters');
  const [showToolsRow, setShowToolsRow] = useState(false);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [popupKey, setPopupKey] = useState<{ label: string; left: number; top: number; width: number } | null>(null);
  const [accentMenu, setAccentMenu] = useState<ActiveAccentMenu | null>(null);
  const [emojiCategory, setEmojiCategory] = useState<string>('smileys');
  const [emojiSearch, setEmojiSearch] = useState('');
  const [glidePoints, setGlidePoints] = useState<Point[]>([]);
  const [glideFade, setGlideFade] = useState(false);
  const [glidePreview, setGlidePreview] = useState<string | null>(null);
  const [isScrubbingSpace, setIsScrubbingSpace] = useState(false);
  const [isSwipingBackspace, setIsSwipingBackspace] = useState(false);

  const gridRef = useRef<HTMLDivElement | null>(null);
  const keyButtonRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const longPressTimerRef = useRef<number | null>(null);
  const backspaceRepeatRef = useRef<number | null>(null);
  const backspaceInitialRef = useRef<number | null>(null);
  const lastShiftTapRef = useRef<number>(0);

  // Pointer gesture refs
  const pointerDownKeyRef = useRef<string | null>(null);
  const pointerStartRef = useRef<Point | null>(null);
  const isGlidingRef = useRef<boolean>(false);
  const glidePointsRef = useRef<Point[]>([]);
  const longPressTriggeredRef = useRef<boolean>(false);
  const keyRectsRef = useRef<KeyRect[]>([]);
  const spaceScrubAccumRef = useRef<number>(0);
  const spaceLastXRef = useRef<number>(0);
  const spaceScrubMovedRef = useRef<boolean>(false);
  const bsStartXRef = useRef<number>(0);
  const bsSwipedRef = useRef<boolean>(false);
  const fadeTimerRef = useRef<number | null>(null);

  const sound = useCallback(
    (kind: 'key' | 'space' | 'delete' | 'enter' | 'modifier' = 'key') => {
      if (settings.soundEnabled) playKeySound(kind);
      if (settings.hapticsEnabled) triggerHaptic(kind === 'delete' ? 6 : 8);
    },
    [settings.soundEnabled, settings.hapticsEnabled]
  );

  const clearTimers = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    if (backspaceInitialRef.current !== null) {
      window.clearTimeout(backspaceInitialRef.current);
      backspaceInitialRef.current = null;
    }
    if (backspaceRepeatRef.current !== null) {
      window.clearInterval(backspaceRepeatRef.current);
      backspaceRepeatRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      clearTimers();
      if (fadeTimerRef.current !== null) window.clearTimeout(fadeTimerRef.current);
    };
  }, []);

  const measureKeyRects = useCallback(() => {
    const grid = gridRef.current;
    if (!grid) return [];
    const gridRect = grid.getBoundingClientRect();
    const rects: KeyRect[] = [];
    keyButtonRefs.current.forEach((btn, key) => {
      if (!btn || !btn.isConnected) return;
      const r = btn.getBoundingClientRect();
      const x = r.left - gridRect.left;
      const y = r.top - gridRect.top;
      rects.push({
        key,
        x,
        y,
        w: r.width,
        h: r.height,
        cx: x + r.width / 2,
        cy: y + r.height / 2,
      });
    });
    keyRectsRef.current = rects;
    return rects;
  }, []);

  const showKeyPopup = useCallback(
    (key: string, displayLabel: string) => {
      if (!settings.showPopupPreview) return;
      const grid = gridRef.current;
      const btn = keyButtonRefs.current.get(key);
      if (!grid || !btn) return;
      const gr = grid.getBoundingClientRect();
      const br = btn.getBoundingClientRect();
      setPopupKey({
        label: displayLabel,
        left: br.left - gr.left + br.width / 2,
        top: br.top - gr.top,
        width: Math.max(br.width + 10, 44),
      });
    },
    [settings.showPopupPreview]
  );

  const isNuer = settings.layoutId === 'nuer';
  const activeLongPressMap = isNuer ? NUER_LONG_PRESS_MAP : LONG_PRESS_MAP;

  const isLetterKey = (key: string) => /^[\p{L}\p{M}]+$/u.test(key);

  const applyCasing = useCallback(
    (str: string) => {
      if (layer !== 'letters') return str;
      if (shiftState === 'off') return str.toLowerCase();
      if (shiftState === 'caps') return str.toUpperCase();
      // Single shift: capitalize first grapheme/code point (e.g. ny -> Ny, ŋ -> Ŋ, ɛ̱̈ -> Ɛ̱̈)
      const firstMatch = str.match(/^(\p{L}\p{M}*)/u);
      if (!firstMatch) return str.toUpperCase();
      return firstMatch[1].toUpperCase() + str.slice(firstMatch[1].length);
    },
    [layer, shiftState]
  );

  const displayChar = useCallback(
    (ch: string) => {
      if (layer === 'letters' && isLetterKey(ch)) {
        return shiftState === 'off' ? ch.toLowerCase() : ch.toUpperCase();
      }
      return ch;
    },
    [layer, shiftState]
  );

  const openAccentMenu = useCallback(
    (key: string) => {
      const options = activeLongPressMap[key.toLowerCase()];
      if (!options || options.length === 0) return false;
      const grid = gridRef.current;
      const btn = keyButtonRefs.current.get(key);
      if (!grid || !btn) return false;
      const gr = grid.getBoundingClientRect();
      const br = btn.getBoundingClientRect();
      const formattedOptions = options.map((opt) =>
        layer === 'letters' && isLetterKey(opt) ? applyCasing(opt) : opt
      );
      setPopupKey(null);
      setAccentMenu({
        baseKey: key,
        options: formattedOptions,
        selectedIdx: 0,
        rect: {
          left: br.left - gr.left + br.width / 2,
          top: br.top - gr.top,
          width: gr.width,
        },
      });
      if (settings.hapticsEnabled) triggerHaptic(14);
      return true;
    },
    [activeLongPressMap, applyCasing, layer, settings.hapticsEnabled]
  );

  // Pointer handlers for key grid (supports tap, popup preview, long-press accents, and glide typing)
  const handleGridPointerDown = (key: string, e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();
    const grid = gridRef.current;
    if (!grid) return;

    if (fadeTimerRef.current !== null) {
      window.clearTimeout(fadeTimerRef.current);
      fadeTimerRef.current = null;
    }

    const gr = grid.getBoundingClientRect();
    const pt = { x: e.clientX - gr.left, y: e.clientY - gr.top };

    pointerDownKeyRef.current = key;
    pointerStartRef.current = pt;
    isGlidingRef.current = false;
    longPressTriggeredRef.current = false;
    glidePointsRef.current = [pt];
    setGlideFade(false);
    setGlidePreview(null);
    setActiveKey(key);
    showKeyPopup(key, displayChar(key));
    sound('key');

    // Measure rects once on pointer down for glide matching
    if (layer === 'letters' && settings.glideTyping && isLetterKey(key)) {
      measureKeyRects();
    }

    // Start long-press timer for accent popup
    if (activeLongPressMap[key.toLowerCase()]) {
      longPressTimerRef.current = window.setTimeout(() => {
        if (!isGlidingRef.current && pointerDownKeyRef.current === key) {
          longPressTriggeredRef.current = true;
          openAccentMenu(key);
        }
      }, 360);
    }

    grid.setPointerCapture?.(e.pointerId);
  };

  const handleGridPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = pointerStartRef.current;
    const downKey = pointerDownKeyRef.current;
    if (!start || !downKey) return;

    const grid = gridRef.current;
    if (!grid) return;
    const gr = grid.getBoundingClientRect();
    const pt = { x: e.clientX - gr.left, y: e.clientY - gr.top };

    // If long-press accent menu is open, scrub selection horizontally
    if (longPressTriggeredRef.current && accentMenu) {
      const dx = pt.x - start.x;
      const idxOffset = Math.round(dx / 38);
      const clamped = Math.max(0, Math.min(accentMenu.options.length - 1, idxOffset));
      if (clamped !== accentMenu.selectedIdx) {
        setAccentMenu((prev) => (prev ? { ...prev, selectedIdx: clamped } : null));
      }
      return;
    }

    const moveDist = Math.hypot(pt.x - start.x, pt.y - start.y);

    // Cancel long-press if user starts moving
    if (moveDist > 12 && longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }

    // Trigger glide typing on letter layer
    if (layer === 'letters' && settings.glideTyping && isLetterKey(downKey) && moveDist > 18) {
      isGlidingRef.current = true;
      setPopupKey(null);
      setActiveKey(null);

      const prevPts = glidePointsRef.current;
      const lastPt = prevPts[prevPts.length - 1];
      if (!lastPt || Math.hypot(pt.x - lastPt.x, pt.y - lastPt.y) > 4) {
        const nextPts = [...prevPts.slice(-140), pt];
        glidePointsRef.current = nextPts;
        setGlidePoints(nextPts);

        // Throttle preview computation lightly
        if (nextPts.length % 3 === 0 || nextPts.length < 10) {
          const candidates = matchGlideWords(nextPts, keyRectsRef.current, personalWords, 1, settings.layoutId);
          if (candidates[0]) {
            const word = applyCasing(candidates[0]);
            setGlidePreview(word);
          }
        }
      }
    }
  };

  const handleGridPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const downKey = pointerDownKeyRef.current;
    if (!downKey) return;

    const grid = gridRef.current;
    grid?.releasePointerCapture?.(e.pointerId);

    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }

    // Accent menu selection
    if (longPressTriggeredRef.current && accentMenu) {
      const chosen = accentMenu.options[accentMenu.selectedIdx] ?? accentMenu.options[0];
      if (chosen) {
        onCharInput(chosen);
      }
      setAccentMenu(null);
      longPressTriggeredRef.current = false;
      pointerDownKeyRef.current = null;
      pointerStartRef.current = null;
      setActiveKey(null);
      setPopupKey(null);
      return;
    }

    // Glide completion
    if (isGlidingRef.current) {
      const pts = glidePointsRef.current;
      const matches = matchGlideWords(pts, keyRectsRef.current, personalWords, 3, settings.layoutId);
      if (matches[0]) {
        const chosen = applyCasing(matches[0]);
        onGlideWord(chosen);
      } else {
        onCharInput(displayChar(downKey));
      }
      setGlideFade(true);
      setGlidePreview(null);
      fadeTimerRef.current = window.setTimeout(() => {
        setGlidePoints([]);
        setGlideFade(false);
      }, 190);
      isGlidingRef.current = false;
      glidePointsRef.current = [];
      pointerDownKeyRef.current = null;
      pointerStartRef.current = null;
      setActiveKey(null);
      setPopupKey(null);
      return;
    }

    // Normal single tap
    onCharInput(displayChar(downKey));
    if (showToolsRow) setShowToolsRow(false);

    pointerDownKeyRef.current = null;
    pointerStartRef.current = null;
    setActiveKey(null);
    window.setTimeout(() => setPopupKey(null), 70);
  };

  const handleGridPointerCancel = () => {
    clearTimers();
    isGlidingRef.current = false;
    glidePointsRef.current = [];
    longPressTriggeredRef.current = false;
    pointerDownKeyRef.current = null;
    pointerStartRef.current = null;
    setActiveKey(null);
    setPopupKey(null);
    setAccentMenu(null);
    setGlidePoints([]);
    setGlidePreview(null);
  };

  // Shift key handler (single tap toggles shift, double tap locks caps)
  const handleShiftPress = () => {
    sound('modifier');
    if (layer === 'symbols1') {
      setLayer('symbols2');
      return;
    }
    if (layer === 'symbols2') {
      setLayer('symbols1');
      return;
    }
    const now = Date.now();
    if (now - lastShiftTapRef.current < 320) {
      onShiftChange(shiftState === 'caps' ? 'off' : 'caps');
      lastShiftTapRef.current = 0;
    } else {
      onShiftChange(shiftState === 'off' ? 'shift' : 'off');
      lastShiftTapRef.current = now;
    }
  };

  // Backspace: tap, hold-repeat, swipe-left word delete
  const handleBackspaceDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    bsStartXRef.current = e.clientX;
    bsSwipedRef.current = false;
    setActiveKey('BACKSPACE');
    sound('delete');
    onBackspace(false);

    backspaceInitialRef.current = window.setTimeout(() => {
      backspaceRepeatRef.current = window.setInterval(() => {
        if (!bsSwipedRef.current) {
          onBackspace(false);
          if (settings.soundEnabled) playKeySound('delete');
        }
      }, 65);
    }, 380);
  };

  const handleBackspaceMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (activeKey !== 'BACKSPACE') return;
    if (bsStartXRef.current - e.clientX > 28 && !bsSwipedRef.current) {
      bsSwipedRef.current = true;
      setIsSwipingBackspace(true);
      clearTimers();
    }
  };

  const handleBackspaceUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    clearTimers();
    if (bsSwipedRef.current) {
      onBackspace(true);
      if (settings.hapticsEnabled) triggerHaptic(14);
    }
    bsSwipedRef.current = false;
    setIsSwipingBackspace(false);
    setActiveKey(null);
  };

  // Spacebar: tap for space + horizontal drag to scrub cursor
  const handleSpaceDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    spaceLastXRef.current = e.clientX;
    spaceScrubAccumRef.current = 0;
    spaceScrubMovedRef.current = false;
    setActiveKey('SPACE');
    sound('space');
  };

  const handleSpaceMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (activeKey !== 'SPACE') return;
    const dx = e.clientX - spaceLastXRef.current;
    spaceLastXRef.current = e.clientX;
    spaceScrubAccumRef.current += dx;

    const threshold = 11;
    if (Math.abs(spaceScrubAccumRef.current) >= threshold) {
      spaceScrubMovedRef.current = true;
      setIsScrubbingSpace(true);
      const steps = Math.trunc(spaceScrubAccumRef.current / threshold);
      spaceScrubAccumRef.current -= steps * threshold;
      onMoveCursor(steps);
      if (settings.hapticsEnabled) triggerHaptic(4);
    }
  };

  const handleSpaceUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    if (!spaceScrubMovedRef.current) {
      onSpace();
    }
    spaceScrubMovedRef.current = false;
    spaceScrubAccumRef.current = 0;
    setIsScrubbingSpace(false);
    setActiveKey(null);
  };

  // Glide trail SVG polyline path
  const glideSvgPath = useMemo(() => {
    if (glidePoints.length < 2) return '';
    return glidePoints
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ');
  }, [glidePoints]);

  // Filtered emoji items
  const displayedEmojis = useMemo(() => {
    const q = emojiSearch.trim().toLowerCase();
    if (q) {
      const catMatches = EMOJI_CATEGORIES.filter((c) => c.label.toLowerCase().includes(q));
      if (catMatches.length > 0) return catMatches.flatMap((c) => c.items);
      return EMOJI_CATEGORIES.flatMap((c) => c.items).slice(0, 64);
    }
    if (emojiCategory === 'recent') {
      return recentEmojis.length > 0 ? recentEmojis : EMOJI_CATEGORIES[0].items.slice(0, 32);
    }
    return EMOJI_CATEGORIES.find((c) => c.id === emojiCategory)?.items ?? EMOJI_CATEGORIES[0].items;
  }, [emojiCategory, emojiSearch, recentEmojis]);

  const rows = useMemo(() => {
    if (layer === 'symbols1') return SYMBOL_ROWS_1;
    if (layer === 'symbols2') return SYMBOL_ROWS_2;
    return LETTER_LAYOUTS[settings.layoutId].rows;
  }, [layer, settings.layoutId]);

  const keyHeightClass = HEIGHT_CLASSES[settings.height];
  const isPressed = (key: string) =>
    activeKey === key || (physicalPressedKey !== null && physicalPressedKey.toLowerCase() === key.toLowerCase());

  const getKeyStyle = (key: string, isFn = false): React.CSSProperties => {
    const pressed = isPressed(key);
    return {
      backgroundColor: pressed ? theme.keyBgActive : isFn ? theme.fnKeyBg : theme.keyBg,
      color: isFn ? theme.fnKeyText : theme.keyText,
      border: settings.showKeyBorders ? `1px solid ${theme.keyBorder}` : '1px solid transparent',
      boxShadow:
        !settings.showKeyBorders && !isFn
          ? theme.isDark
            ? '0 1px 0 rgba(0,0,0,0.45)'
            : '0 1px 0 rgba(15,23,42,0.12)'
          : 'none',
    };
  };

  const renderAccentPopover = () => {
    if (!accentMenu) return null;
    const widthEstimate = accentMenu.options.length * 40 + 12;
    const clampedLeft = Math.max(
      widthEstimate / 2 + 4,
      Math.min(accentMenu.rect.width - widthEstimate / 2 - 4, accentMenu.rect.left)
    );
    return (
      <div
        className="absolute z-40 flex items-center gap-1 rounded-xl p-1.5 shadow-xl pointer-events-auto animate-key-pop"
        style={{
          left: clampedLeft,
          top: Math.max(0, accentMenu.rect.top - 52),
          transform: 'translate(-50%, 0)',
          backgroundColor: theme.popupBg,
          border: `1px solid ${theme.keyBorder}`,
        }}
      >
        {accentMenu.options.map((opt, idx) => {
          const selected = idx === accentMenu.selectedIdx;
          return (
            <button
              key={`${opt}-${idx}`}
              type="button"
              onClick={() => {
                onCharInput(opt);
                setAccentMenu(null);
                longPressTriggeredRef.current = false;
              }}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-base font-medium transition-colors"
              style={{
                backgroundColor: selected ? theme.accentBg : 'transparent',
                color: selected ? theme.accentText : theme.popupText,
              }}
            >
              {opt}
            </button>
          );
        })}
      </div>
    );
  };

  const renderOneHandedRail = () => {
    if (settings.oneHandedMode === 'off') return null;
    const isLeft = settings.oneHandedMode === 'left';
    return (
      <div
        className="flex w-[15%] min-w-[46px] flex-col items-center justify-center gap-3 py-3"
        style={{ color: theme.fnKeyText }}
      >
        <button
          type="button"
          onClick={() => onUpdateSettings({ oneHandedMode: 'off' })}
          title="Expand to full width"
          aria-label="Expand keyboard to full width"
          className="flex h-11 w-11 items-center justify-center rounded-full transition-opacity hover:opacity-80"
          style={{ backgroundColor: theme.fnKeyBg }}
        >
          <Maximize2 className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => onUpdateSettings({ oneHandedMode: isLeft ? 'right' : 'left' })}
          title={isLeft ? 'Move to right hand' : 'Move to left hand'}
          aria-label={isLeft ? 'Move keyboard to right hand' : 'Move keyboard to left hand'}
          className="flex h-11 w-11 items-center justify-center rounded-full transition-opacity hover:opacity-80"
          style={{ backgroundColor: theme.fnKeyBg }}
        >
          {isLeft ? <ArrowRight className="h-4 w-4" /> : <ArrowLeft className="h-4 w-4" />}
        </button>
      </div>
    );
  };

  const enterIcon =
    enterLabel === 'search' ? (
      <Search className="h-5 w-5" />
    ) : (
      <CornerDownLeft className="h-5 w-5" />
    );

  return (
    <div
      className="relative w-full overflow-hidden rounded-2xl transition-colors duration-200 select-none"
      style={{
        backgroundColor: theme.boardBg,
        border: `1px solid ${theme.divider}`,
      }}
    >
      {/* Top Toolbar / Suggestion Strip */}
      <div
        className="flex h-12 items-center justify-between gap-1 px-2"
        style={{
          backgroundColor: theme.toolbarBg,
          borderBottom: `1px solid ${theme.divider}`,
        }}
      >
        {/* Left: toggle between tools & suggestions */}
        <button
          type="button"
          onClick={() => {
            if (overlay !== 'none') {
              onOverlayChange('none');
            } else {
              setShowToolsRow((v) => !v);
            }
          }}
          title={showToolsRow ? 'Show word suggestions' : 'Show quick tools'}
          aria-label={showToolsRow ? 'Show word suggestions' : 'Show quick tools'}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors"
          style={{
            backgroundColor: showToolsRow || overlay !== 'none' ? theme.accentSoftBg : 'transparent',
            color: showToolsRow || overlay !== 'none' ? theme.accentSoftText : theme.fnKeyText,
          }}
        >
          {overlay !== 'none' ? <ChevronDown className="h-5 w-5" /> : <LayoutGrid className="h-4 w-4" />}
        </button>

        {/* Center content: Tools strip, Glide live word, or 3 Prediction slots */}
        <div className="flex min-w-0 flex-1 items-center justify-around gap-1 px-1">
          {showToolsRow ? (
            <>
              <button
                type="button"
                onClick={() => {
                  onOpenSidebarTab('themes');
                  setShowToolsRow(false);
                }}
                className="flex h-9 w-9 items-center justify-center rounded-full transition-opacity hover:opacity-80"
                style={{ color: theme.fnKeyText }}
                title="Themes"
                aria-label="Themes"
              >
                <Palette className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  onOverlayChange(overlay === 'clipboard' ? 'none' : 'clipboard');
                  setShowToolsRow(false);
                }}
                className="flex h-9 w-9 items-center justify-center rounded-full transition-opacity hover:opacity-80"
                style={{
                  color: overlay === 'clipboard' ? theme.accentSoftText : theme.fnKeyText,
                  backgroundColor: overlay === 'clipboard' ? theme.accentSoftBg : 'transparent',
                }}
                title="Clipboard"
                aria-label="Clipboard"
              >
                <ClipboardList className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  onOverlayChange(overlay === 'format' ? 'none' : 'format');
                  setShowToolsRow(false);
                }}
                className="flex h-9 w-9 items-center justify-center rounded-full transition-opacity hover:opacity-80"
                style={{
                  color: overlay === 'format' ? theme.accentSoftText : theme.fnKeyText,
                  backgroundColor: overlay === 'format' ? theme.accentSoftBg : 'transparent',
                }}
                title="Text Formatting"
                aria-label="Text Formatting"
              >
                <Type className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  onUpdateSettings({
                    oneHandedMode: settings.oneHandedMode === 'off' ? 'right' : 'off',
                  });
                  setShowToolsRow(false);
                }}
                className="flex h-9 w-9 items-center justify-center rounded-full transition-opacity hover:opacity-80"
                style={{
                  color: settings.oneHandedMode !== 'off' ? theme.accentSoftText : theme.fnKeyText,
                  backgroundColor: settings.oneHandedMode !== 'off' ? theme.accentSoftBg : 'transparent',
                }}
                title="One-handed mode"
                aria-label="One-handed mode"
              >
                <Smartphone className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenSidebarTab('shortcuts');
                  setShowToolsRow(false);
                }}
                className="flex h-9 w-9 items-center justify-center rounded-full transition-opacity hover:opacity-80"
                style={{ color: theme.fnKeyText }}
                title="Shortcuts & Dictionary"
                aria-label="Shortcuts and Dictionary"
              >
                <Sparkles className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenSidebarTab('settings');
                  setShowToolsRow(false);
                }}
                className="flex h-9 w-9 items-center justify-center rounded-full transition-opacity hover:opacity-80"
                style={{ color: theme.fnKeyText }}
                title="Keyboard settings"
                aria-label="Keyboard settings"
              >
                <Settings className="h-4 w-4" />
              </button>
            </>
          ) : glidePreview ? (
            <div
              className="rounded-lg px-4 py-1 text-sm font-semibold tracking-tight"
              style={{
                backgroundColor: theme.accentSoftBg,
                color: theme.accentSoftText,
              }}
            >
              {glidePreview}
            </div>
          ) : isScrubbingSpace ? (
            <div
              className="flex items-center gap-2 text-xs font-medium"
              style={{ color: theme.keyHintText }}
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Moving cursor</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </div>
          ) : isSwipingBackspace ? (
            <div
              className="flex items-center gap-1.5 text-xs font-medium"
              style={{ color: theme.accentSoftText }}
            >
              <Delete className="h-3.5 w-3.5" />
              <span>Release to delete word</span>
            </div>
          ) : isListening ? (
            <div className="flex items-center gap-2 text-xs font-medium" style={{ color: theme.accentSoftText }}>
              <span className="h-2 w-2 rounded-full animate-pulse" style={{ backgroundColor: theme.accentBg }} />
              <span>Listening for speech…</span>
            </div>
          ) : settings.showSuggestions ? (
            predictions.map((item, idx) => (
              <React.Fragment key={`${item.label}-${idx}`}>
                {idx > 0 && (
                  <span
                    className="h-4 w-px shrink-0"
                    style={{ backgroundColor: theme.divider }}
                    aria-hidden="true"
                  />
                )}
                <button
                  type="button"
                  onClick={() => {
                    sound('modifier');
                    onSelectPrediction(item);
                  }}
                  className="flex h-9 min-w-0 flex-1 items-center justify-center rounded-lg px-2 text-sm transition-colors hover:opacity-80 active:scale-[0.98]"
                  style={{
                    color: item.isPrimary ? theme.keyText : theme.keyHintText,
                    fontWeight: item.isPrimary ? 600 : 400,
                    backgroundColor: item.isShortcut ? theme.accentSoftBg : 'transparent',
                  }}
                >
                  <span className="truncate">{item.label}</span>
                </button>
              </React.Fragment>
            ))
          ) : (
            <div className="flex w-full items-center justify-center gap-4 text-xs" style={{ color: theme.keyHintText }}>
              <span>Suggestions off</span>
            </div>
          )}
        </div>

        {/* Right: Quick Clipboard / Format / Voice Mic */}
        <div className="flex shrink-0 items-center gap-0.5">
          {!showToolsRow && overlay === 'none' && (
            <button
              type="button"
              onClick={() => onOverlayChange('clipboard')}
              title="Open clipboard"
              aria-label="Open clipboard"
              className="hidden h-9 w-9 items-center justify-center rounded-full transition-colors sm:flex"
              style={{ color: theme.fnKeyText }}
            >
              <ClipboardList className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onToggleVoice}
            title={
              !speechSupported
                ? 'Voice typing unavailable in this browser'
                : isListening
                  ? 'Stop voice typing'
                  : 'Start voice typing'
            }
            aria-label={isListening ? 'Stop voice typing' : 'Start voice typing'}
            className="flex h-9 w-9 items-center justify-center rounded-full transition-colors"
            style={{
              backgroundColor: isListening ? theme.accentBg : 'transparent',
              color: isListening ? theme.accentText : theme.fnKeyText,
              opacity: speechSupported ? 1 : 0.45,
            }}
          >
            {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Overlay Drawers: Emoji / Clipboard / Text Format */}
      {overlay === 'emoji' && (
        <div className="animate-sheet-up flex flex-col" style={{ height: '272px' }}>
          {/* Search + Categories */}
          <div className="flex items-center gap-2 px-3 pt-2.5 pb-2">
            <div
              className="flex flex-1 items-center gap-2 rounded-full px-3 py-1.5"
              style={{ backgroundColor: theme.keyBg, border: `1px solid ${theme.divider}` }}
            >
              <Search className="h-3.5 w-3.5 shrink-0" style={{ color: theme.keyHintText }} />
              <input
                type="text"
                value={emojiSearch}
                onChange={(e) => setEmojiSearch(e.target.value)}
                placeholder="Search emojis or categories"
                className="w-full bg-transparent text-xs outline-none"
                style={{ color: theme.keyText }}
              />
              {emojiSearch && (
                <button
                  type="button"
                  onClick={() => setEmojiSearch('')}
                  aria-label="Clear emoji search"
                  style={{ color: theme.keyHintText }}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1 overflow-x-auto px-3 pb-2 custom-scroll">
            <button
              type="button"
              onClick={() => {
                setEmojiCategory('recent');
                setEmojiSearch('');
              }}
              className="shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-medium transition-colors"
              style={{
                backgroundColor: emojiCategory === 'recent' && !emojiSearch ? theme.accentSoftBg : 'transparent',
                color: emojiCategory === 'recent' && !emojiSearch ? theme.accentSoftText : theme.keyHintText,
              }}
            >
              Recent
            </button>
            {EMOJI_CATEGORIES.map((cat) => {
              const active = emojiCategory === cat.id && !emojiSearch;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setEmojiCategory(cat.id);
                    setEmojiSearch('');
                  }}
                  className="shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-medium transition-colors"
                  style={{
                    backgroundColor: active ? theme.accentSoftBg : 'transparent',
                    color: active ? theme.accentSoftText : theme.keyHintText,
                  }}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          {/* Grid */}
          <div className="custom-scroll flex-1 overflow-y-auto px-3 pb-2">
            {emojiCategory === 'kaomoji' && !emojiSearch ? (
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                {displayedEmojis.map((km) => (
                  <button
                    key={km}
                    type="button"
                    onClick={() => {
                      sound('key');
                      onInsertText(km + ' ');
                    }}
                    className="flex h-10 items-center justify-center rounded-lg px-2 text-xs font-medium transition-transform active:scale-95"
                    style={{ backgroundColor: theme.keyBg, color: theme.keyText }}
                  >
                    {km}
                  </button>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-8 gap-1 sm:grid-cols-10">
                {displayedEmojis.map((em, i) => (
                  <button
                    key={`${em}-${i}`}
                    type="button"
                    onClick={() => {
                      sound('key');
                      onInsertText(em);
                      onEmojiUsed(em);
                    }}
                    className="flex h-10 items-center justify-center rounded-lg text-2xl transition-transform hover:scale-110 active:scale-95"
                  >
                    {em}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Bottom bar */}
          <div
            className="flex h-11 items-center justify-between px-3"
            style={{ backgroundColor: theme.toolbarBg, borderTop: `1px solid ${theme.divider}` }}
          >
            <button
              type="button"
              onClick={() => onOverlayChange('none')}
              className="rounded-lg px-3 py-1.5 text-xs font-semibold"
              style={{ backgroundColor: theme.fnKeyBg, color: theme.fnKeyText }}
            >
              ABC
            </button>
            <button
              type="button"
              onClick={() => {
                sound('delete');
                onBackspace(false);
              }}
              aria-label="Backspace"
              className="flex h-9 w-11 items-center justify-center rounded-lg"
              style={{ backgroundColor: theme.fnKeyBg, color: theme.fnKeyText }}
            >
              <Delete className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {overlay === 'clipboard' && (
        <div className="animate-sheet-up flex flex-col" style={{ height: '272px' }}>
          <div className="flex items-center justify-between px-3 pt-2.5 pb-2">
            <span className="text-xs font-semibold" style={{ color: theme.keyText }}>
              Clipboard snippets
            </span>
            <button
              type="button"
              onClick={() => onOpenSidebarTab('clipboard')}
              className="text-xs font-medium hover:underline"
              style={{ color: theme.accentSoftText }}
            >
              Manage all
            </button>
          </div>
          <div className="custom-scroll flex-1 overflow-y-auto px-3 pb-2">
            {clipboardItems.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center text-center text-xs" style={{ color: theme.keyHintText }}>
                <ClipboardList className="mb-2 h-6 w-6 opacity-50" />
                <p>Copy or save text to paste it here anytime.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {clipboardItems.map((clip) => (
                  <button
                    key={clip.id}
                    type="button"
                    onClick={() => {
                      sound('key');
                      onInsertText(clip.text);
                      onOverlayChange('none');
                    }}
                    className="flex items-start justify-between gap-2 rounded-xl p-3 text-left text-xs leading-relaxed transition-transform active:scale-[0.98]"
                    style={{
                      backgroundColor: theme.keyBg,
                      color: theme.keyText,
                      border: `1px solid ${theme.divider}`,
                    }}
                  >
                    <span className="line-clamp-3">{clip.text}</span>
                    {clip.pinned && <Pin className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{ color: theme.accentBg }} />}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div
            className="flex h-11 items-center justify-between px-3"
            style={{ backgroundColor: theme.toolbarBg, borderTop: `1px solid ${theme.divider}` }}
          >
            <button
              type="button"
              onClick={() => onOverlayChange('none')}
              className="rounded-lg px-3 py-1.5 text-xs font-semibold"
              style={{ backgroundColor: theme.fnKeyBg, color: theme.fnKeyText }}
            >
              Back to keys
            </button>
          </div>
        </div>
      )}

      {overlay === 'format' && (
        <div className="animate-sheet-up flex flex-col justify-between p-3" style={{ height: '272px' }}>
          <div>
            <p className="mb-2 text-xs font-semibold" style={{ color: theme.keyText }}>
              Transform current text or selection
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {TEXT_FORMATTERS.map((fmt) => (
                <button
                  key={fmt.id}
                  type="button"
                  onClick={() => {
                    sound('modifier');
                    onFormatText(fmt.transform, fmt.label);
                  }}
                  className="flex h-14 flex-col items-center justify-center rounded-xl text-sm font-medium transition-transform active:scale-95"
                  style={{
                    backgroundColor: theme.keyBg,
                    color: theme.keyText,
                    border: `1px solid ${theme.divider}`,
                  }}
                >
                  {fmt.label}
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => onOverlayChange('none')}
              className="rounded-lg px-3 py-1.5 text-xs font-semibold"
              style={{ backgroundColor: theme.fnKeyBg, color: theme.fnKeyText }}
            >
              Done
            </button>
            <span className="text-xs" style={{ color: theme.keyHintText }}>
              Select text first to style just a phrase
            </span>
          </div>
        </div>
      )}

      {/* Main Key Grid */}
      {overlay === 'none' && (
        <div className="flex w-full items-stretch">
          {settings.oneHandedMode === 'right' && renderOneHandedRail()}

          <div
            ref={gridRef}
            onPointerMove={handleGridPointerMove}
            onPointerUp={handleGridPointerUp}
            onPointerCancel={handleGridPointerCancel}
            className="gboard-surface relative flex flex-1 flex-col gap-1.5 p-1.5 pb-2 sm:gap-2 sm:p-2"
          >
            {/* Glide Typing SVG Trail */}
            {glidePoints.length > 1 && (
              <svg
                className="pointer-events-none absolute inset-0 z-20 h-full w-full transition-opacity duration-150"
                style={{ opacity: glideFade ? 0 : 0.82 }}
              >
                <path
                  d={glideSvgPath}
                  fill="none"
                  stroke={theme.glideTrail}
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle
                  cx={glidePoints[glidePoints.length - 1].x}
                  cy={glidePoints[glidePoints.length - 1].y}
                  r="7"
                  fill={theme.glideTrail}
                />
              </svg>
            )}

            {/* Key Magnifier Popup */}
            {popupKey && (
              <div
                className="animate-key-pop pointer-events-none absolute z-30 flex h-12 items-center justify-center rounded-xl text-2xl font-medium shadow-lg"
                style={{
                  left: popupKey.left,
                  top: Math.max(0, popupKey.top - 52),
                  width: popupKey.width,
                  backgroundColor: theme.popupBg,
                  color: theme.popupText,
                  border: `1px solid ${theme.keyBorder}`,
                }}
              >
                {popupKey.label}
              </div>
            )}

            {/* Long-press accent popover */}
            {renderAccentPopover()}

            {/* Optional Number Row (only on letters layer) */}
            {settings.showNumberRow && layer === 'letters' && (
              <div className="flex w-full gap-1 sm:gap-1.5">
                {NUMBER_ROW.map((num) => (
                  <button
                    key={`num-${num}`}
                    type="button"
                    ref={(el) => {
                      if (el) keyButtonRefs.current.set(num, el);
                      else keyButtonRefs.current.delete(num);
                    }}
                    onPointerDown={(e) => handleGridPointerDown(num, e)}
                    className="flex h-9 flex-1 items-center justify-center rounded-lg text-sm font-medium transition-transform active:scale-[0.96]"
                    style={getKeyStyle(num)}
                  >
                    {num}
                  </button>
                ))}
              </div>
            )}

            {/* Row 1 */}
            <div className="flex w-full gap-1 sm:gap-1.5">
              {rows[0].map((ch, idx) => {
                const topHint =
                  layer === 'letters' && isNuer
                    ? NUER_KEY_HINTS[ch]
                    : layer === 'letters' && !settings.showNumberRow && settings.layoutId === 'qwerty' && idx < 10
                      ? String((idx + 1) % 10)
                      : undefined;
                return (
                  <button
                    key={ch}
                    type="button"
                    ref={(el) => {
                      if (el) keyButtonRefs.current.set(ch, el);
                      else keyButtonRefs.current.delete(ch);
                    }}
                    onPointerDown={(e) => handleGridPointerDown(ch, e)}
                    className={`relative flex ${keyHeightClass} flex-1 items-center justify-center rounded-lg text-[19px] font-medium leading-normal transition-transform active:scale-[0.96] sm:text-[21px]`}
                    style={getKeyStyle(ch)}
                  >
                    {topHint && (
                      <span
                        className="pointer-events-none absolute top-0.5 right-1 text-[9px] font-normal leading-none"
                        style={{ color: theme.keyHintText }}
                      >
                        {topHint}
                      </span>
                    )}
                    {displayChar(ch)}
                  </button>
                );
              })}
            </div>

            {/* Row 2 */}
            <div className={`flex w-full gap-1 sm:gap-1.5 ${rows[1].length === 9 ? 'px-[4.5%]' : ''}`}>
              {rows[1].map((ch) => {
                const topHint = layer === 'letters' && isNuer ? NUER_KEY_HINTS[ch] : undefined;
                return (
                  <button
                    key={ch}
                    type="button"
                    ref={(el) => {
                      if (el) keyButtonRefs.current.set(ch, el);
                      else keyButtonRefs.current.delete(ch);
                    }}
                    onPointerDown={(e) => handleGridPointerDown(ch, e)}
                    className={`relative flex ${keyHeightClass} flex-1 items-center justify-center rounded-lg text-[19px] font-medium leading-normal transition-transform active:scale-[0.96] sm:text-[21px]`}
                    style={getKeyStyle(ch)}
                  >
                    {topHint && (
                      <span
                        className="pointer-events-none absolute top-0.5 right-1 text-[9px] font-normal leading-none"
                        style={{ color: theme.keyHintText }}
                      >
                        {topHint}
                      </span>
                    )}
                    {displayChar(ch)}
                  </button>
                );
              })}
            </div>

            {/* Row 3 with Shift + Backspace */}
            <div className="flex w-full gap-1 sm:gap-1.5">
              <button
                type="button"
                onClick={handleShiftPress}
                aria-label={layer === 'letters' ? 'Shift' : 'More symbols'}
                className={`flex ${keyHeightClass} w-[13.5%] shrink-0 items-center justify-center rounded-lg text-xs font-semibold transition-colors active:scale-[0.96]`}
                style={{
                  backgroundColor:
                    layer === 'letters' && shiftState !== 'off' ? theme.accentSoftBg : theme.fnKeyBg,
                  color: layer === 'letters' && shiftState !== 'off' ? theme.accentSoftText : theme.fnKeyText,
                  border: settings.showKeyBorders ? `1px solid ${theme.keyBorder}` : '1px solid transparent',
                }}
              >
                {layer === 'letters' ? (
                  <div className="flex flex-col items-center justify-center">
                    <ChevronUp
                      className="h-5 w-5"
                      strokeWidth={shiftState === 'caps' ? 3 : 2.2}
                    />
                    {shiftState === 'caps' && (
                      <span
                        className="-mt-1 h-0.5 w-3.5 rounded-full"
                        style={{ backgroundColor: theme.accentSoftText }}
                      />
                    )}
                  </div>
                ) : layer === 'symbols1' ? (
                  '=\\<'
                ) : (
                  '?123'
                )}
              </button>

              {rows[2].map((ch) => {
                const topHint = layer === 'letters' && isNuer ? NUER_KEY_HINTS[ch] : undefined;
                return (
                  <button
                    key={ch}
                    type="button"
                    ref={(el) => {
                      if (el) keyButtonRefs.current.set(ch, el);
                      else keyButtonRefs.current.delete(ch);
                    }}
                    onPointerDown={(e) => handleGridPointerDown(ch, e)}
                    className={`relative flex ${keyHeightClass} flex-1 items-center justify-center rounded-lg text-[19px] font-medium leading-normal transition-transform active:scale-[0.96] sm:text-[21px]`}
                    style={getKeyStyle(ch)}
                  >
                    {topHint && (
                      <span
                        className="pointer-events-none absolute top-0.5 right-1 text-[9px] font-normal leading-none"
                        style={{ color: theme.keyHintText }}
                      >
                        {topHint}
                      </span>
                    )}
                    {displayChar(ch)}
                  </button>
                );
              })}

              <button
                type="button"
                onPointerDown={handleBackspaceDown}
                onPointerMove={handleBackspaceMove}
                onPointerUp={handleBackspaceUp}
                onPointerCancel={handleBackspaceUp}
                aria-label="Backspace (swipe left to delete word)"
                className={`flex ${keyHeightClass} w-[13.5%] shrink-0 items-center justify-center rounded-lg transition-colors active:scale-[0.96]`}
                style={{
                  backgroundColor: isSwipingBackspace ? theme.accentBg : activeKey === 'BACKSPACE' ? theme.keyBgActive : theme.fnKeyBg,
                  color: isSwipingBackspace ? theme.accentText : theme.fnKeyText,
                  border: settings.showKeyBorders ? `1px solid ${theme.keyBorder}` : '1px solid transparent',
                }}
              >
                <Delete className="h-5 w-5" />
              </button>
            </div>

            {/* Bottom Row: ?123, comma, emoji/globe, space, period, enter */}
            <div className="flex w-full gap-1 sm:gap-1.5">
              <button
                type="button"
                onClick={() => {
                  sound('modifier');
                  setLayer((l) => (l === 'letters' ? 'symbols1' : 'letters'));
                }}
                className={`flex ${keyHeightClass} w-[14%] shrink-0 items-center justify-center rounded-full text-xs font-semibold transition-colors active:scale-[0.96] sm:text-sm`}
                style={{
                  backgroundColor: theme.fnKeyBg,
                  color: theme.fnKeyText,
                  border: settings.showKeyBorders ? `1px solid ${theme.keyBorder}` : '1px solid transparent',
                }}
              >
                {layer === 'letters' ? '?123' : 'ABC'}
              </button>

              <button
                type="button"
                ref={(el) => {
                  if (el) keyButtonRefs.current.set(',', el);
                  else keyButtonRefs.current.delete(',');
                }}
                onPointerDown={(e) => handleGridPointerDown(',', e)}
                className={`flex ${keyHeightClass} w-[9%] shrink-0 items-center justify-center rounded-lg text-lg font-medium transition-colors active:scale-[0.96]`}
                style={getKeyStyle(',', true)}
              >
                ,
              </button>

              <button
                type="button"
                onClick={() => {
                  sound('modifier');
                  onOverlayChange('emoji');
                }}
                title="Emoji & Kaomoji"
                aria-label="Open emoji and kaomoji picker"
                className={`flex ${keyHeightClass} w-[9.5%] shrink-0 items-center justify-center rounded-lg transition-colors active:scale-[0.96]`}
                style={getKeyStyle('EMOJI', true)}
              >
                <Smile className="h-5 w-5" />
              </button>

              <button
                type="button"
                onPointerDown={handleSpaceDown}
                onPointerMove={handleSpaceMove}
                onPointerUp={handleSpaceUp}
                onPointerCancel={handleSpaceUp}
                aria-label="Space bar (drag horizontally to move cursor)"
                className={`relative flex ${keyHeightClass} flex-1 items-center justify-center rounded-lg text-xs font-medium tracking-wide transition-colors`}
                style={{
                  backgroundColor: activeKey === 'SPACE' ? theme.keyBgActive : theme.keyBg,
                  color: theme.keyHintText,
                  border: settings.showKeyBorders ? `1px solid ${theme.keyBorder}` : '1px solid transparent',
                }}
              >
                {isScrubbingSpace ? (
                  <span className="flex items-center gap-1.5">
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span className="text-[11px]">Cursor</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                ) : (
                  <span className="flex items-center gap-1.5">
                    <span>{LETTER_LAYOUTS[settings.layoutId].label}</span>
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  sound('modifier');
                  onCycleLayout();
                }}
                title={`Switch layout (${LETTER_LAYOUTS[settings.layoutId].label})`}
                aria-label="Switch keyboard layout"
                className={`hidden ${keyHeightClass} w-[8.5%] shrink-0 items-center justify-center rounded-lg transition-colors active:scale-[0.96] sm:flex`}
                style={getKeyStyle('GLOBE', true)}
              >
                <Globe className="h-4 w-4" />
              </button>

              <button
                type="button"
                ref={(el) => {
                  if (el) keyButtonRefs.current.set('.', el);
                  else keyButtonRefs.current.delete('.');
                }}
                onPointerDown={(e) => handleGridPointerDown('.', e)}
                className={`flex ${keyHeightClass} w-[9%] shrink-0 items-center justify-center rounded-lg text-xl font-medium transition-colors active:scale-[0.96]`}
                style={getKeyStyle('.', true)}
              >
                .
              </button>

              <button
                type="button"
                onClick={() => {
                  sound('enter');
                  onEnter();
                }}
                aria-label={enterLabel === 'send' ? 'Send message' : enterLabel === 'search' ? 'Search' : 'Return'}
                className={`flex ${keyHeightClass} w-[14%] shrink-0 items-center justify-center rounded-full transition-transform active:scale-[0.96]`}
                style={{
                  backgroundColor: theme.accentBg,
                  color: theme.accentText,
                }}
              >
                {enterIcon}
              </button>
            </div>
          </div>

          {settings.oneHandedMode === 'left' && renderOneHandedRail()}
        </div>
      )}
    </div>
  );
};
