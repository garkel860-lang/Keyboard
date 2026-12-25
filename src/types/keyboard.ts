export type LayoutId = 'nuer' | 'qwerty' | 'azerty' | 'dvorak' | 'colemak';

export type KeyboardLayer = 'letters' | 'symbols1' | 'symbols2';

export type ShiftState = 'off' | 'shift' | 'caps';

export type OneHandedMode = 'off' | 'left' | 'right';

export type KeyboardHeight = 'short' | 'normal' | 'tall' | 'extra';

export type ComposeMode = 'notes' | 'chat' | 'search';

export type SidebarTab = 'themes' | 'clipboard' | 'shortcuts' | 'settings';

export type KeyboardOverlay = 'none' | 'emoji' | 'clipboard' | 'format';

export interface KeyboardTheme {
  id: string;
  name: string;
  description: string;
  isDark: boolean;
  boardBg: string;
  toolbarBg: string;
  keyBg: string;
  keyBgActive: string;
  keyText: string;
  keyHintText: string;
  keyBorder: string;
  fnKeyBg: string;
  fnKeyText: string;
  accentBg: string;
  accentText: string;
  accentSoftBg: string;
  accentSoftText: string;
  popupBg: string;
  popupText: string;
  glideTrail: string;
  divider: string;
}

export interface KeyboardSettings {
  themeId: string;
  layoutId: LayoutId;
  showNumberRow: boolean;
  showKeyBorders: boolean;
  showPopupPreview: boolean;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  autoCapitalize: boolean;
  doubleSpacePeriod: boolean;
  glideTyping: boolean;
  showSuggestions: boolean;
  oneHandedMode: OneHandedMode;
  height: KeyboardHeight;
  phonePreview: boolean;
  syncPhysicalKeyboard: boolean;
}

export interface ClipboardItem {
  id: string;
  text: string;
  pinned: boolean;
  createdAt: number;
}

export interface TextShortcut {
  id: string;
  shortcut: string;
  phrase: string;
}

export interface ChatMessage {
  id: string;
  text: string;
  sender: 'me' | 'other';
  timestamp: number;
}

export interface Point {
  x: number;
  y: number;
}

export interface KeyRect {
  key: string;
  x: number;
  y: number;
  w: number;
  h: number;
  cx: number;
  cy: number;
}
