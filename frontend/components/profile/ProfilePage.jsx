import { useEffect, useState } from "react";
import { getProfile, logOut, toggleFollow } from "../../api.js";
import placeholderAvatar from "../../assets/profile-placeholder.png";
import "./ProfilePage.css";

function profileIdFromPath() {
  const match = window.location.pathname.match(/^\/profile\/([^/]+)$/);
  return match ? decodeURIComponent(match[1]) : "me";
}

export default function ProfilePage() {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [followError, setFollowError] = useState("");
  const [followBusy, setFollowBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const data = await getProfile(profileIdFromPath());
        if (!cancelled) setProfile(data);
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

  function goBack() {
    window.location.assign(profile?.isSelf ? "/workspace/default" : "/blog");
  }

  function browseNotes() {
    if (!profile) return;
    window.location.assign(`/blog?author=${encodeURIComponent(profile.username)}`);
  }

  async function toggleFollowPerson() {
    if (!profile || followBusy) return;
    setFollowBusy(true);
    setFollowError("");
    try {
      const { following } = await toggleFollow(profile.id);
      setProfile((current) => ({
        ...current,
        following,
        followers: Math.max(0, current.followers + (following ? 1 : -1)),
      }));
    } catch (err) {
      setFollowError(err.message);
    } finally {
      setFollowBusy(false);
    }
  }

  async function signOut() {
    try {
      await logOut();
      window.location.assign("/login");
    } catch (err) {
      setError(err.message);
    }
  }

  if (loading) {
    return (
      <main className="profile-page">
        <p className="profile-status" role="status">Loading profile…</p>
      </main>
    );
  }

  if (error || !profile) {
    return (
      <main className="profile-page">
        <section className="profile-card">
          <button type="button" className="profile-back" aria-label="Go back" onClick={goBack}>
            ←
          </button>
          <p className="profile-status" role="status">{error || "Profile not found."}</p>
        </section>
      </main>
    );
  }

  return (
    <main className="profile-page">
      <section className="profile-card" aria-labelledby="profile-name">
        <button type="button" className="profile-back" aria-label="Go back" title="Go back" onClick={goBack}>
          ←
        </button>

        <img
          className="profile-avatar"
          src={placeholderAvatar}
          alt="Profile picture placeholder"
          width="112"
          height="112"
        />

        <h1 id="profile-name" className="profile-name">{profile.username}</h1>

        <dl className="profile-stats">
          <div className="profile-stat">
            <dd>{profile.followers}</dd>
            <dt>Followers</dt>
          </div>
          <div className="profile-stat" title="People who bookmarked one of these posts">
            <dd>{profile.saves}</dd>
            <dt>Saves</dt>
          </div>
        </dl>

        {profile.isSelf && (
          <dl className="profile-details">
            <div>
              <dt>Name</dt>
              <dd>{profile.username}</dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd>{profile.email}</dd>
            </div>
          </dl>
        )}

        <div className="profile-actions">
          {!profile.isSelf && (
            <>
              <button type="button" className="profile-browse" onClick={browseNotes}>
                Browse Notes
              </button>
              <button
                type="button"
                className={`profile-follow${profile.following ? " is-following" : ""}`}
                aria-pressed={profile.following}
                disabled={followBusy}
                onClick={toggleFollowPerson}
              >
                {profile.following ? "Following" : "Follow"}
              </button>
            </>
          )}
          {profile.isSelf && (
            <button type="button" className="profile-signout" onClick={signOut}>
              Sign out
            </button>
          )}
        </div>
        {followError && (
          <p className="profile-action-error" role="alert">{followError}</p>
        )}
      </section>
    </main>
  );
}
