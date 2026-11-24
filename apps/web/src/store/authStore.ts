import { create } from 'zustand';
import type { User } from '@formicidae/types';
import { api } from '../lib/api';

interface AuthState {
  user: User | null;
  token: string | null;
  loading: boolean;
  error: string | null;
  init: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string) => Promise<void>;
  logout: () => void;
  enterLocalMode: () => void;
}

const LOCAL_USER: User = {
  id: 'local-user',
  email: 'local@formicidae.app',
  createdAt: new Date().toISOString(),
};

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: localStorage.getItem('formicidae_token'),
  loading: false,
  error: null,

  init: async () => {
    const token = localStorage.getItem('formicidae_token');
    const localMode = localStorage.getItem('formicidae_local_mode') === 'true';
    if (localMode) {
      set({ user: LOCAL_USER, token: null });
      return;
    }
    if (!token) return;
    set({ loading: true });
    try {
      const { user } = await api.auth.me();
      set({ user, token, loading: false });
    } catch {
      localStorage.removeItem('formicidae_token');
      set({ user: null, token: null, loading: false });
    }
  },

  login: async (email, password) => {
    set({ loading: true, error: null });
    try {
      const { token, user } = await api.auth.login(email, password);
      localStorage.removeItem('formicidae_local_mode');
      localStorage.setItem('formicidae_token', token);
      set({ token, user, loading: false });
    } catch (err) {
      set({ error: (err as Error).message, loading: false });
      throw err;
    }
  },

  register: async (email, password) => {
    set({ loading: true, error: null });
    try {
      const { token, user } = await api.auth.register(email, password);
      localStorage.removeItem('formicidae_local_mode');
      localStorage.setItem('formicidae_token', token);
      set({ token, user, loading: false });
    } catch (err) {
      set({ error: (err as Error).message, loading: false });
      throw err;
    }
  },

  logout: () => {
    localStorage.removeItem('formicidae_token');
    localStorage.removeItem('formicidae_local_mode');
    set({ user: null, token: null });
  },

  enterLocalMode: () => {
    localStorage.setItem('formicidae_local_mode', 'true');
    set({ user: LOCAL_USER, token: null, error: null });
  },
}));
