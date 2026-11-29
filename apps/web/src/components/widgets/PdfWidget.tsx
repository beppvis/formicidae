import React, { useRef, useState } from 'react';
import { ExternalLink, FileUp, FileText } from 'lucide-react';
import type { AnyWidget, PdfWidget as PdfWidgetType } from '@formicidae/types';

interface PdfWidgetProps {
  widget: PdfWidgetType;
  onUpdate: (id: string, patch: Partial<AnyWidget>) => void;
}

export const PdfWidget: React.FC<PdfWidgetProps> = ({ widget, onUpdate }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);

  const loadFile = (file: File) => {
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdate(widget.id, { src: reader.result, filename: file.name });
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div
      className="w-full h-full flex flex-col overflow-hidden rounded-[5px] bg-white"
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
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) loadFile(file);
        }}
      />

      {widget.src ? (
        <>
          <div className="px-3 py-2 border-b border-gray-100 flex items-center justify-between gap-2 bg-[#f7f7f5]">
            <div className="flex items-center gap-1.5 min-w-0">
              <FileText className="w-3.5 h-3.5 text-red-600 shrink-0" />
              <span className="text-[12px] font-medium text-[#111827] truncate">
                {widget.filename || 'Document.pdf'}
              </span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="text-[11px] text-[#6b7280] hover:text-[#111827] px-1.5 py-0.5 rounded hover:bg-gray-200/60"
              >
                Replace
              </button>
              <a
                href={widget.src}
                target="_blank"
                rel="noopener noreferrer"
                data-no-drag="true"
                title="Open PDF"
                className="p-1 rounded text-[#6b7280] hover:text-[#111827] hover:bg-gray-200/60"
              >
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
          <div className="flex-1 min-h-[260px] bg-gray-100" data-no-drag="true">
            <iframe
              src={widget.src}
              title={widget.filename || 'PDF Preview'}
              className="w-full h-full border-0"
            />
          </div>
        </>
      ) : (
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className={[
            'flex-1 min-h-[220px] m-2 rounded-[4px] border-2 border-dashed flex flex-col items-center justify-center gap-2 text-xs transition-colors',
            dragOver
              ? 'border-[#1a73e8] bg-[#eff6ff] text-[#1a73e8]'
              : 'border-[#d1d5db] text-[#6b7280] hover:border-[#9ca3af] hover:bg-gray-50',
          ].join(' ')}
        >
          <FileUp className="w-6 h-6" />
          <span>Drop PDF or click to upload</span>
        </button>
      )}
    </div>
  );
};
