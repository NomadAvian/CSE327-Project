import { useState } from "react";
import { votePost } from "../../../api.js";
import arrowUpIcon from "../../../assets/icons/arrow-up.svg?raw";
import arrowDownIcon from "../../../assets/icons/arrow-down.svg?raw";
import "./VoteButtons.css";

function ArrowIcon({ svg }) {
  return (
    <span
      className="vote-pill__icon"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}

export default function VoteButtons({ post, onVoted }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const score = (post.upvotes ?? 0) - (post.downvotes ?? 0);

  async function vote(type) {
    setBusy(true);
    setError("");
    try {
      onVoted?.(await votePost(post.id, type));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="vote-buttons" onClick={(event) => event.stopPropagation()}>
      <div className="vote-pill" role="group" aria-label="Vote on this post">
        <button
          type="button"
          className={post.myVote === 1 ? "is-active is-up" : ""}
          aria-pressed={post.myVote === 1}
          aria-label="Upvote"
          title="Upvote"
          disabled={busy}
          onClick={() => vote("up")}
        >
          <ArrowIcon svg={arrowUpIcon} />
        </button>
        <span className="vote-pill__score" aria-live="polite">{score}</span>
        <button
          type="button"
          className={post.myVote === -1 ? "is-active is-down" : ""}
          aria-pressed={post.myVote === -1}
          aria-label="Downvote"
          title="Downvote"
          disabled={busy}
          onClick={() => vote("down")}
        >
          <ArrowIcon svg={arrowDownIcon} />
        </button>
      </div>
      {error && <span className="vote-buttons__error" role="alert">{error}</span>}
    </div>
  );
}
