import { useEffect, useMemo, useState } from "react";
import BlogFeedPage from "./layouts/BlogFeedPage.jsx";
import BlogPostView from "./layouts/BlogPostView.jsx";
import SavePrompt from "./layouts/SavePrompt.jsx";
import { searchPosts } from "../../../backend/search/RemoteNoteSearch.js";
import { getPost, listFollowing, listPosts, listVaults, toggleBookmark } from "../../api.js";
import "./layouts/BlogFeedPage.css";

const TABS = [
  { id: "feed", label: "Feed" },
  { id: "followed", label: "Followed People" },
  { id: "bookmarked", label: "Bookmarked" },
];

const SEARCH_PLACEHOLDERS = {
  title: "Search posts…",
  author: "Search authors…",
  category: "Filter by category…",
  tag: "Search tags (comma = any)",
};

export default function BlogWorkspace() {
  const [posts, setPosts] = useState([]);
  const [vaults, setVaults] = useState([]);
  const [following, setFollowing] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [initialAuthor] = useState(
    () => new URLSearchParams(window.location.search).get("author")?.trim() ?? "",
  );
  const [tab, setTab] = useState("feed");
  const [query, setQuery] = useState(initialAuthor);
  const [searchMode, setSearchMode] = useState(initialAuthor ? "author" : "title");
  const [category, setCategory] = useState(null);
  const [bookmarkedIds, setBookmarkedIds] = useState(() => new Set());
  const [pendingPost, setPendingPost] = useState(null);
  const [selectedPost, setSelectedPost] = useState(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const [postList, vaultList, followingList] = await Promise.all([
          listPosts(),
          listVaults(),
          listFollowing(),
        ]);
        if (cancelled) return;
        setPosts(postList);
        setVaults(vaultList);
        setFollowing(followingList);
        setBookmarkedIds(
          new Set(postList.filter((post) => post.bookmarked).map((post) => post.id)),
        );

        // opened from a notification: /blog?post=<id>
        const postId = new URLSearchParams(window.location.search).get("post");
        if (postId) {
          try {
            const fullPost = await getPost(postId);
            if (!cancelled) setSelectedPost(fullPost);
          } catch {
            if (!cancelled) setError("That post is no longer available.");
          }
        }
      } catch (err) {
        if (cancelled) return;
        if (err.status === 401) {
          window.location.replace("/login");
          return;
        }
        setError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!message) return undefined;
    const timer = setTimeout(() => setMessage(""), 3200);
    return () => clearTimeout(timer);
  }, [message]);

  const categories = useMemo(
    () => [...new Set(posts.map((post) => post.category).filter(Boolean))],
    [posts],
  );

  const visiblePosts = useMemo(() => {
    let list = posts;
    if (tab === "followed") list = list.filter((post) => post.followed);
    if (tab === "bookmarked") list = list.filter((post) => bookmarkedIds.has(post.id));
    if (category) list = searchPosts(list, category, "category");
    return searchPosts(list, query, searchMode);
  }, [posts, tab, category, query, searchMode, bookmarkedIds]);

    // keep the feed and the open post showing the same counts
  function applyVote(result) {
    const update = (post) => (post.id === result.id ? { ...post, ...result } : post);
    setPosts((current) => current.map(update));
    setSelectedPost((current) => current && update(current));
  }

  async function openPost(post) {
    try {
      setLoading(true);
      setError("");
      const fullPost = await getPost(post.id);
      setSelectedPost(fullPost);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function savePost(vaultId) {
    if (!pendingPost) return null;
    const vault = vaults.find((item) => String(item.id) === String(vaultId));
    const post = pendingPost;
    try {
      const { bookmarked, note } = await toggleBookmark(post.id, vaultId);
      setBookmarkedIds((current) => {
        const next = new Set(current);
        if (bookmarked) next.add(post.id);
        else next.delete(post.id);
        return next;
      });
      setMessage(
        bookmarked
          ? `Saved to ${vault?.name ?? "vault"} → ${note?.folder_name ?? "Bookmarked"}`
          : "Bookmark removed",
      );
    } catch (err) {
      setMessage(err.message);
    } finally {
      setPendingPost(null);
    }
    return null;
  }

  return (
    <div className="blog-shell">
      <header className="blog-topbar">
        <button
          type="button"
          className="blog-back"
          aria-label="Back to notes"
          title="Back to notes"
          onClick={() => window.location.assign("/workspace/default")}
        >
          <span aria-hidden="true">←</span>
        </button>

        <nav className="blog-tabs" role="tablist" aria-label="Filter notes by">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              className={`blog-tab${tab === item.id ? " is-active" : ""}`}
              onClick={() => setTab(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </header>

      <div className="blog-body">
        <main className="blog-feed" aria-live="polite">
          {selectedPost ? (
            <BlogPostView
              post={selectedPost}
              onClose={() => setSelectedPost(null)}
              onVoted={applyVote}
            />
          ) : (
            <>
              {loading && <p className="blog-feed__empty">Loading posts…</p>}
              {!loading && error && <p className="blog-feed__empty">{error}</p>}
              {!loading && !error && (
                <BlogFeedPage
                  posts={visiblePosts}
                  bookmarkedIds={bookmarkedIds}
                  onRequestSave={setPendingPost}
                  onOpenPost={openPost}
                  onVoted={applyVote}
                />
              )}
            </>
          )}
        </main>

        <aside className="blog-rail" aria-label="Search and categories">
          <section className="blog-search" aria-labelledby="blog-search-title">
            <h2 id="blog-search-title" className="blog-rail__heading">Search</h2>

            <div className="blog-search__field">
              <svg
                className="blog-search__icon"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.6-3.6" />
              </svg>
              <input
                type="search"
                className="blog-search__input"
                placeholder={SEARCH_PLACEHOLDERS[searchMode] ?? "Search posts…"}
                aria-label="Search posts"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
              {query && (
                <button
                  type="button"
                  className="blog-search__clear"
                  aria-label="Clear search"
                  title="Clear search"
                  onClick={() => setQuery("")}
                >
                  ×
                </button>
              )}
            </div>

            <label className="blog-search__scope">
              <span>Search in</span>
              <select
                value={searchMode}
                onChange={(event) => setSearchMode(event.target.value)}
              >
                <option value="title">Title</option>
                <option value="author">Author</option>
                <option value="category">Category</option>
                <option value="tag">Tag</option>
              </select>
              <svg
                className="blog-search__chevron"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </label>
          </section>

          {categories.length > 0 && (
            <section className="blog-categories" aria-labelledby="blog-categories-title">
              <div className="blog-categories__header">
                <h2 id="blog-categories-title">Category</h2>
                {category && (
                  <button
                    type="button"
                    className="blog-categories__clear"
                    onClick={() => setCategory(null)}
                  >
                    Clear filter
                  </button>
                )}
              </div>
              <ul>
                {categories.map((name) => (
                  <li key={name}>
                    <button
                      type="button"
                      className={`blog-category${category === name ? " is-active" : ""}`}
                      aria-pressed={category === name}
                      onClick={() => setCategory((current) => (current === name ? null : name))}
                    >
                      {name}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {tab === "followed" && following.length > 0 && (
            <section className="blog-following" aria-labelledby="blog-following-title">
              <div className="blog-following__header">
                <h2 id="blog-following-title">Following</h2>
                <span className="blog-following__count">{following.length}</span>
              </div>
              <ul>
                {following.map((person) => (
                  <li key={person.id}>
                    <button
                      type="button"
                      className="blog-following__item"
                      onClick={() => {
                        setCategory(null);
                        setSearchMode("author");
                        setQuery(person.username);
                      }}
                    >
                      {person.username}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      </div>

      <p className="blog-toast" role="status">{message}</p>

      {pendingPost && vaults.length > 0 && (
        <SavePrompt
          post={pendingPost}
          vaults={vaults}
          bookmarked={bookmarkedIds.has(pendingPost.id)}
          onSave={savePost}
          onClose={() => setPendingPost(null)}
        />
      )}
    </div>
  );
}