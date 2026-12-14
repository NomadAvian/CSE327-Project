import bookmarkIcon from "../../../assets/icons/bookmark.svg?raw";
import VoteButtons from "../votes/VoteButtons.jsx";

function excerptFor(post) {
  if (post.excerpt) return post.excerpt;
  const text = (post.content ?? "")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/[*_`>#-]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (text.length <= 160) return text;
  return `${text.slice(0, 160).replace(/\s+\S*$/, "")}…`;
}

function formatDate(value) {
  if (!value) return "";
  const date = new Date(value.length === 10 ? `${value}T00:00:00` : value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

// The feed list. Tabs, search, and the save prompt live in BlogWorkspace.
export default function BlogFeedPage({ posts, bookmarkedIds, onRequestSave, onOpenPost, onVoted}) {
  if (!Array.isArray(posts)) {
    throw new TypeError("BlogFeedPage requires a posts array.");
  }

  if (posts.length === 0) {
    return <p className="blog-feed__empty">No posts match this filter.</p>;
  }

  return (
    <ul className="blog-feed__list">
      {posts.map((post) => {
        const bookmarked = bookmarkedIds?.has(post.id) ?? false;
        return (
          <li key={post.id}>
            <article
              className="blog-card"
              onClick={() => onOpenPost?.(post)}
            >
              <div className="blog-card__body">
                <div className="blog-card__heading">
                  <h2 className="blog-card__title">
                    <button
                      type="button"
                      className="blog-card__open"
                      onClick={(event) => {
                        event.stopPropagation();
                        onOpenPost?.(post);
                      }}
                    >
                      {post.title}
                    </button>{" "}
                    <span className="blog-card__author">
                      by{" "}
                      <a
                        className="blog-card__author-name"
                        href={`/profile/${post.author_id}`}
                        title={`View ${post.author}'s profile`}
                        onClick={(event) => event.stopPropagation()}
                      >
                        {post.author}
                      </a>
                    </span>
                  </h2>

                  <button
                    type="button"
                    className={`blog-bookmark${bookmarked ? " is-saved" : ""}`}
                    aria-pressed={bookmarked}
                    aria-label={`Save “${post.title}”`}
                    title="Save / bookmark"
                    onClick={(event) => {
                      event.stopPropagation();
                      onRequestSave(post);
                    }}
                  >
                    <span
                      className="blog-bookmark__icon"
                      aria-hidden="true"
                      dangerouslySetInnerHTML={{ __html: bookmarkIcon }}
                    />
                  </button>
                </div>

                <p className="blog-card__excerpt">{excerptFor(post)}</p>

                <div className="blog-card__footer">
                  <div className="blog-card__metadata">
                    <p className="blog-card__date">
                      <time dateTime={post.publishedAt}>{formatDate(post.publishedAt)}</time>
                      <span className="blog-card__category">{post.category}</span>
                    </p>
                    {Array.isArray(post.tags) && post.tags.length > 0 && (
                      <ul className="blog-card__tags" aria-label="Tags">
                        {post.tags.map((tag) => (
                          <li className="blog-tag" key={tag}>{tag}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <VoteButtons post={post} onVoted={onVoted} />
                </div>
              </div>
            </article>
          </li>
        );
      })}
    </ul>
  );
}
