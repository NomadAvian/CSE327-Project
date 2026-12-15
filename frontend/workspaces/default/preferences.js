// User preferences for the workspace.
// They live in localStorage so the editor behaves the same after a reload.

export const PREFERENCES_KEY = "andesite-preferences";
export const PREFERENCES_VERSION = 2;

export const EDITOR_FONT_SIZES = [12, 13, 14, 15, 16, 17, 18, 20];

export const VIEW_MODES = [
  { id: "editor", label: "Edit" },
  { id: "split", label: "Split" },
  { id: "preview", label: "View" },
];

export const AUTOSAVE_DELAYS = [
  { value: 300, label: "0.3 s" },
  { value: 500, label: "0.5 s" },
  { value: 1000, label: "1 s" },
  { value: 2000, label: "2 s" },
];

export const DEFAULT_PREFERENCES = Object.freeze({
  version: PREFERENCES_VERSION,
  editorFontSize: 14,
  defaultViewMode: "split",
  autosaveDelay: 2000,
});

export function normalizePreferences(value = {}) {
  const source = value && typeof value === "object" && !Array.isArray(value) ? value : {};

  const editorFontSize = EDITOR_FONT_SIZES.includes(Number(source.editorFontSize))
    ? Number(source.editorFontSize)
    : DEFAULT_PREFERENCES.editorFontSize;
  const defaultViewMode = VIEW_MODES.some((mode) => mode.id === source.defaultViewMode)
    ? source.defaultViewMode
    : DEFAULT_PREFERENCES.defaultViewMode;
  const autosaveDelay = AUTOSAVE_DELAYS.some((delay) => delay.value === Number(source.autosaveDelay))
    ? Number(source.autosaveDelay)
    : DEFAULT_PREFERENCES.autosaveDelay;

  return { version: PREFERENCES_VERSION, editorFontSize, defaultViewMode, autosaveDelay };
}

export function readPreferences(storage = window.localStorage) {
  try {
    const saved = JSON.parse(storage.getItem(PREFERENCES_KEY));
    const source = saved && typeof saved === "object" && !Array.isArray(saved)
      ? { ...saved }
      : {};

    // Version 1 shipped with a 0.5 s autosave default. Treat that value as the
    // old default (not an explicit choice) and move existing installs to 2 s.
    if (Number(source.version ?? 1) < PREFERENCES_VERSION && Number(source.autosaveDelay) === 500) {
      source.autosaveDelay = DEFAULT_PREFERENCES.autosaveDelay;
    }

    return normalizePreferences(source);
  } catch {
    return { ...DEFAULT_PREFERENCES };
  }
}

export function writePreferences(preferences, storage = window.localStorage) {
  try {
    storage.setItem(PREFERENCES_KEY, JSON.stringify(normalizePreferences(preferences)));
  } catch {
    // Storage can be unavailable (private mode, quota). Preferences still
    // apply for this session because they are kept in React state.
  }
}
