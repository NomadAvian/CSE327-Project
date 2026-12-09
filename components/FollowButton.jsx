import { useEffect, useState } from 'react';
import { toggleFollow } from '../../../api-blog.js';
import './FollowButton.css';

// Follow / unfollow an author. Following adds you to that author's observers,
// so you are notified whenever they publish a new post.
export default function FollowButton({ authorId, initialFollowing = false, onChange }) {
  const [following, setFollowing] = useState(initialFollowing);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => setFollowing(initialFollowing), [initialFollowing]);

  async function handleClick() {
    setBusy(true);
    setError('');
    try {
      const result = await toggleFollow(authorId);
      setFollowing(result.following);
      onChange?.(result.following);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="follow-button-wrap">
      <button
        type="button"
        className={`follow-button${following ? ' follow-button--on' : ''}`}
        aria-pressed={following}
        disabled={busy}
        onClick={handleClick}
      >
        {following ? 'Following' : 'Follow'}
      </button>
      {error && <span className="follow-button__error" role="alert">{error}</span>}
    </span>
  );
}
