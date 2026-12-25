import React, { useEffect, useRef } from 'react';
import {
  BookmarkPlus,
  Copy,
  Monitor,
  Search,
  Send,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { ChatMessage, ComposeMode, KeyboardTheme } from '../types/keyboard';

interface ComposeAreaProps {
  mode: ComposeMode;
  text: string;
  cursor: number;
  messages: ChatMessage[];
  theme: KeyboardTheme;
  wpm: number;
  phonePreview: boolean;
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  onModeChange: (mode: ComposeMode) => void;
  onTextChange: (value: string, selectionStart: number) => void;
  onSelectionChange: (start: number, end: number) => void;
  onSendMessage: () => void;
  onCopyText: () => void;
  onSaveClip: () => void;
  onClearText: () => void;
  onClearMessages: () => void;
  onTogglePhonePreview: () => void;
}

function formatTime(ts: number): string {
  try {
    return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export const ComposeArea: React.FC<ComposeAreaProps> = ({
  mode,
  text,
  messages,
  theme,
  wpm,
  phonePreview,
  textareaRef,
  onModeChange,
  onTextChange,
  onSelectionChange,
  onSendMessage,
  onCopyText,
  onSaveClip,
  onClearText,
  onClearMessages,
  onTogglePhonePreview,
}) => {
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (mode === 'chat') {
      scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length, mode]);

  const wordCount = text.trim() ? text.trim().split(/\s+/).length : 0;
  const charCount = text.length;

  const syncSelection = () => {
    const el = textareaRef.current;
    if (!el) return;
    onSelectionChange(el.selectionStart ?? text.length, el.selectionEnd ?? text.length);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      {/* Mode Switch & Quiet Controls Row */}
      <div className="flex shrink-0 items-center justify-between gap-2">
        <div
          className="inline-flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800/80"
          role="tablist"
          aria-label="Workspace mode"
        >
          {(
            [
              { id: 'notes', label: 'Notes' },
              { id: 'chat', label: 'Chat' },
              { id: 'search', label: 'Search' },
            ] as { id: ComposeMode; label: string }[]
          ).map((item) => {
            const active = mode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onModeChange(item.id)}
                className={`whitespace-nowrap shrink-0 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onTogglePhonePreview}
            title={phonePreview ? 'Switch to wide canvas' : 'Switch to phone width'}
            className="hidden items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 lg:inline-flex dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            {phonePreview ? <Monitor className="h-3.5 w-3.5" /> : <Smartphone className="h-3.5 w-3.5" />}
            <span>{phonePreview ? 'Wide' : 'Phone'}</span>
          </button>
          <button
            type="button"
            onClick={onSaveClip}
            disabled={!text.trim()}
            title="Save text to clipboard history"
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:opacity-40 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <BookmarkPlus className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Save clip</span>
          </button>
          <button
            type="button"
            onClick={onCopyText}
            disabled={!text}
            title="Copy text"
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:opacity-40 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <Copy className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Copy</span>
          </button>
          <button
            type="button"
            onClick={onClearText}
            disabled={!text}
            title="Clear text"
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:opacity-40 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Clear</span>
          </button>
        </div>
      </div>

      {/* Main Live Input Surface */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900">
        {mode === 'chat' && (
          <div className="flex min-h-0 flex-1 flex-col border-b border-slate-100 dark:border-slate-800/80">
            <div className="flex shrink-0 items-center justify-between px-4 py-2">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Message Preview
              </span>
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={onClearMessages}
                  className="text-xs text-slate-500 transition-colors hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                >
                  Clear thread
                </button>
              )}
            </div>
            <div className="custom-scroll flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto px-4 pb-3">
              {messages.length === 0 ? (
                <div className="flex flex-1 items-center justify-center py-8 text-center text-xs text-slate-400 dark:text-slate-500">
                  Type or glide a message below, then press Enter to send.
                </div>
              ) : (
                messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${msg.sender === 'me' ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className="max-w-[82%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed whitespace-pre-wrap break-words"
                      style={
                        msg.sender === 'me'
                          ? {
                              backgroundColor: theme.accentBg,
                              color: theme.accentText,
                            }
                          : undefined
                      }
                    >
                      {msg.sender === 'other' ? (
                        <span className="text-slate-800 dark:text-slate-100">{msg.text}</span>
                      ) : (
                        msg.text
                      )}
                    </div>
                    <span className="mt-1 px-1 text-[11px] tabular-nums text-slate-400 dark:text-slate-500">
                      {formatTime(msg.timestamp)}
                    </span>
                  </div>
                ))
              )}
              <div ref={scrollEndRef} />
            </div>
          </div>
        )}

        {mode === 'search' ? (
          <div className="flex flex-1 flex-col justify-center gap-4 p-4 sm:p-5">
            <div className="flex items-center gap-3 rounded-full border border-slate-200 bg-slate-50 px-4 py-3 transition-colors focus-within:border-slate-400 dark:border-slate-700 dark:bg-slate-800/70 dark:focus-within:border-slate-500">
              <Search className="h-4 w-4 shrink-0 text-slate-400" />
              <textarea
                ref={textareaRef}
                rows={1}
                value={text}
                onChange={(e) => onTextChange(e.target.value, e.target.selectionStart ?? e.target.value.length)}
                onClick={syncSelection}
                onKeyUp={syncSelection}
                onSelect={syncSelection}
                placeholder="Search with tap, glide typing, or voice..."
                className="w-full resize-none bg-transparent text-base text-slate-900 placeholder-slate-400 outline-none dark:text-slate-100 dark:placeholder-slate-500"
              />
            </div>
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>Try gliding across letters like &ldquo;hello&rdquo;, &ldquo;time&rdquo;, or &ldquo;good&rdquo;.</span>
              {text.trim() && (
                <a
                  href={`https://www.google.com/search?q=${encodeURIComponent(text.trim())}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium underline-offset-2 hover:underline"
                  style={{ color: theme.isDark ? theme.accentSoftText : theme.accentBg }}
                >
                  Open search
                </a>
              )}
            </div>
          </div>
        ) : (
          <div
            className={`relative flex flex-col p-3.5 sm:p-4 ${
              mode === 'notes' ? 'min-h-0 flex-1' : 'shrink-0'
            }`}
          >
            <textarea
              ref={textareaRef}
              rows={mode === 'chat' ? 2 : 3}
              value={text}
              onChange={(e) => onTextChange(e.target.value, e.target.selectionStart ?? e.target.value.length)}
              onClick={syncSelection}
              onKeyUp={syncSelection}
              onSelect={syncSelection}
              placeholder={
                mode === 'chat'
                  ? 'Write a message...'
                  : 'Start typing, glide across the keys, or hold a vowel for accents...'
              }
              className={`custom-scroll w-full resize-none bg-transparent text-base leading-relaxed text-slate-900 placeholder-slate-400 outline-none dark:text-slate-100 dark:placeholder-slate-500 ${
                mode === 'notes' ? 'min-h-0 flex-1' : 'min-h-[48px]'
              }`}
            />

            {mode === 'chat' && (
              <button
                type="button"
                onClick={onSendMessage}
                disabled={!text.trim()}
                aria-label="Send message"
                className="absolute right-3 bottom-3 flex h-10 w-10 items-center justify-center rounded-full transition-transform active:scale-95 disabled:opacity-35"
                style={{
                  backgroundColor: theme.accentBg,
                  color: theme.accentText,
                }}
              >
                <Send className="h-4 w-4" />
              </button>
            )}
          </div>
        )}

        {/* Quiet unboxed metadata bar */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-slate-100 px-3.5 py-1.5 text-[11px] text-slate-500 sm:px-4 dark:border-slate-800/80 dark:text-slate-400">
          <div className="flex items-center gap-2 tabular-nums">
            <span>{wordCount} {wordCount === 1 ? 'word' : 'words'}</span>
            <span aria-hidden="true">·</span>
            <span>{charCount} {charCount === 1 ? 'char' : 'chars'}</span>
            {wpm > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>{wpm} WPM</span>
              </>
            )}
          </div>
          <span className="hidden truncate text-slate-400 sm:inline dark:text-slate-500">
            Hold vowels for accents · Drag spacebar to scrub cursor
          </span>
        </div>
      </div>
    </div>
  );
};
