// calls andesite api routes
const BASE_URL = '/api';

// helper function
async function request(path, { method = 'GET', body } = {}) {
  const response = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (response.status === 204) return null;
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(data?.error ?? `request failed (${response.status})`);
    error.status = response.status;
    throw error;
  }
  return data;
}

// auth + session requests
export const signUp = (payload) => request('/auth/signup', { method: 'POST', body: payload });
export const logIn = (payload) => request('/auth/login', { method: 'POST', body: payload });
export const logOut = () => request('/auth/logout', { method: 'POST' });
export const getCurrentUser = () => request('/auth/me');

// vault + folder apis
export async function listVaults() {
  return (await request('/vaults')).vaults;
}
export async function createVault(name) {
  return (await request('/vaults', { method: 'POST', body: { name } })).vault;
}
export async function renameVault(vaultId, name) {
  return (await request(`/vaults/${vaultId}`, { method: 'PUT', body: { name } })).vault;
}
export async function deleteVault(vaultId) {
  return request(`/vaults/${vaultId}`, { method: 'DELETE' });
}
export async function listFolders(vaultId) {
  return (await request(`/vaults/${vaultId}/folders`)).folders;
}
export async function createFolder(vaultId, payload) {
  return (await request(`/vaults/${vaultId}/folders`, { method: 'POST', body: payload })).folder;
}
export async function renameFolder(vaultId, folderId, name) {
  return (await request(`/vaults/${vaultId}/folders/${folderId}`, { method: 'PUT', body: { name } })).folder;
}
export function moveFolder(vaultId, folderId, parentFolderId) {
  return request(`/vaults/${vaultId}/folders/${folderId}/move`, {
    method: 'POST',
    body: { parentFolderId },
  });
}
export function deleteFolder(vaultId, folderId) {
  return request(`/vaults/${vaultId}/folders/${folderId}`, { method: 'DELETE' });
}


// note apis
export async function listNotes(vaultId) {
  return (await request(`/vaults/${vaultId}/notes`)).notes;
}
export function searchNotes(vaultId, query) {
  return request(`/vaults/${vaultId}/search?q=${encodeURIComponent(query)}`);
}
export async function createNote(vaultId, payload) {
  return (await request(`/vaults/${vaultId}/notes`, { method: 'POST', body: payload })).note;
}
export async function updateNote(vaultId, id, payload) {
  return (await request(`/vaults/${vaultId}/notes/${id}`, { method: 'PUT', body: payload })).note;
}
export function moveNote(vaultId, id, fromFolderId, toFolderId) {
  return request(`/vaults/${vaultId}/notes/${id}/move`, {
    method: 'POST',
    body: { fromFolderId, toFolderId },
  });
}
export function permanentlyDeleteNote(vaultId, id) {
  return request(`/vaults/${vaultId}/notes/${id}`, { method: 'DELETE' });
}
export function emptyTrash(vaultId) {
  return request(`/vaults/${vaultId}/trash`, { method: 'DELETE' });
}

// blog apis
export async function listPosts() {
  const { posts } = await request('/blog/posts');
  return posts.map((post) => ({
    ...post,
    publishedAt: post.published_at,
  }));
}
export async function getPost(postId) {
  const { post } = await request(`/blog/posts/${postId}`);
  return { ...post, publishedAt: post.published_at };
}
export function votePost(postId, type) {
  return request(`/blog/posts/${postId}/vote`, { method: 'POST', body: { type } });
}
export async function publishNote(vaultId, noteId, payload = {}) {
  return (await request('/blog/posts/publish', {
    method: 'POST',
    body: { vaultId, noteId, ...payload },
  })).post;
}
export async function unpublishNote(vaultId, noteId) {
  return (await request('/blog/posts/unpublish', {
    method: 'POST',
    body: { vaultId, noteId },
  })).post;
}
export async function listComments(postId) {
  return (await request(`/blog/posts/${postId}/comments`)).comments;
}
export async function createComment(postId, body) {
  return (await request(`/blog/posts/${postId}/comments`, {
    method: 'POST',
    body: { body },
  })).comment;
}
export function toggleBookmark(postId, vaultId = null) {
  return request(`/blog/posts/${postId}/bookmark`, {
    method: 'POST',
    body: vaultId == null ? {} : { vaultId },
  });
}
export async function getProfile(id = 'me') {
  return (await request(`/blog/profile/${id}`)).profile;
}
export function toggleFollow(authorId) {
  return request(`/blog/authors/${authorId}/follow`, { method: 'POST' });
}
export async function listFollowing() {
  return (await request('/blog/following')).following;
}


// notification APIs
export async function listNotifications() {
  const { notifications } = await request('/notifications');
  return notifications;
}

export function markNotificationAsRead(id) {
  return request(`/notifications/${id}/read`, {
    method: 'PATCH',
  });
}

export function markAllNotificationsAsRead() {
  return request('/notifications/read-all', {
    method: 'PATCH',
  });
}