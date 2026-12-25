import React, { useState } from 'react';
import {
  Check,
  ClipboardCopy,
  Pin,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import {
  ClipboardItem,
  KeyboardHeight,
  KeyboardSettings,
  LayoutId,
  OneHandedMode,
  SidebarTab,
  TextShortcut,
} from '../types/keyboard';
import { KEYBOARD_THEMES } from '../data/themes';
import { LETTER_LAYOUTS } from '../data/layouts';

interface StudioSidebarProps {
  activeTab: SidebarTab;
  settings: KeyboardSettings;
  clipboardItems: ClipboardItem[];
  shortcuts: TextShortcut[];
  personalWords: string[];
  onTabChange: (tab: SidebarTab) => void;
  onUpdateSettings: (patch: Partial<KeyboardSettings>) => void;
  onInsertText: (text: string) => void;
  onAddClip: (text: string) => void;
  onTogglePinClip: (id: string) => void;
  onDeleteClip: (id: string) => void;
  onAddShortcut: (shortcut: string, phrase: string) => void;
  onDeleteShortcut: (id: string) => void;
  onAddPersonalWord: (word: string) => void;
  onDeletePersonalWord: (word: string) => void;
  onResetDefaults: () => void;
  onClose?: () => void;
}

interface ToggleRowProps {
  label: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}

const ToggleRow: React.FC<ToggleRowProps> = ({ label, description, checked, onChange }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={() => onChange(!checked)}
    className="flex w-full items-center justify-between gap-4 py-3 text-left transition-opacity hover:opacity-90"
  >
    <div className="min-w-0">
      <div className="text-sm font-medium text-slate-900 dark:text-slate-100">{label}</div>
      <div className="text-xs text-slate-500 dark:text-slate-400">{description}</div>
    </div>
    <span
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
        checked ? 'bg-slate-900 dark:bg-sky-400' : 'bg-slate-200 dark:bg-slate-700'
      }`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
          checked ? 'translate-x-6 dark:bg-slate-950' : 'translate-x-1'
        }`}
      />
    </span>
  </button>
);

export const StudioSidebar: React.FC<StudioSidebarProps> = ({
  activeTab,
  settings,
  clipboardItems,
  shortcuts,
  personalWords,
  onTabChange,
  onUpdateSettings,
  onInsertText,
  onAddClip,
  onTogglePinClip,
  onDeleteClip,
  onAddShortcut,
  onDeleteShortcut,
  onAddPersonalWord,
  onDeletePersonalWord,
  onResetDefaults,
  onClose,
}) => {
  const [newClip, setNewClip] = useState('');
  const [newShortcutKey, setNewShortcutKey] = useState('');
  const [newShortcutPhrase, setNewShortcutPhrase] = useState('');
  const [newWord, setNewWord] = useState('');

  const tabs: { id: SidebarTab; label: string }[] = [
    { id: 'themes', label: 'Themes' },
    { id: 'clipboard', label: 'Clipboard' },
    { id: 'shortcuts', label: 'Shortcuts' },
    { id: 'settings', label: 'Settings' },
  ];

  const handleClipSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClip.trim()) return;
    onAddClip(newClip.trim());
    setNewClip('');
  };

  const handleShortcutSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const k = newShortcutKey.trim().toLowerCase().replace(/\s+/g, '');
    const p = newShortcutPhrase.trim();
    if (!k || !p) return;
    onAddShortcut(k, p);
    setNewShortcutKey('');
    setNewShortcutPhrase('');
  };

  const handleWordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const w = newWord.trim().toLowerCase().replace(/[^\p{L}\p{M}'’-]/gu, '');
    if (!w) return;
    onAddPersonalWord(w);
    setNewWord('');
  };

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900">
      {/* Segmented Tab Strip */}
      <div className="flex shrink-0 items-center gap-1.5 border-b border-slate-100 p-2 dark:border-slate-800/80">
        <div className="grid flex-1 grid-cols-4 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800/80">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onTabChange(tab.id)}
                className={`whitespace-nowrap rounded-lg py-2 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close panel"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Panel Content */}
      <div className="custom-scroll flex-1 overflow-y-auto p-4 sm:p-5">
        {activeTab === 'themes' && (
          <div className="flex flex-col gap-5">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Color Themes
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Switch palette styles to preview daylight, muted, and dark keyboards.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {KEYBOARD_THEMES.map((t) => {
                const selected = settings.themeId === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onUpdateSettings({ themeId: t.id })}
                    className={`group flex flex-col overflow-hidden rounded-xl border text-left transition-all ${
                      selected
                        ? 'border-slate-900 ring-1 ring-slate-900 dark:border-sky-400 dark:ring-sky-400'
                        : 'border-slate-200 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700'
                    }`}
                  >
                    {/* Mini keyboard swatch */}
                    <div
                      className="flex h-16 flex-col justify-between p-2"
                      style={{ backgroundColor: t.boardBg }}
                    >
                      <div className="flex gap-1">
                        {[0, 1, 2, 3, 4].map((i) => (
                          <span
                            key={i}
                            className="h-3 flex-1 rounded-sm"
                            style={{ backgroundColor: t.keyBg }}
                          />
                        ))}
                      </div>
                      <div className="flex items-center gap-1">
                        <span
                          className="h-3 w-4 rounded-sm"
                          style={{ backgroundColor: t.fnKeyBg }}
                        />
                        <span
                          className="h-3 flex-1 rounded-sm"
                          style={{ backgroundColor: t.keyBg }}
                        />
                        <span
                          className="h-3 w-6 rounded-full"
                          style={{ backgroundColor: t.accentBg }}
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 bg-white px-2.5 py-2 dark:bg-slate-900">
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {t.name}
                        </div>
                        <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                          {t.isDark ? 'Dark' : 'Light'}
                        </div>
                      </div>
                      {selected && (
                        <Check className="h-3.5 w-3.5 shrink-0 text-slate-900 dark:text-sky-400" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="divide-y divide-slate-100 border-t border-slate-100 pt-2 dark:divide-slate-800 dark:border-slate-800">
              <ToggleRow
                label="Key borders"
                description="Show hairline outlines around individual keys"
                checked={settings.showKeyBorders}
                onChange={(v) => onUpdateSettings({ showKeyBorders: v })}
              />
              <ToggleRow
                label="Number row"
                description="Keep digits 1–0 visible above the top letter row"
                checked={settings.showNumberRow}
                onChange={(v) => onUpdateSettings({ showNumberRow: v })}
              />
            </div>
          </div>
        )}

        {activeTab === 'clipboard' && (
          <div className="flex flex-col gap-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Clipboard
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Click any saved snippet to insert it directly at the cursor.
              </p>
            </div>

            <form onSubmit={handleClipSubmit} className="flex gap-2">
              <input
                type="text"
                value={newClip}
                onChange={(e) => setNewClip(e.target.value)}
                placeholder="Add a snippet..."
                className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder-slate-400 outline-none focus:border-slate-400 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100 dark:placeholder-slate-500"
              />
              <button
                type="submit"
                disabled={!newClip.trim()}
                className="inline-flex h-9 shrink-0 items-center justify-center rounded-xl bg-slate-900 px-3 text-xs font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-40 dark:bg-sky-400 dark:text-slate-950"
              >
                <Plus className="h-4 w-4" />
              </button>
            </form>

            {clipboardItems.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-400 dark:border-slate-700 dark:text-slate-500">
                No clips yet. Copy or save text while typing.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {clipboardItems.map((item) => (
                  <div key={item.id} className="flex items-start justify-between gap-2 py-3">
                    <button
                      type="button"
                      onClick={() => onInsertText(item.text)}
                      className="min-w-0 flex-1 text-left text-xs leading-relaxed text-slate-700 transition-colors hover:text-slate-950 dark:text-slate-200 dark:hover:text-white"
                    >
                      <span className="line-clamp-3 break-words">{item.text}</span>
                      <span className="mt-1 block text-[11px] text-slate-400 tabular-nums dark:text-slate-500">
                        {item.pinned ? 'Pinned · ' : ''}Tap to insert
                      </span>
                    </button>
                    <div className="flex shrink-0 items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => onInsertText(item.text)}
                        title="Insert"
                        aria-label="Insert clip"
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                      >
                        <ClipboardCopy className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onTogglePinClip(item.id)}
                        title={item.pinned ? 'Unpin' : 'Pin'}
                        aria-label={item.pinned ? 'Unpin clip' : 'Pin clip'}
                        className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors hover:bg-slate-100 dark:hover:bg-slate-800 ${
                          item.pinned
                            ? 'text-slate-900 dark:text-sky-400'
                            : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                        }`}
                      >
                        <Pin className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteClip(item.id)}
                        title="Delete"
                        aria-label="Delete clip"
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-red-600 dark:hover:bg-slate-800 dark:hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'shortcuts' && (
          <div className="flex flex-col gap-5">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Text Shortcuts
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Type a shortcut word to see the full phrase appear in the suggestion bar.
              </p>
            </div>

            <form onSubmit={handleShortcutSubmit} className="flex flex-col gap-2">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newShortcutKey}
                  onChange={(e) => setNewShortcutKey(e.target.value)}
                  placeholder="Trigger (e.g. addr)"
                  className="w-28 shrink-0 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 placeholder-slate-400 outline-none focus:border-slate-400 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100 dark:placeholder-slate-500"
                />
                <input
                  type="text"
                  value={newShortcutPhrase}
                  onChange={(e) => setNewShortcutPhrase(e.target.value)}
                  placeholder="Expanded phrase"
                  className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder-slate-400 outline-none focus:border-slate-400 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100 dark:placeholder-slate-500"
                />
              </div>
              <button
                type="submit"
                disabled={!newShortcutKey.trim() || !newShortcutPhrase.trim()}
                className="self-start rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-40 dark:bg-sky-400 dark:text-slate-950"
              >
                Add shortcut
              </button>
            </form>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {shortcuts.map((sc) => (
                <div key={sc.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => onInsertText(sc.phrase)}
                      className="block max-w-full truncate text-left text-xs font-medium text-slate-900 hover:underline dark:text-slate-100"
                    >
                      {sc.phrase}
                    </button>
                    <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      {sc.shortcut}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteShortcut(sc.id)}
                    aria-label={`Remove shortcut ${sc.shortcut}`}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-red-600 dark:hover:bg-slate-800 dark:hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            {/* Personal Dictionary */}
            <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Personal Dictionary
              </h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {settings.layoutId === 'nuer'
                  ? 'Add Nuer words (including ŋ, ɣ, ɛ, ɔ, and accents) to expand the editable Nuer dictionary.'
                  : 'Custom names or terms included in autocomplete and glide typing.'}
              </p>

              <form onSubmit={handleWordSubmit} className="mt-3 flex gap-2">
                <input
                  type="text"
                  value={newWord}
                  onChange={(e) => setNewWord(e.target.value)}
                  placeholder={settings.layoutId === 'nuer' ? 'Add Nuer word (e.g. ji̱n)' : 'Add custom word'}
                  className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder-slate-400 outline-none focus:border-slate-400 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100 dark:placeholder-slate-500"
                />
                <button
                  type="submit"
                  disabled={!newWord.trim()}
                  className="rounded-xl bg-slate-100 px-3 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-200 disabled:opacity-40 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  Add
                </button>
              </form>

              {personalWords.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {personalWords.map((word) => (
                    <span
                      key={word}
                      className="inline-flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300"
                    >
                      <span>{word}</span>
                      <button
                        type="button"
                        onClick={() => onDeletePersonalWord(word)}
                        aria-label={`Delete ${word}`}
                        className="text-slate-400 hover:text-red-500"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'settings' && (
          <div className="flex flex-col gap-5">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Preferences
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Tune layout geometry, sound feedback, and typing gestures.
              </p>
            </div>

            {/* Layout Selector */}
            <div className="flex flex-col gap-2">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Key layout
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {(Object.keys(LETTER_LAYOUTS) as LayoutId[]).map((id) => {
                  const active = settings.layoutId === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onUpdateSettings({ layoutId: id })}
                      className={`rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
                        active
                          ? 'border-slate-900 bg-slate-900 text-white dark:border-sky-400 dark:bg-sky-400 dark:text-slate-950'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`}
                    >
                      {LETTER_LAYOUTS[id].label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Keyboard Height */}
            <div className="flex flex-col gap-2">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Keyboard height
              </label>
              <div className="grid grid-cols-4 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800/80">
                {(
                  [
                    { id: 'short', label: 'Short' },
                    { id: 'normal', label: 'Normal' },
                    { id: 'tall', label: 'Tall' },
                    { id: 'extra', label: 'X-Tall' },
                  ] as { id: KeyboardHeight; label: string }[]
                ).map((h) => {
                  const active = settings.height === h.id;
                  return (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => onUpdateSettings({ height: h.id })}
                      className={`rounded-lg py-1.5 text-xs font-medium transition-colors ${
                        active
                          ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                      }`}
                    >
                      {h.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* One-Handed Mode */}
            <div className="flex flex-col gap-2">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                One-handed mode
              </label>
              <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800/80">
                {(
                  [
                    { id: 'off', label: 'Off' },
                    { id: 'left', label: 'Left' },
                    { id: 'right', label: 'Right' },
                  ] as { id: OneHandedMode; label: string }[]
                ).map((m) => {
                  const active = settings.oneHandedMode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onUpdateSettings({ oneHandedMode: m.id })}
                      className={`rounded-lg py-1.5 text-xs font-medium transition-colors ${
                        active
                          ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                      }`}
                    >
                      {m.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Feature Toggles */}
            <div className="divide-y divide-slate-100 border-t border-slate-100 dark:divide-slate-800 dark:border-slate-800">
              <ToggleRow
                label="Glide typing"
                description="Swipe across letters to enter whole words"
                checked={settings.glideTyping}
                onChange={(v) => onUpdateSettings({ glideTyping: v })}
              />
              <ToggleRow
                label="Word suggestions"
                description="Show predictive completions and shortcuts"
                checked={settings.showSuggestions}
                onChange={(v) => onUpdateSettings({ showSuggestions: v })}
              />
              <ToggleRow
                label="Auto-capitalization"
                description="Capitalize the first letter of each sentence"
                checked={settings.autoCapitalize}
                onChange={(v) => onUpdateSettings({ autoCapitalize: v })}
              />
              <ToggleRow
                label="Double-space period"
                description="Insert a period after tapping space twice"
                checked={settings.doubleSpacePeriod}
                onChange={(v) => onUpdateSettings({ doubleSpacePeriod: v })}
              />
              <ToggleRow
                label="Pop-up on keypress"
                description="Magnify characters briefly as you tap"
                checked={settings.showPopupPreview}
                onChange={(v) => onUpdateSettings({ showPopupPreview: v })}
              />
              <ToggleRow
                label="Sound on keypress"
                description="Play subtle synthesized tap clicks"
                checked={settings.soundEnabled}
                onChange={(v) => onUpdateSettings({ soundEnabled: v })}
              />
              <ToggleRow
                label="Haptic feedback"
                description="Light vibration on supported touch devices"
                checked={settings.hapticsEnabled}
                onChange={(v) => onUpdateSettings({ hapticsEnabled: v })}
              />
              <ToggleRow
                label="Mirror physical keys"
                description="Highlight keys when typing on your hardware keyboard"
                checked={settings.syncPhysicalKeyboard}
                onChange={(v) => onUpdateSettings({ syncPhysicalKeyboard: v })}
              />
            </div>

            <button
              type="button"
              onClick={onResetDefaults}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset keyboard preferences</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
