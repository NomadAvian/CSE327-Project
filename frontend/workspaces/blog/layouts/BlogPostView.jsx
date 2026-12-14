import { useEffect, useState } from "react";
import { createComment, listComments } from "../../../api.js";
import { renderNote } from "../../../../backend/renderer/RenderStrategy.js";
import VoteButtons from "../votes/VoteButtons.jsx";

function formatDate(value) {
  if (!value) return "";
  const date = new Date(value.length === 10 ? `${value}T00:00:00` : value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function renderPostContent(content, format, title) {
  const rendered = renderNote(content ?? "", format ?? "markdown");
  const document = new DOMParser().parseFromString(rendered, "text/html");
  const firstContentNode = [...document.body.childNodes].find((node) => {
    if (node.nodeType === Node.TEXT_NODE) return Boolean(node.textContent.trim());
    return node.nodeType !== Node.COMMENT_NODE;
  });

  if (
    firstContentNode instanceof Element &&
    /^H[1-6]$/.test(firstContentNode.tagName) &&
    firstContentNode.textContent.trim().replace(/\s+/g, " ").toLowerCase() ===
      String(title ?? "").trim().replace(/\s+/g, " ").toLowerCase()
  ) {
    firstContentNode.remove();
  }

  return document.body.innerHTML;
}

export default function BlogPostView({ post, onClose, onVoted}) {
  const [comments, setComments] = useState([]);
  const [body, setBody] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [commentBusy, setCommentBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");

    listComments(post.id)
      .then((items) => {
        if (!cancelled) setComments(items);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => { cancelled = true; };
  }, [post.id]);

  async function submitComment(event) {
    event.preventDefault();
    const text = body.trim();
    if (!text || commentBusy) return;

    setCommentBusy(true);
    setError("");
    try {
      const comment = await createComment(post.id, text);
      setComments((current) => [...current, comment]);
      setBody("");
    } catch (err) {
      setError(err.message);
    } finally {
      setCommentBusy(false);
    }
  }

  const rendered = renderPostContent(post.content, post.format, post.title);

  return (
    <article className="blog-post-view">
      <header className="blog-post-view__header">
        <button
          type="button"
          className="blog-post-view__back"
          onClick={onClose}
          aria-label="Back to blog posts"
        >
          ← Back
        </button>
        <span className="blog-post-view__category">{post.category}</span>
      </header>

      <h1 className="blog-post-view__title">{post.title}</h1>
      <p className="blog-post-view__meta">
        by{" "}
        <a href={`/profile/${post.author_id}`}>{post.author}</a>
        {post.publishedAt && (
          <> · <time dateTime={post.publishedAt}>{formatDate(post.publishedAt)}</time></>
        )}
      </p>
      {Array.isArray(post.tags) && post.tags.length > 0 && (
        <ul className="blog-post-view__tags" aria-label="Tags">
          {post.tags.map((tag) => (
            <li className="blog-tag" key={tag}>{tag}</li>
          ))}
        </ul>
      )}

      <div
        className="blog-post-view__content"
        dangerouslySetInnerHTML={{ __html: rendered }}
      />

      <div className="blog-post-view__votes">
        <VoteButtons post={post} onVoted={onVoted} />
      </div>
      <section className="blog-comments" aria-labelledby="blog-comments-title">
        <h2 id="blog-comments-title">
          Comments <span>{comments.length}</span>
        </h2>

        {loading && <p className="blog-comments__status">Loading comments…</p>}
        {!loading && comments.length === 0 && (
          <p className="blog-comments__empty">No comments yet.</p>
        )}

        <ul className="blog-comments__list">
          {comments.map((comment) => (
            <li key={comment.id} className="blog-comment">
              <div className="blog-comment__header">
                <a href={`/profile/${comment.author_id}`}>{comment.author}</a>
                <time dateTime={comment.created_at}>{formatDate(comment.created_at)}</time>
              </div>
              <p>{comment.body}</p>
            </li>
          ))}
        </ul>

        <form className="blog-comment-form" onSubmit={submitComment}>
          <label htmlFor="blog-comment-body">Add a comment</label>
          <textarea
            id="blog-comment-body"
            value={body}
            onChange={(event) => setBody(event.target.value)}
            maxLength={5000}
            rows={3}
            placeholder="Write a comment…"
          />
          <button type="submit" disabled={!body.trim() || commentBusy}>
            {commentBusy ? "Posting…" : "Post comment"}
          </button>
        </form>

        {error && <p className="blog-comments__error" role="alert">{error}</p>}
      </section>
    </article>
  );
}
