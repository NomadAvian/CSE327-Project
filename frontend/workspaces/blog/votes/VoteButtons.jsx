import { useState } from "react";
import { votePost } from "../../../api.js";
import "./VoteButtons.css";

export default function VoteButtons({ post, onVoted }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function vote(type) {
    setBusy(true);
    setError("");
    try {
      onVoted(await votePost(post.id, type));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="vote-buttons" onClick={(event) => event.stopPropagation()}>
      <button
        type="button"
        className={post.myVote === 1 ? "is-active" : ""}
        aria-pressed={post.myVote === 1}
        aria-label="Upvote"
        disabled={busy}
        onClick={() => vote("up")}
      >
        👍 {post.upvotes ?? 0}
      </button>
      <button
        type="button"
        className={post.myVote === -1 ? "is-active" : ""}
        aria-pressed={post.myVote === -1}
        aria-label="Downvote"
        disabled={busy}
        onClick={() => vote("down")}
      >
        👎 {post.downvotes ?? 0}
      </button>
      {error && <span role="alert">{error}</span>}
    </div>
  );
}