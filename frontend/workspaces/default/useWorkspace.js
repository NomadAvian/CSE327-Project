import { useEffect, useRef, useState } from "react";
import {
  createFolder as createFolderRequest,
  createNote as createNoteRequest,
  createVault as createVaultRequest,
  deleteFolder as deleteFolderRequest,
  deleteVault as deleteVaultRequest,
  emptyTrash as emptyTrashRequest,
  getCurrentUser,
  listFolders,
  listNotes,
  listVaults,
  logOut,
  moveNote as moveNoteRequest,
  permanentlyDeleteNote,
  publishNote,
  renameFolder as renameFolderRequest,
  renameVault as renameVaultRequest,
  toggleBookmark,
  updateNote as updateNoteRequest,
  unpublishNote as unpublishNoteRequest,
} from "../../api.js";
import {
  AutosaveObserver,
  readSavedTabs,
  TabPersistenceObserver,
  WorkspaceEvent,
} from "./workspaceEvents.js";
import { Subject } from "../../../backend/models/Observer.js";
import { parseTags } from "../../../backend/models/Tag.js";

// The server sends snake_case names. The UI uses camelCase names.
function mapNote(note) {
  return {
    ...note,
    id: String(note.id),
    folderId: String(note.folder_id ?? note.folderId),
    tags: parseTags(note.tags),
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
export default function useWorkspace({ autosaveDelay = 2000 } = {}) {
  const [notes, setNotes] = useState([]);
  const [folders, setFolders] = useState([]);
  const [openNoteIds, setOpenNoteIds] = useState([]);
  const [activeNoteId, setActiveNoteId] = useState(null);
  const [vaults, setVaults] = useState([]);
  const [vaultId, setVaultId] = useState(null);
  const [vaultName, setVaultName] = useState("My Vault");
  const [rootFolderId, setRootFolderId] = useState(null);
  const [trashFolderId, setTrashFolderId] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saveStatuses, setSaveStatuses] = useState({});

  const [subject] = useState(() => new Subject());
  const autosaveRef = useRef(null);

  // Save state is kept per note
  const unsavedNoteIds = Object.entries(saveStatuses)
    .filter(([, status]) => status === "dirty" || status === "saving" || status === "error")
    .map(([noteId]) => noteId);

  function reportError(error, message = error?.message ?? "Something went wrong") {
    subject.notify({ type: WorkspaceEvent.ERROR, message, error });
  }

  // Observers own the side effects; the hook only publishes events.
  useEffect(() => {
    const stateObserver = {
      update(event) {
        if (event.type === WorkspaceEvent.NOTE_CHANGED) {
          // mark "dirty"
          setSaveStatuses((current) => ({ ...current, [event.noteId]: "dirty" }));
        } else if (event.type === WorkspaceEvent.NOTE_SAVING) {
          setSaveStatuses((current) => ({ ...current, [event.noteId]: "saving" }));
        } else if (event.type === WorkspaceEvent.NOTE_SAVED) {
          setSaveStatuses((current) => ({ ...current, [event.noteId]: "saved" }));
        } else if (event.type === WorkspaceEvent.ERROR) {
          setError(event.message);
          if (event.source === "autosave" && event.noteId) {
            setSaveStatuses((current) => ({ ...current, [event.noteId]: "error" }));
          }
        }
      },
    };

    subject.subscribe(stateObserver);
    const tabsObserver = new TabPersistenceObserver(subject);
    const autosave = new AutosaveObserver({
      subject,
      delay: autosaveDelay,
      saveNote: (vaultId, noteId, content) => updateNoteRequest(vaultId, noteId, { content }),
    });
    autosaveRef.current = autosave;

    return () => {
      subject.unsubscribe(stateObserver);
      tabsObserver.dispose();
      autosave.dispose();
      autosaveRef.current = null;
    };
  }, [subject]);

  // The observer keeps its debounce timer, so update the delay in place
  // instead of recreating it (which would drop unsaved edits).
  useEffect(() => {
    if (autosaveRef.current) autosaveRef.current.delay = autosaveDelay;
  }, [autosaveDelay]);

  // Load the folders and notes of one vault into the workspace.
  async function openVault(vault, { restoreTabs = false } = {}) {
    const folderList = (await listFolders(vault.id)).map(mapFolder);
    const noteList = (await listNotes(vault.id)).map(mapNote);
    const root = folderList.find((folder) => folder.kind === "root");
    const trash = folderList.find((folder) => folder.kind === "trash");
    if (!root || !trash) throw new Error("Vault is missing its root or trash folder.");

    setVaultId(String(vault.id));
    setVaultName(vault.name);
    setRootFolderId(root.id);
    setTrashFolderId(trash.id);
    setFolders(folderList);
    setNotes(noteList);
    setSaveStatuses({});

    if (restoreTabs) {
      // Open the same tabs as last time, if they still exist.
      const saved = readSavedTabs();
      const savedOpenIds = saved.openNoteIds.filter(
        (id) => noteList.some((note) => note.id === id),
      );
      const savedActiveId = noteList.some((note) => note.id === saved.activeNoteId)
        ? saved.activeNoteId
        : null;
      const firstNote = noteList.find((note) => note.folder_kind !== "trash");
      const firstId = savedActiveId || savedOpenIds[0] || (firstNote ? firstNote.id : null);
      setOpenNoteIds(firstId ? [...new Set([...savedOpenIds, firstId])] : []);
      setActiveNoteId(firstId);
      return;
    }

    setOpenNoteIds([]);
    setActiveNoteId(null);
  }

  // Step 1: check the session, then load the vault list and the first vault.
  useEffect(() => {
    async function load() {
      try {
        await getCurrentUser(); // throws 401 when the user is not logged in
        const vaultList = await listVaults();
        setVaults(vaultList);
        const vault = vaultList[0];
        if (!vault) throw new Error("No vault found for this account.");
        await openVault(vault, { restoreTabs: true });
      } catch (err) {
        if (err.status === 401) {
          window.location.replace("/login");
          return;
        }
        reportError(err);
      } finally {
        setLoading(false);
      }
    }

    load();
  }, []);

  // Publish tab changes; TabPersistenceObserver handles localStorage.
  useEffect(() => {
    if (!vaultId) return;
    subject.notify({ type: WorkspaceEvent.TABS_CHANGED, openNoteIds, activeNoteId });
  }, [subject, openNoteIds, activeNoteId, vaultId]);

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
    await autosaveRef.current?.flush(noteId);
  }

  // Save every note that still has unsaved text (used on sign out).
  async function saveAll() {
    await autosaveRef.current?.flushAll();
  }

  function updateNoteContent(noteId, content) {
    // Show the new text immediately.
    setNotes((current) => current.map((note) => (
      note.id === noteId ? { ...note, content } : note
    )));

    // AutosaveObserver debounces this and saves it through the API.
    subject.notify({ type: WorkspaceEvent.NOTE_CHANGED, vaultId, noteId, content });
  }

  // Replace the tag list of one note. The server stores tags in notes.tags.
  async function updateNoteTags(noteId, tags) {
    const note = notes.find((item) => item.id === noteId);
    if (!note) return;

    const previousTags = parseTags(note.tags);
    const nextTags = parseTags(tags);

    // Show the change immediately; the response is the canonical list.
    setNotes((current) => current.map((item) => (
      item.id === noteId ? { ...item, tags: nextTags } : item
    )));

    try {
      // Save unsaved text first so both requests do not race.
      await savePending(noteId);
      const updated = mapNote(await updateNoteRequest(vaultId, noteId, { tags: nextTags }));
      setNotes((current) => current.map((item) => (
        item.id === noteId ? { ...item, tags: parseTags(updated.tags) } : item
      )));
    } catch (err) {
      setNotes((current) => current.map((item) => (
        item.id === noteId ? { ...item, tags: previousTags } : item
      )));
      reportError(err);
    }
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
      reportError(err);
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
      reportError(err);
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
      reportError(null, "No folder with that name.");
      return;
    }
    try {
      await moveNote(note, target.id);
    } catch (err) {
      reportError(err);
    }
  }

  async function deleteNote(note, { confirmed = false } = {}) {
    const isPublic = note.blog_post_status === "published";

    // Typed confirmation fallback. The context menu opens DeleteNotePrompt for
    // public notes, but any other caller still has to pass this gate.
    if (isPublic && !confirmed) {
      const typed = window.prompt(
        `“${note.title}” has been made public. Deleting this unpublishes the post. Type DELETE to confirm.`,
      );
      if (typed !== "DELETE") return;
      confirmed = true;
    }

    if (!confirmed) {
      const message = note.folder_kind === "trash"
        ? `Permanently delete “${note.title}”?`
        : `Move “${note.title}” to Trash?`;
      if (!window.confirm(message)) return;
    }

    try {
      if (note.folder_kind === "trash") {
        await savePending(note.id);
        await permanentlyDeleteNote(vaultId, note.id);
        setNotes((current) => current.filter((item) => item.id !== note.id));
        closeTab(note.id);
      } else {
        await moveNote(note, trashFolderId);
        // Trashing a public note unpublishes its post on the server.
        setNotes((current) => current.map((item) => (
          item.id === note.id && item.blog_post_status === "published"
            ? { ...item, blog_post_status: "draft" }
            : item
        )));
        closeTab(note.id);
      }
    } catch (err) {
      reportError(err);
    }
  }

  // A bookmarked note is only a local copy of a public post. Removing the
  // bookmark deletes the copy on the server; the public post stays live.
  async function removeBookmarkedNote(note) {
    if (!note.source_post_id) return null;
    if (!window.confirm(`Remove the saved copy of “${note.title}” from this vault? The public post stays on the blog.`)) {
      return null;
    }

    try {
      await toggleBookmark(note.source_post_id);
      setNotes((current) => current.filter((item) => item.id !== note.id));
      closeTab(note.id);
      return true;
    } catch (err) {
      reportError(err);
      return null;
    }
  }

  async function publishNoteToBlog(note, category) {
    await savePending(note.id);
    const post = await publishNote(vaultId, note.id, {
      title: note.title,
      content: note.content,
      format: note.format,
      tags: note.tags,
      category,
    });
    setNotes((current) => current.map((item) => (
      item.id === note.id
        ? {
            ...item,
            blog_post_id: post.id,
            blog_post_status: post.status,
            blog_post_category: post.category,
          }
        : item
    )));
    subject.notify({ type: WorkspaceEvent.NOTE_SAVED, noteId: note.id });
    return post;
  }

  async function unpublishNoteFromBlog(note) {
    if (!window.confirm(`Remove “${note.title}” from the public blog feed? Comments and bookmarks stay.`)) {
      return null;
    }

    try {
      const post = await unpublishNoteRequest(vaultId, note.id);
      setNotes((current) => current.map((item) => (
        item.id === note.id
          ? { ...item, blog_post_id: post.id, blog_post_status: post.status }
          : item
      )));
      return post;
    } catch (err) {
      reportError(err);
      return null;
    }
  }

  // ---------- folders ----------

  // Permanently delete every note the Trash folder.
  async function clearTrash() {
    const trashedIds = notes
      .filter((note) => note.folder_kind === "trash")
      .map((note) => note.id);
    if (trashedIds.length === 0) return;
    if (!window.confirm(`Permanently delete ${trashedIds.length} note(s) in Trash?`)) return;

    try {
      await emptyTrashRequest(vaultId);
      const removed = new Set(trashedIds);
      setNotes((current) => current.filter((note) => !removed.has(note.id)));
      const remainingOpen = openNoteIds.filter((id) => !removed.has(id));
      setOpenNoteIds(remainingOpen);
      if (removed.has(activeNoteId)) {
        setActiveNoteId(remainingOpen[remainingOpen.length - 1] ?? null);
      }
    } catch (err) {
      reportError(err);
    }
  }

  async function createFolder(parentFolderId = rootFolderId) {
    const name = window.prompt("New folder name", "Untitled folder")?.trim();
    if (!name || !parentFolderId) return;
    try {
      const folder = mapFolder(await createFolderRequest(vaultId, { name, parentFolderId }));
      setFolders((current) => [...current, folder]);
    } catch (err) {
      reportError(err);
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
      reportError(err);
    }
  }

  async function deleteFolder(folder) {
    if (!window.confirm(`Delete empty folder “${folder.name}”?`)) return;
    try {
      await deleteFolderRequest(vaultId, folder.id);
      setFolders((current) => current.filter((item) => item.id !== folder.id));
    } catch (err) {
      reportError(err);
    }
  }

  // ---------- vaults ----------

  async function switchVault(nextId) {
    const vault = vaults.find((item) => String(item.id) === String(nextId));
    if (!vault || String(vault.id) === String(vaultId)) return;
    try {
      setLoading(true);
      await saveAll();
      await openVault(vault);
    } catch (err) {
      reportError(err);
    } finally {
      setLoading(false);
    }
  }

  async function createVault() {
    const name = window.prompt("New vault name", "New Vault")?.trim();
    if (!name) return;
    try {
      setLoading(true);
      const vault = await createVaultRequest(name);
      setVaults((current) => [...current, vault]);
      await openVault(vault);
    } catch (err) {
      reportError(err);
    } finally {
      setLoading(false);
    }
  }

  async function renameVault() {
    const name = window.prompt("Rename vault", vaultName)?.trim();
    if (!name || name === vaultName) return;
    try {
      const vault = await renameVaultRequest(vaultId, name);
      setVaults((current) => current.map((item) => (
        String(item.id) === String(vault.id) ? { ...item, name: vault.name } : item
      )));
      setVaultName(vault.name);
    } catch (err) {
      reportError(err);
    }
  }

  async function deleteVault() {
    if (vaults.length <= 1) {
      reportError(null, "Keep at least one vault. Create another vault before deleting this one.");
      return;
    }

    const target = vaults.find((item) => String(item.id) === String(vaultId));
    if (!target) return;

    const typed = window.prompt(
      `Deleting “${target.name}” deletes every note and folder inside it, and unpublishes its blog posts. This cannot be undone.\n\nType DELETE to confirm.`,
    );
    if (typed !== "DELETE") return;

    try {
      setLoading(true);
      await saveAll();
      await deleteVaultRequest(vaultId);
      const remaining = vaults.filter((item) => String(item.id) !== String(vaultId));
      setVaults(remaining);
      await openVault(remaining[0]);
    } catch (err) {
      reportError(err);
    } finally {
      setLoading(false);
    }
  }

  // ---------- session ----------

  async function signOut() {
    try {
      await saveAll();
      await logOut();
      window.location.replace("/login");
    } catch (err) {
      reportError(err);
    }
  }

  return {
    // data
    notes,
    folders,
    openNoteIds,
    activeNoteId,
    vaults,
    vaultId,
    vaultName,
    rootFolderId,
    error,
    loading,
    unsavedNoteIds,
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
    clearTrash,
    updateNoteContent,
    updateNoteTags,
    publishNoteToBlog,
    unpublishNoteFromBlog,
    switchVault,
    createVault,
    renameVault,
    deleteVault,
    signOut,
  };
}
