import React, { useState } from 'react';
import { ArrowRight, LayoutGrid } from 'lucide-react';
import type { AnyWidget, BoardWidget as BoardWidgetType } from '@formicidae/types';

interface BoardWidgetProps {
  widget: BoardWidgetType;
  onUpdate: (id: string, patch: Partial<AnyWidget>) => void;
  onOpenBoard: (boardId: string, label: string) => void;
}

export const BoardWidget: React.FC<BoardWidgetProps> = ({
  widget,
  onUpdate,
  onOpenBoard,
}) => {
  const [editingLabel, setEditingLabel] = useState(false);

  return (
    <div className="w-full h-full flex flex-col overflow-hidden rounded-[5px]">
      {/* Solid Color Cover — draggable; double-click to open */}
      <div
        onDoubleClick={(e) => {
          e.stopPropagation();
          onOpenBoard(widget.boardId, widget.label);
        }}
        title="Drag to move · Double-click to open"
        style={{ backgroundColor: widget.cover || '#6366f1' }}
        className="w-full h-[96px] flex items-center justify-center text-white/90 hover:brightness-95 transition-all relative"
      >
        <LayoutGrid className="w-7 h-7 pointer-events-none" />
      </div>

      {/* Footer Info */}
      <div className="px-3 py-2.5 flex items-center justify-between gap-2 bg-white flex-1">
        {editingLabel ? (
          <input
            autoFocus
            type="text"
            value={widget.label}
            onChange={(e) => onUpdate(widget.id, { label: e.target.value })}
            onBlur={() => setEditingLabel(false)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === 'Escape') setEditingLabel(false);
            }}
            className="text-[14px] font-semibold text-[#111827] bg-transparent outline-none border-b border-blue-500 w-full"
          />
        ) : (
          <div
            onDoubleClick={(e) => {
              e.stopPropagation();
              setEditingLabel(true);
            }}
            className="min-w-0 flex-1"
          >
            <div className="text-[14px] font-semibold text-[#111827] truncate">
              {widget.label || 'Untitled Board'}
            </div>
            <div className="text-[11px] text-[#9ca3af]">Double-click cover to open</div>
          </div>
        )}

        <button
          type="button"
          title="Open board"
          onClick={() => onOpenBoard(widget.boardId, widget.label)}
          className="p-1 rounded hover:bg-gray-100 text-gray-400 hover:text-gray-800 transition-colors"
        >
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
