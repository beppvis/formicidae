import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LayoutGrid, LogOut, Plus, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { useAuthStore } from '../store/authStore';
import { useCanvasStore } from '../store/canvasStore';

const BOARD_COVERS = ['#6366f1', '#ec4899', '#10b981', '#f59e0b', '#3b82f6', '#8b5cf6'];

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const token = useAuthStore((s) => s.token);
  const logout = useAuthStore((s) => s.logout);

  const boards = useCanvasStore((s) => s.boards);
  const setBoards = useCanvasStore((s) => s.setBoards);
  const upsertBoard = useCanvasStore((s) => s.upsertBoard);

  const [creating, setCreating] = useState(false);
  const [newTitle, setNewTitle] = useState('');

  useEffect(() => {
    if (!token) return;
    api.boards
      .list()
      .then(({ boards: remote }) => {
        if (remote.length > 0) setBoards(remote);
      })
      .catch(() => {
        // Keep local boards if offline
      });
  }, [setBoards, token]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim() || 'Untitled Board';
    const cover = BOARD_COVERS[boards.length % BOARD_COVERS.length];
    const id = `b-${Math.random().toString(36).slice(2, 10)}`;

    if (token) {
      try {
        const { board } = await api.boards.create(title, cover, id);
        upsertBoard(board);
        setNewTitle('');
        setCreating(false);
        navigate(`/board/${board.id}`);
        return;
      } catch {
        // fallback to local
      }
    }

    const localBoard = {
      id,
      title,
      cover,
      ownerId: user?.id || 'local-user',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      memberIds: [user?.id || 'local-user'],
    };
    upsertBoard(localBoard);
    setNewTitle('');
    setCreating(false);
    navigate(`/board/${id}`);
  };

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (token) {
      api.boards.delete(id).catch(() => {});
    }
    setBoards(boards.filter((b) => b.id !== id));
  };

  return (
    <div className="min-h-screen bg-[#f9f9f7] flex flex-col">
      <header className="h-14 px-6 bg-white border-b border-[#e5e5e3] flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="w-7 h-7 rounded-md bg-[#1a1a1a] text-white text-sm font-bold flex items-center justify-center">
            F
          </span>
          <span className="font-semibold text-[16px] text-[#111827]">Formicidae</span>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs text-[#6b7280]">{user?.email || 'Local mode'}</span>
          <button
            type="button"
            onClick={() => {
              logout();
              navigate('/login');
            }}
            className="px-2.5 py-1.5 rounded text-xs text-gray-600 hover:bg-gray-100 flex items-center gap-1"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign out</span>
          </button>
        </div>
      </header>

      <main className="max-w-5xl w-full mx-auto px-6 py-10">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-xl font-semibold text-[#111827]">Your Boards</h1>
            <p className="text-xs text-[#6b7280] mt-0.5">
              Visual project planning with open JSON + Markdown storage
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCreating(true)}
            className="px-3.5 py-2 rounded-[6px] bg-[#1a1a1a] text-white text-[13px] font-medium flex items-center gap-1.5 hover:bg-[#333] transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>New Board</span>
          </button>
        </div>

        {creating && (
          <form
            onSubmit={handleCreate}
            className="mb-6 p-4 bg-white rounded-[6px] border border-[#e1e1e1] shadow-card flex items-center gap-3 max-w-md"
          >
            <input
              autoFocus
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Board name…"
              className="flex-1 text-sm px-3 py-1.5 rounded border border-gray-200 outline-none focus:border-[#1a73e8]"
            />
            <button
              type="submit"
              className="px-3 py-1.5 rounded bg-[#1a1a1a] text-white text-xs font-medium"
            >
              Create
            </button>
            <button
              type="button"
              onClick={() => setCreating(false)}
              className="px-2 py-1.5 rounded text-xs text-gray-500 hover:bg-gray-100"
            >
              Cancel
            </button>
          </form>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
          {boards.map((board) => (
            <div
              key={board.id}
              onClick={() => navigate(`/board/${board.id}`)}
              className="group bg-white rounded-[6px] border border-[#e1e1e1] shadow-card hover:shadow-card-hover hover:border-[#c8c8c8] transition-all cursor-pointer overflow-hidden flex flex-col h-[170px]"
            >
              <div
                style={{ backgroundColor: board.cover || '#6366f1' }}
                className="h-[104px] flex items-center justify-center text-white/90 relative"
              >
                <LayoutGrid className="w-8 h-8" />
                {boards.length > 1 && (
                  <button
                    type="button"
                    onClick={(e) => handleDelete(e, board.id)}
                    title="Delete board"
                    className="absolute top-2 right-2 p-1.5 rounded bg-black/20 text-white opacity-0 group-hover:opacity-100 hover:bg-red-600 transition-all"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <div className="p-3 flex-1 flex flex-col justify-between">
                <div className="text-[14px] font-semibold text-[#111827] truncate">
                  {board.title}
                </div>
                <div className="text-[11px] text-[#9ca3af]">
                  Updated {new Date(board.updatedAt).toLocaleDateString()}
                </div>
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
};
