const BASE_URL = '/api';

async function request(path, { method = 'GET', body } = {}) {
  const response = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (response.status === 204) return null;
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(data?.error ?? `Request failed (${response.status})`);
    error.status = response.status;
    throw error;
  }
  return data;
}

export const signUp = (payload) => request('/auth/signup', { method: 'POST', body: payload });
export const logIn = (payload) => request('/auth/login', { method: 'POST', body: payload });
export const logOut = () => request('/auth/logout', { method: 'POST' });
export const getCurrentUser = () => request('/auth/me');
