import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Home,
  LayoutGrid,
  LogOut,
  Plus,
} from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { useCanvasStore } from '../../store/canvasStore';

interface SidebarProps {
  activeBoardId: string;
  onCreateBoard: () => void;
  onExportBoard: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeBoardId,
  onCreateBoard,
  onExportBoard,
}) => {
  const navigate = useNavigate();
  const boards = useCanvasStore((s) => s.boards);
  const collapsed = useCanvasStore((s) => s.sidebarCollapsed);
  const toggleSidebar = useCanvasStore((s) => s.toggleSidebar);
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);

  if (collapsed) {
    return (
      <button
        type="button"
        onClick={toggleSidebar}
        title="Expand sidebar"
        className="w-8 h-full bg-[#f7f7f5] border-r border-[#e5e5e3] flex items-start justify-center pt-3 text-gray-500 hover:text-gray-900 hover:bg-[#ececea] transition-colors shrink-0"
      >
        <ChevronRight className="w-4 h-4" />
      </button>
    );
  }

  return (
    <aside className="w-[240px] h-full bg-[#f7f7f5] border-r border-[#e5e5e3] flex flex-col shrink-0 select-none">
      {/* Header */}
      <div className="h-11 px-3 flex items-center justify-between border-b border-[#e5e5e3]">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="flex items-center gap-2 font-semibold text-[14px] text-[#111827] hover:opacity-80"
        >
          <span className="w-5 h-5 rounded bg-[#1a1a1a] text-white text-[11px] flex items-center justify-center font-bold">
            F
          </span>
          <span>Formicidae</span>
        </button>
        <button
          type="button"
          onClick={toggleSidebar}
          title="Collapse sidebar"
          className="p-1 rounded hover:bg-[#ececea] text-gray-500 hover:text-gray-800"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
      </div>

      {/* Navigation */}
      <div className="flex-1 overflow-y-auto p-2 flex flex-col gap-1">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="h-8 px-2 rounded-[4px] flex items-center gap-2 text-[12px] text-[#4b5563] hover:bg-[#ececea] hover:text-[#111827]"
        >
          <Home className="w-3.5 h-3.5" />
          <span>All Boards</span>
        </button>

        <div className="mt-2 mb-1 px-2 flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#9ca3af]">
            My Boards
          </span>
          <button
            type="button"
            onClick={onCreateBoard}
            title="New board"
            className="p-0.5 rounded hover:bg-[#ececea] text-gray-500 hover:text-gray-900"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        {boards.map((b) => {
          const active = b.id === activeBoardId;
          return (
            <button
              key={b.id}
              type="button"
              onClick={() => navigate(`/board/${b.id}`)}
              className={[
                'h-8 px-2 rounded-[4px] flex items-center gap-2 text-[12px] text-left transition-colors relative',
                active
                  ? 'bg-[#ececea] font-medium text-[#111827]'
                  : 'text-[#4b5563] hover:bg-[#ececea] hover:text-[#111827]',
              ].join(' ')}
            >
              {active && (
                <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] bg-[#1a1a1a] rounded-r" />
              )}
              <LayoutGrid
                className="w-3.5 h-3.5 shrink-0"
                style={{ color: b.cover || '#6366f1' }}
              />
              <span className="truncate">{b.title}</span>
            </button>
          );
        })}
      </div>

      {/* Bottom Utility Actions */}
      <div className="p-2 border-t border-[#e5e5e3] flex flex-col gap-1">
        <button
          type="button"
          onClick={onExportBoard}
          className="h-8 px-2 rounded-[4px] flex items-center gap-2 text-[12px] text-[#4b5563] hover:bg-[#ececea] hover:text-[#111827]"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export JSON + Markdown</span>
        </button>

        <div className="h-8 px-2 flex items-center justify-between text-[11px] text-[#6b7280]">
          <span className="truncate">{user?.email || 'Local mode'}</span>
          <button
            type="button"
            onClick={() => {
              logout();
              navigate('/login');
            }}
            title="Sign out"
            className="p-1 rounded hover:bg-[#ececea] text-gray-500 hover:text-red-600"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </aside>
  );
};
