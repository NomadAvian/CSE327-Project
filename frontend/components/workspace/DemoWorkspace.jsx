import { useEffect, useRef, useState } from "react";
import CodeEditor from "../editor/editor.jsx";
import {
  createNote as createNoteRecord,
  deleteNote as deleteNoteRecord,
  getCurrentUser,
  listNotes,
  logOut,
  updateNote as updateNoteRecord,
} from "../../api.js";
import "./Workspace.css";
import globeIcon from "../../assets/icons/globe.svg";
import profileIcon from "../../assets/icons/profile.svg";
import settingsIcon from "../../assets/icons/settings.svg";
import folderIcon from "../../assets/icons/folder.svg";
import noteIcon from "../../assets/icons/note.svg";
import plusIcon from "../../assets/icons/plus.svg";
import chevronIcon from "../../assets/icons/chevron.svg";

const STORAGE_KEY = "andesite-demo-workspace";
const MIN_SIDEBAR_WIDTH = 180;
const MAX_SIDEBAR_WIDTH = 480;

function clampSidebarWidth(width) {
  return Math.min(MAX_SIDEBAR_WIDTH, Math.max(MIN_SIDEBAR_WIDTH, width));
}

function loadWorkspace(key = STORAGE_KEY) {
  try {
    const stored = JSON.parse(localStorage.getItem(key) ?? "null");
    if (stored && Array.isArray(stored.folders) && Array.isArray(stored.notes)) {
      const folders = stored.folders.filter(
        (folder) => folder && typeof folder.id === "string" && typeof folder.name === "string",
      );
      const folderIds = new Set(folders.map((folder) => folder.id));
      const notes = stored.notes
        .filter((note) => note && typeof note.id === "string")
        .filter((note) => note.folderId == null || folderIds.has(note.folderId))
        .map((note) => ({ ...note, folderId: note.folderId ?? null }));
      const noteIds = new Set(notes.map((note) => note.id));
      const openNoteIds = Array.isArray(stored.openNoteIds)
        ? [...new Set(stored.openNoteIds.filter((id) => noteIds.has(id)))]
        : notes.slice(0, 1).map((note) => note.id);
      return {
        folders,
        notes,
        openNoteIds,
        activeNoteId: openNoteIds.includes(stored.activeNoteId)
          ? stored.activeNoteId
          : openNoteIds[0] ?? null,
      };
    }
  } catch {
    // Ignore invalid browser state and start with an empty workspace.
  }
  return { folders: [], notes: [], openNoteIds: [], activeNoteId: null };
}

function hasSavedWorkspace(key) {
  try {
    return localStorage.getItem(key) !== null;
  } catch {
    return false;
  }
}

function removeNotes(workspace, removedIds) {
  const notes = workspace.notes.filter((note) => !removedIds.has(note.id));
  const openNoteIds = workspace.openNoteIds.filter((id) => !removedIds.has(id));
  const activeNoteId = removedIds.has(workspace.activeNoteId)
    ? openNoteIds[openNoteIds.length - 1] ?? null
    : workspace.activeNoteId;
  return { ...workspace, notes, openNoteIds, activeNoteId };
}

const icons = {
  globe: globeIcon,
  profile: profileIcon,
  settings: settingsIcon,
  folder: folderIcon,
  note: noteIcon,
  plus: plusIcon,
  chevron: chevronIcon,
};

function Icon({ name }) {
  return <img className="workspace-icon" src={icons[name]} alt="" aria-hidden="true" />;
}

export default function DemoWorkspace() {
  const [workspace, setWorkspace] = useState(loadWorkspace);
  const [storageKey, setStorageKey] = useState(null);
  const [sidebarWidth, setSidebarWidth] = useState(230);
  const [collapsedFolderIds, setCollapsedFolderIds] = useState([]);
  const [contextMenu, setContextMenu] = useState(null);
  const [vaultMenuOpen, setVaultMenuOpen] = useState(false);
  const [storageError, setStorageError] = useState("");
  const resizeStart = useRef(null);
  const saveTimers = useRef(new Map());
  const [authChecking, setAuthChecking] = useState(true);

  useEffect(() => {
    let active = true;
    getCurrentUser()
      .then(async ({ user }) => {
        if (!active) return;
        const key = `${STORAGE_KEY}:${user.id}`;
        const importingLegacy = !hasSavedWorkspace(key) && hasSavedWorkspace(STORAGE_KEY);
        const saved = loadWorkspace(importingLegacy ? STORAGE_KEY : key);
        const rows = await listNotes();
        if (!active) return;
        const databaseIds = new Set(rows.map((note) => String(note.id)));
        for (const localNote of saved.notes) {
          if (databaseIds.has(localNote.id) || typeof localNote.title !== "string" || typeof localNote.content !== "string") continue;
          const created = await createNoteRecord({
            title: localNote.title,
            content: localNote.content,
            format: localNote.format ?? "markdown",
            tags: Array.isArray(localNote.tags) ? localNote.tags : [],
          });
          rows.push(created);
        }
        if (!active) return;
        if (importingLegacy) {
          try { localStorage.removeItem(STORAGE_KEY); } catch {}
        }
        const metadata = new Map(saved.notes.map((note) => [note.id, note]));
        const notes = rows.map((note) => {
          const id = String(note.id);
          return { ...note, id, folderId: metadata.get(id)?.folderId ?? null };
        });
        const noteIds = new Set(notes.map((note) => note.id));
        const openNoteIds = saved.openNoteIds.filter((id) => noteIds.has(id));
        const activeNoteId = noteIds.has(saved.activeNoteId)
          ? saved.activeNoteId
          : openNoteIds[0] ?? notes[0]?.id ?? null;
        setWorkspace({
          ...saved,
          notes,
          openNoteIds: activeNoteId
            ? [...new Set([...openNoteIds, activeNoteId])]
            : [],
          activeNoteId,
        });
        setStorageKey(key);
        setStorageError("");
        setAuthChecking(false);
      })
      .catch((error) => {
        if (error.status === 401) {
          window.location.replace("/login");
          return;
        }
        setStorageError(error.message);
        if (active) {
          setWorkspace({ folders: [], notes: [], openNoteIds: [], activeNoteId: null });
          setAuthChecking(false);
        }
      });
    return () => { active = false; };
  }, []);

  useEffect(() => () => {
    for (const [id, pending] of saveTimers.current) {
      window.clearTimeout(pending.timer);
      updateNoteRecord(id, { content: pending.content }).catch(() => {});
    }
  }, []);


  useEffect(() => {
    if (!storageKey) return;
    try {
      const metadata = {
        ...workspace,
        notes: workspace.notes.map(({ id, folderId }) => ({ id, folderId })),
      };
      localStorage.setItem(storageKey, JSON.stringify(metadata));
    } catch {
      setStorageError("Changes could not be saved in this browser.");
    }
  }, [workspace, storageKey]);

  const shownNotes = authChecking ? [] : workspace.notes;
  const activeNote = shownNotes.find((note) => note.id === workspace.activeNoteId);
  const openNotes = workspace.openNoteIds
    .map((id) => shownNotes.find((note) => note.id === id))
    .filter(Boolean);
  const rootNotes = shownNotes.filter((note) => note.folderId === null);

  function startResize(event) {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    resizeStart.current = { x: event.clientX, width: sidebarWidth };
  }

  function resizeSidebar(event) {
    if (!resizeStart.current) return;
    setSidebarWidth(clampSidebarWidth(
      resizeStart.current.width + event.clientX - resizeStart.current.x,
    ));
  }

  function stopResize() {
    resizeStart.current = null;
  }

  function resizeWithKeyboard(event) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    setSidebarWidth((width) => clampSidebarWidth(width + (event.key === "ArrowRight" ? 16 : -16)));
  }

  function openContextMenu(event, target) {
    event.preventDefault();
    event.stopPropagation();
    const menuHeight = target.kind === "root" ? 96 : 176;
    setContextMenu({
      ...target,
      x: Math.max(8, Math.min(event.clientX, window.innerWidth - 200)),
      y: Math.max(8, Math.min(event.clientY, window.innerHeight - menuHeight)),
    });
  }

  function openNote(noteId) {
    setWorkspace((current) => {
      if (!current.notes.some((note) => note.id === noteId)) return current;
      const openNoteIds = current.openNoteIds.includes(noteId)
        ? current.openNoteIds
        : [...current.openNoteIds, noteId];
      return { ...current, openNoteIds, activeNoteId: noteId };
    });
  }

  function closeTab(noteId) {
    setWorkspace((current) => {
      const openNoteIds = current.openNoteIds.filter((id) => id !== noteId);
      const activeNoteId = current.activeNoteId === noteId
        ? openNoteIds[openNoteIds.length - 1] ?? null
        : current.activeNoteId;
      return { ...current, openNoteIds, activeNoteId };
    });
  }

  async function createNote(folderId = null) {
    const title = window.prompt("New note name", "Untitled")?.trim();
    if (!title) return;
    try {
      const created = await createNoteRecord({ title, content: `# ${title}` });
      const note = { ...created, id: String(created.id), folderId };
      setWorkspace((current) => ({
        ...current,
        notes: [...current.notes, note],
        openNoteIds: [...current.openNoteIds, note.id],
        activeNoteId: note.id,
      }));
    } catch (error) {
      setStorageError(error.message);
    }
  }

  function createFolder() {
    const name = window.prompt("New folder name", "Untitled folder")?.trim();
    if (!name) return;
    setWorkspace((current) => ({
      ...current,
      folders: [...current.folders, { id: crypto.randomUUID(), name }],
    }));
  }

  async function renameNote(note) {
    const title = window.prompt("Rename note", note.title)?.trim();
    if (!title) return;
    try {
      await updateNoteRecord(note.id, { title });
      setWorkspace((current) => ({
        ...current,
        notes: current.notes.map((item) => item.id === note.id ? { ...item, title } : item),
      }));
    } catch (error) {
      setStorageError(error.message);
    }
  }

  function renameFolder(folder) {
    const name = window.prompt("Rename folder", folder.name)?.trim();
    if (!name) return;
    setWorkspace((current) => ({
      ...current,
      folders: current.folders.map((item) => item.id === folder.id ? { ...item, name } : item),
    }));
  }

  function cancelNoteSave(noteId) {
    const pending = saveTimers.current.get(noteId);
    if (!pending) return;
    window.clearTimeout(pending.timer);
    saveTimers.current.delete(noteId);
  }

  async function deleteNote(note) {
    if (!window.confirm(`Delete note “${note.title}”?`)) return;
    cancelNoteSave(note.id);
    try {
      await deleteNoteRecord(note.id);
      setWorkspace((current) => removeNotes(current, new Set([note.id])));
    } catch (error) {
      setStorageError(error.message);
    }
  }

  async function deleteFolder(folder) {
    const childIds = workspace.notes
      .filter((note) => note.folderId === folder.id)
      .map((note) => note.id);
    if (!window.confirm(`Delete folder “${folder.name}” and its notes?`)) return;
    childIds.forEach(cancelNoteSave);
    try {
      await Promise.all(childIds.map((id) => deleteNoteRecord(id)));
      setWorkspace((current) => ({
        ...removeNotes(current, new Set(childIds)),
        folders: current.folders.filter((item) => item.id !== folder.id),
      }));
      setCollapsedFolderIds((current) => current.filter((id) => id !== folder.id));
    } catch (error) {
      setStorageError(error.message);
    }
  }

  function updateNoteContent(noteId, content) {
    setWorkspace((current) => ({
      ...current,
      notes: current.notes.map((note) => note.id === noteId ? { ...note, content } : note),
    }));
    cancelNoteSave(noteId);
    const timer = window.setTimeout(() => {
      saveTimers.current.delete(noteId);
      updateNoteRecord(noteId, { content }).catch((error) => setStorageError(error.message));
    }, 400);
    saveTimers.current.set(noteId, { timer, content });
  }

  async function signOut() {
    try {
      const pending = [...saveTimers.current.entries()];
      pending.forEach(([id, item]) => {
        window.clearTimeout(item.timer);
        saveTimers.current.delete(id);
      });
      await Promise.all(pending.map(([id, item]) => updateNoteRecord(id, { content: item.content })));
      await logOut();
      window.location.replace("/login");
    } catch (error) {
      setStorageError(error.message);
    }
  }

  function toggleFolder(folderId) {
    setCollapsedFolderIds((current) => current.includes(folderId)
      ? current.filter((id) => id !== folderId)
      : [...current, folderId]);
  }


  function menuActions() {
    if (!contextMenu) return [];
    if (contextMenu.kind === "folder") {
      const folder = workspace.folders.find((item) => item.id === contextMenu.id);
      return folder ? [
        { label: "New note", run: () => createNote(folder.id) },
        { label: "Rename folder", run: () => renameFolder(folder) },
        { label: "Delete folder", run: () => deleteFolder(folder), danger: true },
      ] : [];
    }
    if (contextMenu.kind === "note") {
      const note = workspace.notes.find((item) => item.id === contextMenu.id);
      return note ? [
        { label: "New note", run: () => createNote(note.folderId) },
        { label: "New folder", run: createFolder },
        { label: "Rename note", run: () => renameNote(note) },
        { label: "Delete note", run: () => deleteNote(note), danger: true },
      ] : [];
    }
    return [
      { label: "New note", run: () => createNote() },
      { label: "New folder", run: createFolder },
    ];
  }

  const actions = menuActions();

  return (
    <div
      className="app-shell"
      style={{ "--sidebar-width": `${sidebarWidth}px` }}
      onClick={() => { setContextMenu(null); setVaultMenuOpen(false); }}
      onKeyDown={(event) => { if (event.key === "Escape") setContextMenu(null); }}
    >
      <aside
        className="sidebar"
        aria-label="Notes and folders"
        onContextMenu={(event) => openContextMenu(event, { kind: "root" })}
      >
        <div className="vault-controls" onClick={(event) => event.stopPropagation()}>
          <button
            type="button"
            className="vault-switch"
            aria-haspopup="menu"
            aria-expanded={vaultMenuOpen}
            onClick={() => setVaultMenuOpen((open) => !open)}
          >
            <span>Demo Vault</span>
            <Icon name="chevron" />
          </button>
          <button
            type="button"
            className="workspace-icon-button"
            aria-label="Remote note and blog explorer"
            title="Remote note and blog explorer"
          >
            <Icon name="globe" />
          </button>
          {vaultMenuOpen && (
            <div className="vault-menu" role="menu" aria-label="Vaults">
              <p className="vault-menu-title">Vaults</p>
              <button type="button" role="menuitem" className="vault-menu-current" disabled>Demo Vault · Current</button>
              <button type="button" role="menuitem" disabled>Connect another vault later</button>
            </div>
          )}
        </div>

        <div className="sidebar-list">
          <div className="sidebar-list-heading">
            <h2>Notes</h2>
            <button type="button" className="workspace-icon-button" aria-label="New note" title="New note" onClick={() => createNote()}>
              <Icon name="plus" />
            </button>
          </div>
          <nav className="note-tree" aria-label="Notes">
            {rootNotes.map((note) => (
              <button
                className={`tree-row note-row${workspace.activeNoteId === note.id ? " is-active" : ""}`}
                type="button"
                key={note.id}
                aria-current={workspace.activeNoteId === note.id ? "page" : undefined}
                onClick={() => openNote(note.id)}
                onContextMenu={(event) => openContextMenu(event, { kind: "note", id: note.id })}
              >
                <Icon name="note" />
                <span>{note.title}</span>
              </button>
            ))}
            {workspace.folders.map((folder) => {
              const collapsed = collapsedFolderIds.includes(folder.id);
              return (
                <div className="folder-group" key={folder.id}>
                  <div
                    className="tree-row folder-row"
                    onContextMenu={(event) => openContextMenu(event, { kind: "folder", id: folder.id })}
                  >
                    <button type="button" className={`folder-toggle${collapsed ? " is-collapsed" : ""}`} aria-label={`${collapsed ? "Expand" : "Collapse"} ${folder.name}`} aria-expanded={!collapsed} onClick={() => toggleFolder(folder.id)}>
                      <Icon name="chevron" />
                    </button>
                    <Icon name="folder" />
                    <button type="button" className="tree-label" onClick={() => toggleFolder(folder.id)} onContextMenu={(event) => openContextMenu(event, { kind: "folder", id: folder.id })}>{folder.name}</button>
                  </div>
                  {!collapsed && shownNotes.filter((note) => note.folderId === folder.id).map((note) => (
                    <button
                      className={`tree-row note-row nested-note${workspace.activeNoteId === note.id ? " is-active" : ""}`}
                      type="button"
                      key={note.id}
                      aria-current={workspace.activeNoteId === note.id ? "page" : undefined}
                      onClick={() => openNote(note.id)}
                      onContextMenu={(event) => openContextMenu(event, { kind: "note", id: note.id })}
                    >
                      <Icon name="note" />
                      <span>{note.title}</span>
                    </button>
                  ))}
                </div>
              );
            })}
          </nav>
        </div>

        <div className="sidebar-footer">
          <button type="button" className="workspace-icon-button" aria-label="Sign out" title="Sign out" onClick={signOut}><Icon name="profile" /></button>
          <button type="button" className="workspace-icon-button" aria-label="Settings" title="Settings"><Icon name="settings" /></button>
        </div>
        {authChecking && <p className="workspace-notice" role="status">Checking session…</p>}
        {storageError && <p className="workspace-notice" role="status">{storageError}</p>}
      </aside>

      <div
        className="sidebar-resizer"
        role="separator"
        aria-label="Resize notes sidebar"
        aria-orientation="vertical"
        aria-valuemin={MIN_SIDEBAR_WIDTH}
        aria-valuemax={MAX_SIDEBAR_WIDTH}
        aria-valuenow={sidebarWidth}
        aria-valuetext={`${sidebarWidth} pixels`}
        tabIndex={0}
        onPointerDown={startResize}
        onPointerMove={resizeSidebar}
        onPointerUp={stopResize}
        onPointerCancel={stopResize}
        onLostPointerCapture={stopResize}
        onKeyDown={resizeWithKeyboard}
      />

      <main className="workspace" aria-label="Workspace">
        <div className="workspace-content">
          <div className="workspace-tabs" role="tablist" aria-label="Open notes">
            {openNotes.map((note) => (
              <div className={`workspace-tab${workspace.activeNoteId === note.id ? " is-active" : ""}`} key={note.id}>
                <button type="button" role="tab" aria-selected={workspace.activeNoteId === note.id} className="workspace-tab-label" onClick={() => openNote(note.id)}>{note.title}</button>
                <button type="button" className="workspace-tab-close" aria-label={`Close ${note.title}`} title={`Close ${note.title}`} onClick={() => closeTab(note.id)}>×</button>
              </div>
            ))}
          </div>
          {activeNote ? (
            <CodeEditor
              key={activeNote.id}
              value={activeNote.content}
              onChange={(content) => updateNoteContent(activeNote.id, content)}
            />
          ) : (
            <div className="workspace-empty">
              <p>No note open.</p>
              <button type="button" onClick={() => createNote()}>Create a note</button>
            </div>
          )}
        </div>
      </main>

      {contextMenu && (
        <div
          className="context-menu"
          role="menu"
          aria-label="Note actions"
          style={{ left: contextMenu.x, top: contextMenu.y }}
          onClick={(event) => event.stopPropagation()}
          onContextMenu={(event) => { event.preventDefault(); event.stopPropagation(); }}
        >
          {actions.map((action) => (
            <button
              type="button"
              role="menuitem"
              className={action.danger ? "is-danger" : ""}
              key={action.label}
              onClick={() => { setContextMenu(null); action.run(); }}
            >
              {action.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
