
import { SearchStrategy, SearchService } from './RemoteNoteSearch.js';
import { NoteRepository } from '../repositories/note-repository.js';
import { VaultRepository } from '../repositories/vault-repository.js';

// Concrete strategy: search note names
export class LocalTitleSearch extends SearchStrategy {
  constructor(vaultId) {
    super();
    this.vaultId = vaultId;
  }

  search(query) {
    return NoteRepository.searchByTitle(this.vaultId, query);
  }
}

// Concrete strategy: search note tags
export class LocalTagSearch extends SearchStrategy {
  constructor(vaultId) {
    super();
    this.vaultId = vaultId;
  }

  search(query) {
    return NoteRepository.searchByTag(this.vaultId, query);
  }
}

// Context: local note search
export class LocalNoteSearch extends SearchService {
  constructor(vaultId) {
    super();
    this.set_strategy(new LocalTitleSearch(vaultId));
  }
}

// Search entry point
export async function searchLocalNotes(ownerId, vaultId, rawQuery = '') {
  if (!/^\d+$/.test(String(vaultId))) return null;

  if (typeof rawQuery !== 'string') {
    throw Object.assign(new Error('Invalid search query.'), { status: 400 });
  }

  const query = rawQuery.trim();

  if (query.length > 100) {
    throw Object.assign(new Error('Search query is too long.'), { status: 400 });
  }

  // Verify vault ownership before searching
  const vault = await VaultRepository.findOwnedVault(vaultId, ownerId);
  if (!vault) return null;

  const search = new LocalNoteSearch(vaultId);
  let strategy = 'title';
  let searchQuery = query;

  // A leading # switches to tag search
  if (query.startsWith('#')) {
    strategy = 'tag';
    searchQuery = query.replace(/^#+/, '').trim();
    search.set_strategy(new LocalTagSearch(vaultId));
  }

  const results = await search.search(searchQuery);

  return { results, strategy };
}
