// searches blog posts by title, author, category and tag
// <<interface>> SearchStrategy
export class SearchStrategy {
  search(query) {
    throw new Error('search() must be implemented');
  }
}

// concrete strategies
export class TitleSearch extends SearchStrategy {
  constructor(items) {
    super();
    this._items = items;
  }

  search(query) {
    const q = query.trim().toLowerCase();
    if (!q) return this._items;
    return this._items.filter((item) => (item.title ?? '').toLowerCase().includes(q));
  }
}

export class AuthorSearch extends SearchStrategy {
  constructor(items) {
    super();
    this._items = items;
  }

  search(query) {
    const q = query.trim().toLowerCase();
    if (!q) return this._items;
    return this._items.filter((item) =>
      (item.author ?? item.author_name ?? '').toLowerCase().includes(q),
    );
  }
}

export class CategorySearch extends SearchStrategy {
  constructor(items) {
    super();
    this._items = items;
  }

  search(query) {
    const q = query.trim().toLowerCase();
    if (!q) return this._items;
    return this._items.filter((item) => (item.category ?? '').toLowerCase() === q);
  }
}

function normalizeTag(tag) {
  return String(tag).trim().toLowerCase();
}

export class TagSearch extends SearchStrategy {
  constructor(items) {
    super();
    this._items = items;
  }

  search(query) {
    const wanted = query.split(',').map(normalizeTag).filter(Boolean);
    if (wanted.length === 0) return this._items;

    return this._items.filter((item) => {
      const tags = (item.tags ?? []).map(normalizeTag);
      return wanted.some((want) => tags.some((tag) => tag === want || tag.includes(want)));
    });
  }
}
//==================================================

// <<abstract>> SearchService (context)
export class SearchService {
  constructor() {
    if (new.target === SearchService) throw new Error('SearchService is abstract');
    this.strategy = null;
  }

  set_strategy(strategy) {
    this.strategy = strategy;
  }

  search(query) {
    if (!this.strategy) throw new Error('No search strategy set');
    return this.strategy.search(query);
  }
}

// BlogSearch
export class BlogSearch extends SearchService {
  constructor(posts) {
    super();
    this.strategy = new TitleSearch(posts); // default strategy
  }
}

// enum
const strategies = Object.freeze({
  title: TitleSearch,
  author: AuthorSearch,
  category: CategorySearch,
  tag: TagSearch,
});

export function searchPosts(posts, query, strategyId = 'title') {
  const Strategy = strategies[strategyId];
  if (!Strategy) throw new Error(`Unsupported search strategy: ${strategyId}`);

  const blogSearch = new BlogSearch(posts);
  blogSearch.set_strategy(new Strategy(posts));
  return blogSearch.search(query);
}

