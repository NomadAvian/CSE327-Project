import { useState } from "react";

export default function SavePrompt({ post, vaults, bookmarked = false, onSave, onClose }) {
  const [vaultId, setVaultId] = useState(vaults[0]?.id ?? "");

  return (
    <div className="save-prompt" role="dialog" aria-label="Save post" aria-live="polite">
      <div className="save-prompt__text">
        <p className="save-prompt__title">{bookmarked ? "Remove bookmark?" : "Save to …"}</p>
        <p className="save-prompt__hint">
          {bookmarked
            ? `Removes the saved reference to “${post.title}”.`
            : `Saves a reference to “${post.title}”.`}
        </p>
      </div>

      <label className="save-prompt__select">
        <span className="visually-hidden">Vault</span>
        <select
          value={vaultId}
          onChange={(event) => setVaultId(event.target.value)}
          disabled={bookmarked}
        >
          {vaults.map((vault) => (
            <option key={vault.id} value={vault.id}>
              {vault.name}
            </option>
          ))}
        </select>
      </label>

      <div className="save-prompt__actions">
        <button type="button" className="save-prompt__save" onClick={() => onSave(vaultId)}>
          {bookmarked ? "Remove" : "Save"}
        </button>
        <button type="button" className="save-prompt__cancel" onClick={onClose}>
          Cancel
        </button>
      </div>
    </div>
  );
}
