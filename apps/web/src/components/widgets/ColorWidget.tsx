import React, { useState } from 'react';
import type { AnyWidget, ColorWidget as ColorWidgetType } from '@formicidae/types';

interface ColorWidgetProps {
  widget: ColorWidgetType;
  onUpdate: (id: string, patch: Partial<AnyWidget>) => void;
}

export const ColorWidget: React.FC<ColorWidgetProps> = ({ widget, onUpdate }) => {
  const [editing, setEditing] = useState(false);

  return (
    <div
      className="w-full h-full p-3 flex items-start"
      onDoubleClick={(e) => {
        e.stopPropagation();
        setEditing(true);
      }}
    >
      {editing ? (
        <input
          autoFocus
          type="text"
          value={widget.label}
          onChange={(e) => onUpdate(widget.id, { label: e.target.value })}
          onBlur={() => setEditing(false)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === 'Escape') setEditing(false);
          }}
          placeholder="Section label…"
          className="text-[12px] font-medium text-[#4b5563] bg-white/70 px-2 py-0.5 rounded outline-none border border-blue-400"
        />
      ) : (
        <span className="text-[12px] font-medium text-[#6b7280] select-none">
          {widget.label || 'Double-click to label'}
        </span>
      )}
    </div>
  );
};
