import React from 'react';
import {
  CheckSquare,
  File,
  FileText,
  Image,
  LayoutGrid,
  Link2,
  MoveUpRight,
  Square,
} from 'lucide-react';
import type { WidgetType } from '@formicidae/types';

interface LeftPaletteProps {
  onAddAtCenter: (type: WidgetType) => void;
  onStartConnectMode: () => void;
}

const PALETTE_ITEMS: {
  type: WidgetType;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { type: 'note',  label: 'Note',        icon: FileText },
  { type: 'image', label: 'Image',       icon: Image },
  { type: 'pdf',   label: 'PDF',         icon: File },
  { type: 'link',  label: 'Link',        icon: Link2 },
  { type: 'todo',  label: 'To-do list',  icon: CheckSquare },
  { type: 'board', label: 'Board',       icon: LayoutGrid },
  { type: 'color', label: 'Color block', icon: Square },
];

export const LeftPalette: React.FC<LeftPaletteProps> = ({
  onAddAtCenter,
  onStartConnectMode,
}) => {
  return (
    <div className="absolute left-3.5 top-1/2 -translate-y-1/2 z-30 w-[48px] bg-white border border-[#e1e1e1] rounded-[10px] shadow-toolbar py-1.5 px-1 flex flex-col items-center gap-0.5">
      {PALETTE_ITEMS.map(({ type, label, icon: Icon }) => (
        <div key={type} className="relative group/tip">
          <button
            type="button"
            draggable
            onDragStart={(e) => {
              e.dataTransfer.setData('application/formicidae-widget', type);
              e.dataTransfer.effectAllowed = 'copy';
            }}
            onClick={() => onAddAtCenter(type)}
            className="w-10 h-10 rounded-[8px] flex items-center justify-center text-[#555555] hover:bg-[#f0efed] hover:text-[#111111] active:bg-[#e8e7e4] transition-colors cursor-grab active:cursor-grabbing"
          >
            <Icon className="w-[18px] h-[18px]" />
          </button>
          {/* Milanote-style delayed tooltip */}
          <div className="pointer-events-none absolute left-[calc(100%+10px)] top-1/2 -translate-y-1/2 px-2 py-1 rounded-[4px] bg-[#1a1a1a] text-white text-[12px] whitespace-nowrap opacity-0 group-hover/tip:opacity-100 transition-opacity duration-150 delay-300 shadow-md z-50">
            {label}
          </div>
        </div>
      ))}

      <div className="w-7 h-px bg-[#e5e5e3] my-1" />

      <div className="relative group/tip">
        <button
          type="button"
          onClick={onStartConnectMode}
          className="w-10 h-10 rounded-[8px] flex items-center justify-center text-[#555555] hover:bg-[#f0efed] hover:text-[#111111] active:bg-[#e8e7e4] transition-colors"
        >
          <MoveUpRight className="w-[18px] h-[18px]" />
        </button>
        <div className="pointer-events-none absolute left-[calc(100%+10px)] top-1/2 -translate-y-1/2 px-2 py-1 rounded-[4px] bg-[#1a1a1a] text-white text-[12px] whitespace-nowrap opacity-0 group-hover/tip:opacity-100 transition-opacity duration-150 delay-300 shadow-md z-50">
          Arrow / Line
        </div>
      </div>
    </div>
  );
};
