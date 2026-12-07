import { useEffect, useRef, useState } from "react";
import {
  createFolder as createFolderRequest,
  createNote as createNoteRequest,
  deleteFolder as deleteFolderRequest,
  getCurrentUser,
  listFolders,
  listNotes,
  listVaults,
  logOut,
  moveNote as moveNoteRequest,
  permanentlyDeleteNote,
  renameFolder as renameFolderRequest,
  updateNote as updateNoteRequest,
} from "../../api.js";

// Open tabs are remembered in the browser, so a reload keeps the same tabs open.
const TABS_KEY = "andesite-open-tabs";

// Wait 400 ms after the last key press before saving a note.
const SAVE_DELAY = 400;

function readSavedTabs() {
  try {
    const saved = JSON.parse(localStorage.getItem(TABS_KEY));
    if (saved && Array.isArray(saved.openNoteIds)) return saved;
  } catch {
    // Ignore broken saved data.
  }
  return { openNoteIds: [], activeNoteId: null };
}

// The server sends snake_case names. The UI uses camelCase names.
function mapNote(note) {
  return {
    ...note,
    id: String(note.id),
    folderId: String(note.folder_id ?? note.folderId),
  };
}

function mapFolder(folder) {
  return {
    ...folder,
    id: String(folder.id),
    parentFolderId: folder.parent_folder_id == null ? null : String(folder.parent_folder_id),
  };
}

// This hook loads the workspace from the server and changes it.
// It returns the data (notes, folders, open tabs) and the actions (create, rename, delete).
export default function useWorkspace() {
  const [notes, setNotes] = useState([]);
  const [folders, setFolders] = useState([]);
  const [openNoteIds, setOpenNoteIds] = useState([]);
  const [activeNoteId, setActiveNoteId] = useState(null);
  const [vaultId, setVaultId] = useState(null);
  const [vaultName, setVaultName] = useState("My Vault");
  const [rootFolderId, setRootFolderId] = useState(null);
  const [trashFolderId, setTrashFolderId] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  // Save timers for edited notes: note id -> { timer, content }
  const saveTimers = useRef(new Map());

  // Step 1: load the user, the vault, and its folders and notes.
  useEffect(() => {
    async function load() {
      try {
        await getCurrentUser(); // throws 401 when the user is not logged in
        const vaults = await listVaults();
        const vault = vaults[0];
        if (!vault) throw new Error("No vault found for this account.");

        const folderList = (await listFolders(vault.id)).map(mapFolder);
        const noteList = (await listNotes(vault.id)).map(mapNote);
        const root = folderList.find((folder) => folder.kind === "root");
        const trash = folderList.find((folder) => folder.kind === "trash");
        if (!root || !trash) throw new Error("Vault is missing its root or trash folder.");

        // Step 2: open the same tabs as last time, if they still exist.
        const saved = readSavedTabs();
        const savedOpenIds = saved.openNoteIds.filter(
          (id) => noteList.some((note) => note.id === id),
        );
        const savedActiveId = noteList.some((note) => note.id === saved.activeNoteId)
          ? saved.activeNoteId
          : null;
        const firstNote = noteList.find((note) => note.folder_kind !== "trash");
        const firstId = savedActiveId || savedOpenIds[0] || (firstNote ? firstNote.id : null);
        const firstOpenIds = firstId ? [...new Set([...savedOpenIds, firstId])] : [];

        setVaultId(String(vault.id));
        setVaultName(vault.name);
        setRootFolderId(root.id);
        setTrashFolderId(trash.id);
        setFolders(folderList);
        setNotes(noteList);
        setOpenNoteIds(firstOpenIds);
        setActiveNoteId(firstId);
      } catch (err) {
        if (err.status === 401) {
          window.location.replace("/login");
          return;
        }
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    load();
  }, []);

  // Remember the open tabs in the browser after every change.
  useEffect(() => {
    if (!vaultId) return;
    localStorage.setItem(TABS_KEY, JSON.stringify({ openNoteIds, activeNoteId }));
  }, [openNoteIds, activeNoteId, vaultId]);

  // ---------- tabs ----------

  function openNote(noteId) {
    setOpenNoteIds((current) => current.includes(noteId) ? current : [...current, noteId]);
    setActiveNoteId(noteId);
  }

  function closeTab(noteId) {
    const remainingIds = openNoteIds.filter((id) => id !== noteId);
    setOpenNoteIds(remainingIds);
    if (activeNoteId === noteId) {
      setActiveNoteId(remainingIds[remainingIds.length - 1] ?? null);
    }
  }

  // ---------- saving note text ----------

  // Save the newest text of one note right now (used before a move or a delete).
  async function savePending(noteId) {
    const pending = saveTimers.current.get(noteId);
    if (!pending) return;
    window.clearTimeout(pending.timer);
    saveTimers.current.delete(noteId);
    await updateNoteRequest(vaultId, noteId, { content: pending.content });
  }

  // Save every note that still has unsaved text (used on sign out).
  async function saveAll() {
    const pending = [...saveTimers.current.entries()];
    saveTimers.current.clear();
    await Promise.all(pending.map(([noteId, item]) => {
      window.clearTimeout(item.timer);
      return updateNoteRequest(vaultId, noteId, { content: item.content });
    }));
  }

  function updateNoteContent(noteId, content) {
    // Show the new text immediately.
    setNotes((current) => current.map((note) => (
      note.id === noteId ? { ...note, content } : note
    )));

    // Then wait a moment and save it to the server.
    const previous = saveTimers.current.get(noteId);
    if (previous) window.clearTimeout(previous.timer);
    const timer = window.setTimeout(() => {
      saveTimers.current.delete(noteId);
      updateNoteRequest(vaultId, noteId, { content })
        .catch((err) => setError(err.message));
    }, SAVE_DELAY);
    saveTimers.current.set(noteId, { timer, content });
  }

  // ---------- notes ----------

  async function createNote(folderId = rootFolderId) {
    const title = window.prompt("New note name", "Untitled")?.trim();
    if (!title || !folderId) return;
    try {
      const note = mapNote(await createNoteRequest(vaultId, {
        title,
        content: `# ${title}`,
        folderId,
      }));
      setNotes((current) => [...current, note]);
      openNote(note.id);
    } catch (err) {
      setError(err.message);
    }
  }

  async function renameNote(note) {
    const title = window.prompt("Rename note", note.title)?.trim();
    if (!title) return;
    try {
      await updateNoteRequest(vaultId, note.id, { title });
      setNotes((current) => current.map((item) => (
        item.id === note.id ? { ...item, title } : item
      )));
    } catch (err) {
      setError(err.message);
    }
  }

  // Move a note to another folder. This is also used for Trash and Restore.
  async function moveNote(note, destinationId) {
    await savePending(note.id);
    await moveNoteRequest(vaultId, note.id, note.folderId, destinationId);
    const destination = folders.find((folder) => folder.id === destinationId);
    setNotes((current) => current.map((item) => (
      item.id === note.id
        ? { ...item, folderId: destinationId, folder_kind: destination?.kind ?? item.folder_kind }
        : item
    )));
  }

  async function moveNoteToFolder(note) {
    const folderNames = folders
      .filter((folder) => ["root", "normal"].includes(folder.kind))
      .map((folder) => folder.name);
    const name = window.prompt(`Move “${note.title}” to which folder?\n${folderNames.join(", ")}`);
    if (!name) return;
    const target = folders.find((folder) => folder.name === name.trim());
    if (!target) {
      setError("No folder with that name.");
      return;
    }
    try {
      await moveNote(note, target.id);
    } catch (err) {
      setError(err.message);
    }
  }

  async function deleteNote(note) {
    try {
      if (note.folder_kind === "trash") {
        if (!window.confirm(`Permanently delete “${note.title}”?`)) return;
        await savePending(note.id);
        await permanentlyDeleteNote(vaultId, note.id);
        setNotes((current) => current.filter((item) => item.id !== note.id));
        closeTab(note.id);
      } else {
        if (!window.confirm(`Move “${note.title}” to Trash?`)) return;
        await moveNote(note, trashFolderId);
        closeTab(note.id);
      }
    } catch (err) {
      setError(err.message);
    }
  }

  // ---------- folders ----------

  async function createFolder(parentFolderId = rootFolderId) {
    const name = window.prompt("New folder name", "Untitled folder")?.trim();
    if (!name || !parentFolderId) return;
    try {
      const folder = mapFolder(await createFolderRequest(vaultId, { name, parentFolderId }));
      setFolders((current) => [...current, folder]);
    } catch (err) {
      setError(err.message);
    }
  }

  async function renameFolder(folder) {
    const name = window.prompt("Rename folder", folder.name)?.trim();
    if (!name) return;
    try {
      await renameFolderRequest(vaultId, folder.id, name);
      setFolders((current) => current.map((item) => (
        item.id === folder.id ? { ...item, name } : item
      )));
    } catch (err) {
      setError(err.message);
    }
  }

  async function deleteFolder(folder) {
    if (!window.confirm(`Delete empty folder “${folder.name}”?`)) return;
    try {
      await deleteFolderRequest(vaultId, folder.id);
      setFolders((current) => current.filter((item) => item.id !== folder.id));
    } catch (err) {
      setError(err.message);
    }
  }

  // ---------- session ----------

  async function signOut() {
    try {
      await saveAll();
      await logOut();
      window.location.replace("/login");
    } catch (err) {
      setError(err.message);
    }
  }

  return {
    // data
    notes,
    folders,
    openNoteIds,
    activeNoteId,
    vaultName,
    rootFolderId,
    error,
    loading,
    // actions
    openNote,
    closeTab,
    createNote,
    createFolder,
    renameNote,
    renameFolder,
    moveNote,
    moveNoteToFolder,
    deleteNote,
    deleteFolder,
    updateNoteContent,
    signOut,
  };
}
