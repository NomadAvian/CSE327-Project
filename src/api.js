// sends HTTP requests from react to express
// react page -> api.js -> server file -> server/db.js -> mysql

const BASE_URL = '/api';

async function request(path, { method = 'GET', body } = {}) {
  const response = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });

  if (!response.ok) {
    let message = `API ${method} ${path} failed with status ${response.status}`;
    try {
      const data = await response.json();
      if (data?.error) message = data.error;
    } catch {
      // response had no JSON body – keep the generic message
    }
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }

  if (response.status === 204) return null;
  return response.json();
}

// Responses may be wrapped ({ notes } / { note }) or be the raw rows,
// depending on how the server-side CRUD returns them.
export async function listNotes() {
  const data = await request('/notes');
  if (Array.isArray(data)) return data;
  return data?.notes ?? [];
}

export async function readNote(id) {
  const data = await request(`/notes/${id}`);
  return data?.note ?? data ?? null;
}

export async function saveNote(payload) {
  const data = await request('/notes', { method: 'POST', body: payload });
  return data?.note ?? data;
}

export async function updateNote(id, payload) {
  const data = await request(`/notes/${id}`, { method: 'PUT', body: payload });
  return data?.note ?? data;
}

export async function renameNote(id, title) {
  return updateNote(id, { title });
}

export async function deleteNote(id) {
  await request(`/notes/${id}`, { method: 'DELETE' });
}
