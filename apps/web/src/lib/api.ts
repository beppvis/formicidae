import type { AuthResponse, BoardMeta, OgData, User } from '@formicidae/types';

const API_BASE = import.meta.env.VITE_API_URL || '/api';

function getToken(): string | null {
  return localStorage.getItem('formicidae_token');
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || `Request failed (${res.status})`);
  }

  return res.json() as Promise<T>;
}

export const api = {
  auth: {
    register: (email: string, password: string) =>
      request<AuthResponse>('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      }),
    login: (email: string, password: string) =>
      request<AuthResponse>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      }),
    me: () => request<{ user: User }>('/auth/me'),
  },
  boards: {
    list: () => request<{ boards: BoardMeta[] }>('/boards'),
    create: (title: string, cover?: string, id?: string) =>
      request<{ board: BoardMeta }>('/boards', {
        method: 'POST',
        body: JSON.stringify({ title, cover, id }),
      }),
    get: (id: string) => request<{ board: BoardMeta }>(`/boards/${id}`),
    update: (id: string, data: { title?: string; cover?: string }) =>
      request<{ board: BoardMeta }>(`/boards/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),
    delete: (id: string) =>
      request<{ deleted: boolean }>(`/boards/${id}`, { method: 'DELETE' }),
    join: (id: string) =>
      request<{ board: BoardMeta }>(`/boards/${id}/join`, { method: 'POST' }),
    exportBoard: (id: string) =>
      request<{ board: unknown; files: Record<string, string> }>(`/boards/${id}/export`),
  },
  og: {
    fetch: (url: string) =>
      request<OgData>(`/og?url=${encodeURIComponent(url)}`),
  },
};
