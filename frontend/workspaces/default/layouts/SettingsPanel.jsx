import { useEffect } from "react";
import {
  AUTOSAVE_DELAYS,
  EDITOR_FONT_SIZES,
  VIEW_MODES,
} from "../preferences.js";

// Modal panel opened from the settings button in the sidebar.
export default function SettingsPanel({
  open,
  onClose,
  user,
  preferences,
  onChangePreference,
}) {
  useEffect(() => {
    if (!open) return undefined;

    function handleKey(event) {
      if (event.key === "Escape") onClose();
    }

    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="settings-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="settings-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
      >
        <header className="settings-header">
          <h2 id="settings-title">Settings</h2>
          <button
            type="button"
            className="settings-close"
            aria-label="Close settings"
            title="Close settings"
            onClick={onClose}
          >
            ×
          </button>
        </header>

        <div className="settings-body">
          <section className="settings-section" aria-labelledby="settings-account">
            <h3 id="settings-account">Account</h3>
            <dl className="settings-account">
              <div>
                <dt>Username</dt>
                <dd>{user?.username ?? "Loading…"}</dd>
              </div>
              <div>
                <dt>Email</dt>
                <dd>{user?.email ?? "Loading…"}</dd>
              </div>
            </dl>
          </section>

          <section className="settings-section" aria-labelledby="settings-editor">
            <h3 id="settings-editor">Editor</h3>

            <label className="settings-field" htmlFor="settings-font-size">
              <span>Font size</span>
              <select
                id="settings-font-size"
                value={preferences.editorFontSize}
                onChange={(event) => onChangePreference({ editorFontSize: Number(event.target.value) })}
              >
                {EDITOR_FONT_SIZES.map((size) => (
                  <option key={size} value={size}>{size}px</option>
                ))}
              </select>
            </label>

            <div className="settings-field">
              <span id="settings-view-mode-label">Default view</span>
              <div
                className="settings-mode-group"
                role="group"
                aria-labelledby="settings-view-mode-label"
              >
                {VIEW_MODES.map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    className={preferences.defaultViewMode === mode.id ? "is-active" : ""}
                    aria-pressed={preferences.defaultViewMode === mode.id}
                    onClick={() => onChangePreference({ defaultViewMode: mode.id })}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            </div>

            <p
              className="settings-preview"
              style={{ fontSize: `${preferences.editorFontSize}px` }}
            >
              The quick brown fox jumps over the lazy dog.
            </p>
          </section>

          <section className="settings-section" aria-labelledby="settings-autosave">
            <h3 id="settings-autosave">Autosave</h3>
            <label className="settings-field" htmlFor="settings-autosave-delay">
              <span>Delay</span>
              <select
                id="settings-autosave-delay"
                value={preferences.autosaveDelay}
                onChange={(event) => onChangePreference({ autosaveDelay: Number(event.target.value) })}
              >
                {AUTOSAVE_DELAYS.map((delay) => (
                  <option key={delay.value} value={delay.value}>{delay.label}</option>
                ))}
              </select>
            </label>
            <p className="settings-hint">
              How long to wait after you stop typing before a note is saved.
            </p>
          </section>
        </div>

        <footer className="settings-footer">
          <button type="button" className="settings-done" onClick={onClose}>Done</button>
        </footer>
      </section>
    </div>
  );
}
