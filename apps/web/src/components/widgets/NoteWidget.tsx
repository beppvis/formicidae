import React, { useEffect, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import * as Y from 'yjs';
import type { NoteWidget as NoteWidgetType } from '@formicidae/types';

interface NoteWidgetProps {
  widget: NoteWidgetType;
  doc: Y.Doc;
}

export const NoteWidget: React.FC<NoteWidgetProps> = ({ widget, doc }) => {
  const ytext = doc.getText(`content:${widget.id}`);
  const [text, setText] = useState(() => ytext.toString());
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    setText(ytext.toString());
    const observer = () => {
      setText(ytext.toString());
    };
    ytext.observe(observer);
    return () => ytext.unobserve(observer);
  }, [ytext]);

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const next = e.target.value;
    doc.transact(() => {
      ytext.delete(0, ytext.length);
      ytext.insert(0, next);
    });
  };

  return (
    <div
      className="w-full h-full min-h-[160px] px-4 py-3.5 text-[14px] leading-[1.55] text-[#111827]"
      onDoubleClick={(e) => {
        e.stopPropagation();
        setEditing(true);
      }}
      onClick={(e) => {
        if (e.detail === 2) {
          e.stopPropagation();
          setEditing(true);
        }
      }}
    >
      {editing ? (
        <textarea
          autoFocus
          value={text}
          onChange={handleChange}
          onBlur={() => setEditing(false)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setEditing(false);
          }}
          placeholder="Write markdown..."
          className="w-full h-full min-h-[140px] bg-transparent border-none outline-none resize-none font-mono text-[13px] leading-relaxed text-[#111827]"
        />
      ) : (
        <div className="note-markdown min-h-[100px] cursor-text break-words">
          {text.trim() ? (
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{text}</ReactMarkdown>
          ) : (
            <span className="text-gray-400 italic">Double-click to write markdown…</span>
          )}
        </div>
      )}
    </div>
  );
};
