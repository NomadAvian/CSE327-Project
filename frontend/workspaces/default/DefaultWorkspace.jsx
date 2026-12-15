// driver file
import { useEffect, useState } from "react";
import useWorkspace from "./useWorkspace.js";
import { normalizePreferences, readPreferences, writePreferences } from "./preferences.js";
import ContextMenu from "./layouts/ContextMenu.jsx";
import DeleteNotePrompt from "./layouts/DeleteNotePrompt.jsx";
import EditorLayout from "./layouts/EditorLayout.jsx";
import PublishPrompt from "./layouts/PublishPrompt.jsx";
import SettingsPanel from "./layouts/SettingsPanel.jsx";
import SidebarLayout from "./layouts/SidebarLayout.jsx";
import SearchModal from "./layouts/SearchModal.jsx";
import "./layouts/SearchModal.css";
import "./layouts/DefaultLayout.css";
import NotificationCenter from '../../components/NotificationCenter.jsx';

const MIN_SIDEBAR_WIDTH = 180;
const MAX_SIDEBAR_WIDTH = 480;

// read the data from useWorkspace
// renders editor, sidebar, context menu
export default function DefaultWorkspace() {
  const [preferences, setPreferences] = useState(readPreferences);
  const workspace = useWorkspace({ autosaveDelay: preferences.autosaveDelay });

  const [sidebarWidth, setSidebarWidth] = useState(230);
  const [contextMenu, setContextMenu] = useState(null);
  const [vaultMenuOpen, setVaultMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [publishTarget, setPublishTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    writePreferences(preferences);
  }, [preferences]);

  function changePreference(patch) {
    setPreferences((current) => normalizePreferences({ ...current, ...patch }));
  }

  // current note open in the editor?
  const activeNote = workspace.notes.find((note) => note.id === workspace.activeNoteId) ?? null;

  // which notes are open as buffers/tabs?
  const openNotes = workspace.openNoteIds
    .map((id) => workspace.notes.find((note) => note.id === id))
    .filter(Boolean);

  // every tag already used in the vault, used as autocomplete suggestions
  const tagSuggestions = [...new Set(
    workspace.notes
      .filter((note) => note.folder_kind !== "trash")
      .flatMap((note) => (Array.isArray(note.tags) ? note.tags : [])),
  )].sort((left, right) => left.localeCompare(right));

  // edge case: note in the trash cannot be edited
  const canEdit = activeNote !== null && activeNote.folder_kind !== "trash";

  function closeMenus() {
    setContextMenu(null);
    setVaultMenuOpen(false);
  }

  // sidebar resizing
  function startResize(event) {
    event.preventDefault();
    const startX = event.clientX;
    const startWidth = sidebarWidth;

    function onMove(moveEvent) {
      const next = startWidth + moveEvent.clientX - startX;
      setSidebarWidth(Math.max(MIN_SIDEBAR_WIDTH, Math.min(MAX_SIDEBAR_WIDTH, next)));
    }

    function onStop() {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onStop);
    }

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onStop);
  }

  // right click menu
  function openContextMenu(event, target) {
    event.preventDefault();
    event.stopPropagation();
    setContextMenu({ ...target, x: event.clientX, y: event.clientY });
  }

  // A public note needs a typed confirmation before it is trashed or deleted,
  // because the same action takes its post off the blog feed.
  function requestDelete(note) {
    if (note.blog_post_status === "published") {
      setDeleteTarget(note);
      return;
    }
    workspace.deleteNote(note);
  }

  function menuActions() {
    if (!contextMenu) return [];

    if (contextMenu.kind === "folder") {
      const folder = workspace.folders.find((item) => item.id === contextMenu.id);
      if (!folder) return [];
      if (folder.kind === "trash") {
        return [
          { label: "Clear Trash", run: () => workspace.clearTrash(), danger: true },
        ];
      }
      return [
        { label: "New note", run: () => workspace.createNote(folder.id) },
        { label: "New subfolder", run: () => workspace.createFolder(folder.id) },
        { label: "Rename folder", run: () => workspace.renameFolder(folder) },
        { label: "Delete empty folder", run: () => workspace.deleteFolder(folder), danger: true },
      ];
    }

    if (contextMenu.kind === "note") {
      const note = workspace.notes.find((item) => item.id === contextMenu.id);
      if (!note) return [];
      if (note.folder_kind === "trash") {
        return [
          { label: "Restore note", run: () => workspace.moveNote(note, workspace.rootFolderId) },
          { label: "Delete permanently", run: () => requestDelete(note), danger: true },
        ];
      }
      return [
        { label: "New note", run: () => workspace.createNote(note.folderId) },
        { label: "New folder", run: () => workspace.createFolder(note.folderId) },
        { label: "Move to folder", run: () => workspace.moveNoteToFolder(note) },
        { label: "Rename note", run: () => workspace.renameNote(note) },
        { label: "Move to Trash", run: () => requestDelete(note), danger: true },
      ];
    }

    return [
      { label: "New note", run: () => workspace.createNote(workspace.rootFolderId) },
      { label: "New folder", run: () => workspace.createFolder(workspace.rootFolderId) },
    ];
  }

  return (
    <div
      className="app-shell"
      style={{ "--sidebar-width": `${sidebarWidth}px` }}
      onClick={closeMenus}
      onKeyDown={(event) => { if (event.key === "Escape") setContextMenu(null); }}
    >
      <NotificationCenter />
      
      <SidebarLayout
        vaultName={workspace.vaultName}
        vaults={workspace.vaults}
        activeVaultId={workspace.vaultId}
        vaultMenuOpen={vaultMenuOpen}
        onToggleVaultMenu={() => setVaultMenuOpen((open) => !open)}
        onSelectVault={(id) => {
          setVaultMenuOpen(false);
          workspace.switchVault(id);
        }}
        onCreateVault={() => {
          setVaultMenuOpen(false);
          workspace.createVault();
        }}
        onRenameVault={() => {
          setVaultMenuOpen(false);
          workspace.renameVault();
        }}
        onDeleteVault={() => {
          setVaultMenuOpen(false);
          workspace.deleteVault();
        }}
        notes={workspace.notes}
        folders={workspace.folders}
        rootFolderId={workspace.rootFolderId}
        activeNoteId={workspace.activeNoteId}
        onOpenNote={workspace.openNote}
        onOpenContextMenu={openContextMenu}
        onCreateNote={() => workspace.createNote(workspace.rootFolderId)}
        onOpenBlog={() => window.location.assign("/blog")}
        onOpenProfile={() => window.location.assign("/profile")}
        onOpenSettings={() => setSettingsOpen(true)}
        loading={workspace.loading}
        error={workspace.error}
        sidebarWidth={sidebarWidth}
        minSidebarWidth={MIN_SIDEBAR_WIDTH}
        maxSidebarWidth={MAX_SIDEBAR_WIDTH}
        onStartResize={startResize}
        onOpenSearch={() => setSearchOpen(true)}
      />
      {searchOpen && (
        <SearchModal
          vaultId={workspace.vaultId}
          folders={workspace.folders}
          onClose={() => setSearchOpen(false)}
          onOpenNote={workspace.openNote}
        />
      )}

      <EditorLayout
        openNotes={openNotes}
        activeNote={activeNote}
        activeNoteId={workspace.activeNoteId}
        canEdit={canEdit}
        onOpenNote={workspace.openNote}
        onCloseTab={workspace.closeTab}
        onCreateNote={() => workspace.createNote(workspace.rootFolderId)}
        onChangeContent={workspace.updateNoteContent}
        onChangeTags={workspace.updateNoteTags}
        tagSuggestions={tagSuggestions}
        onPublishNote={setPublishTarget}
        onUnpublishNote={workspace.unpublishNoteFromBlog}
        onRemoveBookmarkNote={workspace.removeBookmarkedNote}
        unsavedNoteIds={workspace.unsavedNoteIds}
        defaultViewMode={preferences.defaultViewMode}
        editorFontSize={preferences.editorFontSize}
      />

      <ContextMenu
        contextMenu={contextMenu}
        actions={menuActions()}
        onClose={() => setContextMenu(null)}
      />

      <SettingsPanel
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        preferences={preferences}
        onChangePreference={changePreference}
      />

      <PublishPrompt
        note={publishTarget}
        onClose={() => setPublishTarget(null)}
        onPublish={(category) => workspace.publishNoteToBlog(publishTarget, category)}
      />

      <DeleteNotePrompt
        note={deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => workspace.deleteNote(deleteTarget, { confirmed: true })}
      />
    </div>
  );
}