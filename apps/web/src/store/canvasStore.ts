import { create } from 'zustand';
import type { BoardMeta } from '@formicidae/types';

export interface Viewport {
  x: number;
  y: number;
  scale: number;
}

interface CanvasStoreState {
  viewport: Viewport;
  selectedIds: string[];
  connectingFromId: string | null;
  sidebarCollapsed: boolean;
  boards: BoardMeta[];
  breadcrumbs: { id: string; title: string }[];

  setViewport: (vp: Viewport) => void;
  setSelectedIds: (ids: string[]) => void;
  toggleSelectedId: (id: string) => void;
  setConnectingFromId: (id: string | null) => void;
  toggleSidebar: () => void;
  setBoards: (boards: BoardMeta[]) => void;
  upsertBoard: (board: BoardMeta) => void;
  pushBreadcrumb: (item: { id: string; title: string }) => void;
  setBreadcrumbs: (items: { id: string; title: string }[]) => void;
}

const LOCAL_BOARDS_KEY = 'formicidae_local_boards';

function loadInitialBoards(): BoardMeta[] {
  try {
    const raw = localStorage.getItem(LOCAL_BOARDS_KEY);
    if (raw) return JSON.parse(raw) as BoardMeta[];
  } catch {
    // ignore
  }
  const defaultBoard: BoardMeta = {
    id: 'welcome-board',
    title: 'Project Alpha',
    cover: '#6366f1',
    ownerId: 'local-user',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    memberIds: ['local-user'],
  };
  localStorage.setItem(LOCAL_BOARDS_KEY, JSON.stringify([defaultBoard]));
  return [defaultBoard];
}

export const useCanvasStore = create<CanvasStoreState>((set) => ({
  viewport: { x: 0, y: 0, scale: 1 },
  selectedIds: [],
  connectingFromId: null,
  sidebarCollapsed: false,
  boards: loadInitialBoards(),
  breadcrumbs: [],

  setViewport: (viewport) => set({ viewport }),
  setSelectedIds: (selectedIds) => set({ selectedIds }),
  toggleSelectedId: (id) =>
    set((s) => ({
      selectedIds: s.selectedIds.includes(id)
        ? s.selectedIds.filter((x) => x !== id)
        : [...s.selectedIds, id],
    })),
  setConnectingFromId: (connectingFromId) => set({ connectingFromId }),
  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  setBoards: (boards) => {
    localStorage.setItem(LOCAL_BOARDS_KEY, JSON.stringify(boards));
    set({ boards });
  },
  upsertBoard: (board) =>
    set((s) => {
      const idx = s.boards.findIndex((b) => b.id === board.id);
      const next =
        idx >= 0
          ? s.boards.map((b) => (b.id === board.id ? board : b))
          : [board, ...s.boards];
      localStorage.setItem(LOCAL_BOARDS_KEY, JSON.stringify(next));
      return { boards: next };
    }),
  pushBreadcrumb: (item) =>
    set((s) => {
      const existingIdx = s.breadcrumbs.findIndex((b) => b.id === item.id);
      if (existingIdx >= 0) {
        return { breadcrumbs: s.breadcrumbs.slice(0, existingIdx + 1) };
      }
      return { breadcrumbs: [...s.breadcrumbs, item] };
    }),
  setBreadcrumbs: (breadcrumbs) => set({ breadcrumbs }),
}));
