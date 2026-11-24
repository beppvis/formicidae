import React, { useRef, useState } from 'react';
import { ImagePlus } from 'lucide-react';
import type { AnyWidget, ImageWidget as ImageWidgetType } from '@formicidae/types';

interface ImageWidgetProps {
  widget: ImageWidgetType;
  onUpdate: (id: string, patch: Partial<AnyWidget>) => void;
}

export const ImageWidget: React.FC<ImageWidgetProps> = ({ widget, onUpdate }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);

  const loadFile = (file: File) => {
    if (!file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdate(widget.id, { src: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div
      className="w-full h-full flex flex-col overflow-hidden rounded-[5px]"
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        const file = e.dataTransfer.files?.[0];
        if (file) loadFile(file);
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) loadFile(file);
        }}
      />

      {widget.src ? (
        <>
          <div className="flex-1 min-h-[140px] bg-gray-100 overflow-hidden">
            <img
              src={widget.src}
              alt={widget.caption || 'Uploaded image'}
              className="w-full h-full object-cover pointer-events-none"
            />
          </div>
          <input
            type="text"
            value={widget.caption}
            onChange={(e) => onUpdate(widget.id, { caption: e.target.value })}
            placeholder="Add a caption…"
            className="w-full px-3 py-2 text-[12px] text-[#6b7280] bg-white border-t border-gray-100 outline-none focus:text-[#111827]"
          />
        </>
      ) : (
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className={[
            'flex-1 min-h-[180px] m-2 rounded-[4px] border-2 border-dashed flex flex-col items-center justify-center gap-2 text-xs transition-colors',
            dragOver
              ? 'border-[#1a73e8] bg-[#eff6ff] text-[#1a73e8]'
              : 'border-[#d1d5db] text-[#6b7280] hover:border-[#9ca3af] hover:bg-gray-50',
          ].join(' ')}
        >
          <ImagePlus className="w-6 h-6" />
          <span>Drop image or click to upload</span>
        </button>
      )}
    </div>
  );
};
