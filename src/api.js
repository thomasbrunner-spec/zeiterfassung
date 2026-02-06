const BASE = '/api';

async function request(method, path, body) {
  const opts = {
    method,
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
  };
  if (body) opts.body = JSON.stringify(body);
  const res = await fetch(BASE + path, opts);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Fehler');
  return data;
}

// Auth
export const authStatus = () => request('GET', '/auth/status');
export const authSetup = (username, password) => request('POST', '/auth/setup', { username, password });
export const authLogin = (username, password) => request('POST', '/auth/login', { username, password });
export const authLogout = () => request('POST', '/auth/logout');
export const authMe = () => request('GET', '/auth/me');

// Projects
export const getProjects = () => request('GET', '/projects');
export const createProject = (p) => request('POST', '/projects', p);
export const updateProject = (id, p) => request('PUT', `/projects/${id}`, p);
export const deleteProject = (id) => request('DELETE', `/projects/${id}`);

// Entries
export const getEntries = () => request('GET', '/entries');
export const createEntry = (e) => request('POST', '/entries', e);
export const updateEntry = (id, e) => request('PUT', `/entries/${id}`, e);
export const deleteEntry = (id) => request('DELETE', `/entries/${id}`);
export const markBilled = (ids) => request('POST', '/entries/mark-billed', { ids });
export const markUnbilled = (ids) => request('POST', '/entries/mark-unbilled', { ids });

// Backup
export const exportBackup = () => request('GET', '/backup/export');
export const importBackup = (data) => request('POST', '/backup/import', data);
