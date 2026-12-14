import { useState } from "react";
import globeIcon from "../../../assets/icons/globe.svg";
import profileIcon from "../../../assets/icons/profile.svg";
import settingsIcon from "../../../assets/icons/settings.svg";
import folderIcon from "../../../assets/icons/folder.svg";
import noteIcon from "../../../assets/icons/note.svg";
import plusIcon from "../../../assets/icons/plus.svg";
import chevronIcon from "../../../assets/icons/chevron.svg";
import pencilIcon from "../../../assets/icons/pencil.svg";
import searchIcon from "../../../assets/icons/search.svg";
import trashIcon from "../../../assets/icons/trash.svg";

const icons = {
  globe: globeIcon,
  profile: profileIcon,
  settings: settingsIcon,
  folder: folderIcon,
  note: noteIcon,
  plus: plusIcon,
  chevron: chevronIcon,
  pencil: pencilIcon,
  search: searchIcon,
  trash: trashIcon,
};

function Icon({ name }) {
  return <img className="workspace-icon" src={icons[name]} alt="" aria-hidden="true" />;
}

// left sidebar: vault name, note tree, and resize handle
// shows the notes and folders it receives
export default function SidebarLayout({
  vaultName,
  vaults,
  activeVaultId,
  vaultMenuOpen,
  onToggleVaultMenu,
  onSelectVault,
  onCreateVault,
  onRenameVault,
  onDeleteVault,
  notes,
  folders,
  rootFolderId,
  activeNoteId,
  onOpenNote,
  onOpenContextMenu,
  onCreateNote,
  onOpenBlog,
  onOpenProfile,
  onOpenSearch,
  onOpenSettings,
  loading,
  error,
  sidebarWidth,
  minSidebarWidth,
  maxSidebarWidth,
  onStartResize,
}) {

  // collapsed folder tracker
  const [closedFolderIds, setClosedFolderIds] = useState([]);

  function toggleFolder(folderId) {
    setClosedFolderIds((current) => current.includes(folderId)
      ? current.filter((id) => id !== folderId)
      : [...current, folderId]);
  }

// group folders by kind
  const rootNotes = notes.filter((note) => note.folder_kind === "root");
  const rootFolders = folders.filter((folder) => folder.kind === "normal" && folder.parentFolderId === rootFolderId);
  const trashFolders = folders.filter((folder) => folder.kind === "trash");

  function renderNote(note, nested) {
    return (
      <button
        className={`tree-row note-row${nested ? " nested-note" : ""}${activeNoteId === note.id ? " is-active" : ""}`}
        type="button"
        key={note.id}
        aria-current={activeNoteId === note.id ? "page" : undefined}
        onClick={() => onOpenNote(note.id)}
        onContextMenu={(event) => onOpenContextMenu(event, { kind: "note", id: note.id })}
      >
        <Icon name="note" />
        <span>{note.title}</span>
      </button>
    );
  }

  function renderFolder(folder, depth = 0) {
    const closed = closedFolderIds.includes(folder.id);
    const childFolders = folders.filter((item) => item.parentFolderId === folder.id);
    const folderNotes = notes.filter((note) => note.folderId === folder.id);

    return (
      <div className="folder-group" key={folder.id} style={{ marginLeft: depth * 12 }}>
        <div
          className="tree-row folder-row"
          onContextMenu={(event) => onOpenContextMenu(event, { kind: "folder", id: folder.id })}
        >
          <button
            type="button"
            className={`folder-toggle${closed ? " is-collapsed" : ""}`}
            aria-label={`${closed ? "Expand" : "Collapse"} ${folder.name}`}
            aria-expanded={!closed}
            onClick={() => toggleFolder(folder.id)}
          >
            <Icon name="chevron" />
          </button>
          <Icon name="folder" />
          <button
            type="button"
            className="tree-label"
            onClick={() => toggleFolder(folder.id)}
            onContextMenu={(event) => onOpenContextMenu(event, { kind: "folder", id: folder.id })}
          >
            {folder.name}
          </button>
        </div>

        {!closed && (
          <>
            {childFolders.map((child) => renderFolder(child, depth + 1))}
            {folderNotes.map((note) => renderNote(note, true))}
          </>
        )}
      </div>
    );
  }

  return (
    <>
      <aside
        className="sidebar"
        aria-label="Notes and folders"
        onContextMenu={(event) => onOpenContextMenu(event, { kind: "root" })}
      >
        <div className="vault-controls" onClick={(event) => event.stopPropagation()}>
          <button
            type="button"
            className="vault-switch"
            aria-haspopup="menu"
            aria-expanded={vaultMenuOpen}
            onClick={onToggleVaultMenu}
          >
            <span>{vaultName}</span>
            <Icon name="chevron" />
          </button>
          <button
            type="button"
            className="workspace-icon-button"
            aria-label="Remote note and blog explorer"
            title="Remote note and blog explorer"
            onClick={onOpenBlog}
          >
            <Icon name="globe" />
          </button>
          {vaultMenuOpen && (
            <div className="vault-menu" role="menu" aria-label="Vaults">
              <p className="vault-menu-title">Vaults</p>
              {vaults.map((vault) => {
                const current = String(vault.id) === String(activeVaultId);
                return (
                  <button
                    key={vault.id}
                    type="button"
                    role="menuitemradio"
                    aria-checked={current}
                    className={`vault-menu-item${current ? " is-current" : ""}`}
                    onClick={() => onSelectVault(vault.id)}
                  >
                    <span className="vault-menu-name">{vault.name}</span>
                    {current && <span className="vault-menu-tag">Current</span>}
                  </button>
                );
              })}
              <div className="vault-menu-divider" role="separator" />
              <button type="button" role="menuitem" className="vault-menu-create" onClick={onCreateVault}>
                <Icon name="plus" />
                <span>Create Vault</span>
              </button>
              <button type="button" role="menuitem" className="vault-menu-rename" onClick={onRenameVault}>
                <Icon name="pencil" />
                <span>Rename Vault</span>
              </button>
              <div className="vault-menu-divider" role="separator" />
              <button type="button" role="menuitem" className="vault-menu-delete" onClick={onDeleteVault}>
                <Icon name="trash" />
                <span>Delete Vault</span>
              </button>
            </div>
          )}
        </div>

        <div className="sidebar-list">
          <div className="sidebar-list-heading">
            <div className="sidebar-search">
              <button
                type="button"
                className="sidebar-search-trigger"
                onClick={onOpenSearch}
              >
                <Icon name="search" />
                <span>Search notes...</span>
              </button>
              <button
                type="button"
                className="sidebar-search-add"
                aria-label="New note"
                title="New note"
                onClick={onCreateNote}
              >
                <Icon name="plus" />
              </button>
            </div>
          </div>

          <nav className="note-tree" aria-label="Notes">
            {rootNotes.map((note) => renderNote(note, false))}
            {rootFolders.map((folder) => renderFolder(folder))}
            {trashFolders.map((folder) => renderFolder(folder))}
          </nav>
        </div>

        <div className="sidebar-footer">
          <button type="button" className="workspace-icon-button" aria-label="Profile" title="Profile" onClick={onOpenProfile}>
            <Icon name="profile" />
          </button>
          <button
            type="button"
            className="workspace-icon-button"
            aria-label="Settings"
            title="Settings"
            onClick={onOpenSettings}
          >
            <Icon name="settings" />
          </button>
        </div>

        {loading && <p className="workspace-notice" role="status">Loading notes…</p>}
        {error && <p className="workspace-notice" role="status">{error}</p>}
      </aside>

      <div
        className="sidebar-resizer"
        role="separator"
        aria-label="Resize notes sidebar"
        aria-orientation="vertical"
        aria-valuemin={minSidebarWidth}
        aria-valuemax={maxSidebarWidth}
        aria-valuenow={sidebarWidth}
        onPointerDown={onStartResize}
      />
    </>
  );
}
