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

// note related requests
export async function listNotes() {
  return (await request('/notes')).notes;
}
export async function createNote(payload) {
  return (await request('/notes', { method: 'POST', body: payload })).note;
}
export async function updateNote(id, payload) {
  return (await request(`/notes/${id}`, { method: 'PUT', body: payload })).note;
}
export function deleteNote(id) {
  return request(`/notes/${id}`, { method: 'DELETE' });
}
