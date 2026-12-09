// Frontend helpers for the blog API. Put this file next to the team's api.js (or merge it into api.js).
// The components import it as '../../../api-blog.js' from frontend/workspaces/blog/layouts/ - adjust if yours lives elsewhere.

async function blogRequest(path, options = {}) {
  const res = await fetch(`/api/blog${path}`, {
    credentials: 'include', // sends the login cookie
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  // Some responses (204) have no body, so a failed JSON parse is fine here.
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
  return data;
}

// { q: 'cats', tag: '' } -> '?q=cats'   (empty values are left out)
function query(params) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') search.set(key, value);
  }
  const text = search.toString();
  return text ? `?${text}` : '';
}

const post = (path) => blogRequest(path, { method: 'POST' });

// ---- reading (works without logging in)
export const fetchPosts = (params = {}) => blogRequest(`/posts${query(params)}`); // { q, tag, author, limit, offset }
export const fetchPost = (id) => blogRequest(`/posts/${id}`);
export const fetchComments = (id) => blogRequest(`/posts/${id}/comments`);

// ---- needs login
export const fetchFeed = (params = {}) => blogRequest(`/feed${query(params)}`); // posts from authors I follow
export const fetchMyPosts = () => blogRequest('/mine');
export const publishPost = (id) => post(`/posts/${id}/publish`); // notifies the author's followers
export const votePost = (id, direction) =>
  blogRequest(`/posts/${id}/vote`, { method: 'PUT', body: JSON.stringify({ direction }) }); // 'up' | 'down' | 'none'
export const addComment = (id, body) =>
  blogRequest(`/posts/${id}/comments`, { method: 'POST', body: JSON.stringify({ body }) });
export const removeComment = (id) => blogRequest(`/comments/${id}`, { method: 'DELETE' });
export const toggleBookmark = (id) => post(`/posts/${id}/bookmark`); // -> { bookmarked }
export const toggleFollow = (authorId) => post(`/authors/${authorId}/follow`); // -> { following }

// ---- notifications
export const fetchNotifications = () => blogRequest('/notifications'); // -> { unread, notifications }
export const markNotificationRead = (id) => post(`/notifications/${id}/read`);
export const markAllNotificationsRead = () => post('/notifications/read-all');

// Opens the live connection. The server pushes a 'notification' event whenever
// someone you follow publishes. Returns a function that closes the connection.
// The browser reconnects by itself if the connection drops; onOpen runs each time it (re)connects.
export function subscribeToNotifications({ onNotification, onOpen }) {
  const source = new EventSource('/api/blog/notifications/stream');
  source.addEventListener('notification', (event) => {
    try {
      onNotification(JSON.parse(event.data));
    } catch (error) {
      console.error('Bad notification message', error);
    }
  });
  if (onOpen) source.onopen = onOpen;
  return () => source.close();
}
