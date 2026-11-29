import React, { useEffect, useState } from 'react';
import { Check, Plus, X } from 'lucide-react';
import * as Y from 'yjs';
import type { AnyWidget, TodoWidget as TodoWidgetType } from '@formicidae/types';

interface TodoWidgetProps {
  widget: TodoWidgetType;
  doc: Y.Doc;
  onUpdate: (id: string, patch: Partial<AnyWidget>) => void;
}

interface ParsedTask {
  lineIndex: number;
  done: boolean;
  text: string;
}

function parseGfmTasks(md: string): ParsedTask[] {
  const lines = md.split('\n');
  const tasks: ParsedTask[] = [];
  lines.forEach((line, idx) => {
    const m = /^\s*-\s+\[([ xX])\]\s*(.*)$/.exec(line);
    if (m) {
      tasks.push({
        lineIndex: idx,
        done: m[1].toLowerCase() === 'x',
        text: m[2],
      });
    }
  });
  return tasks;
}

export const TodoWidget: React.FC<TodoWidgetProps> = ({ widget, doc, onUpdate }) => {
  const ytext = doc.getText(`content:${widget.id}`);
  const [rawMd, setRawMd] = useState(() => ytext.toString());
  const [newTaskText, setNewTaskText] = useState('');
  const [adding, setAdding] = useState(false);
  const [editingLine, setEditingLine] = useState<number | null>(null);
  const [editingText, setEditingText] = useState('');

  useEffect(() => {
    setRawMd(ytext.toString());
    const observer = () => setRawMd(ytext.toString());
    ytext.observe(observer);
    return () => ytext.unobserve(observer);
  }, [ytext]);

  const tasks = parseGfmTasks(rawMd);

  const writeMd = (next: string) => {
    doc.transact(() => {
      ytext.delete(0, ytext.length);
      ytext.insert(0, next);
    });
  };

  const toggleTask = (lineIndex: number) => {
    const lines = rawMd.split('\n');
    const line = lines[lineIndex];
    if (line === undefined) return;
    lines[lineIndex] = line.replace(
      /^(\s*-\s+\[)([ xX])(\]\s*.*)$/,
      (_, pre, state, post) => `${pre}${state.toLowerCase() === 'x' ? ' ' : 'x'}${post}`
    );
    writeMd(lines.join('\n'));
  };

  const commitTaskEdit = (lineIndex: number) => {
    const lines = rawMd.split('\n');
    const line = lines[lineIndex];
    if (line === undefined) {
      setEditingLine(null);
      return;
    }
    const trimmed = editingText.trim();
    if (!trimmed) {
      lines.splice(lineIndex, 1);
    } else {
      lines[lineIndex] = line.replace(
        /^(\s*-\s+\[[ xX]\]\s*).*$/,
        (_, pre) => `${pre}${trimmed}`
      );
    }
    writeMd(lines.join('\n'));
    setEditingLine(null);
  };

  const deleteTask = (lineIndex: number) => {
    const lines = rawMd.split('\n');
    lines.splice(lineIndex, 1);
    writeMd(lines.join('\n'));
  };

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTaskText.trim();
    if (!trimmed) {
      setAdding(false);
      return;
    }
    const prefix = rawMd.trim().length > 0 ? `${rawMd.replace(/\n+$/, '')}\n` : '';
    writeMd(`${prefix}- [ ] ${trimmed}`);
    setNewTaskText('');
  };

  return (
    <div className="w-full h-full flex flex-col p-3.5 gap-2">
      <div className="flex items-center justify-between pb-2 border-b border-gray-100">
        <input
          type="text"
          value={widget.title}
          onChange={(e) => onUpdate(widget.id, { title: e.target.value })}
          className="text-[14px] font-semibold text-[#111827] bg-transparent outline-none w-full"
          placeholder="To-do List"
        />
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="text-[11px] font-medium text-[#6b7280] hover:text-[#111827] flex items-center gap-0.5 shrink-0 px-1.5 py-0.5 rounded hover:bg-gray-100"
        >
          <Plus className="w-3 h-3" /> Add
        </button>
      </div>

      <div className="flex flex-col gap-1.5 flex-1 overflow-y-auto">
        {tasks.map((task) => {
          const isEditing = editingLine === task.lineIndex;
          return (
            <div
              key={task.lineIndex}
              className="flex items-start gap-2.5 group/item py-0.5"
            >
              <button
                type="button"
                onClick={() => toggleTask(task.lineIndex)}
                className={[
                  'mt-[2px] w-4 h-4 rounded-[3px] border-[1.5px] flex items-center justify-center shrink-0 transition-colors',
                  task.done
                    ? 'bg-[#111827] border-[#111827] text-white'
                    : 'border-[#d1d5db] bg-white hover:border-[#9ca3af]',
                ].join(' ')}
              >
                {task.done && <Check className="w-3 h-3 stroke-[2.5]" />}
              </button>

              {isEditing ? (
                <input
                  autoFocus
                  type="text"
                  value={editingText}
                  onChange={(e) => setEditingText(e.target.value)}
                  onBlur={() => commitTaskEdit(task.lineIndex)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitTaskEdit(task.lineIndex);
                    if (e.key === 'Escape') setEditingLine(null);
                  }}
                  className="flex-1 text-[13px] leading-snug px-1.5 py-0.5 rounded border border-blue-400 outline-none bg-white text-[#111827]"
                />
              ) : (
                <span
                  data-no-drag="true"
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    setEditingLine(task.lineIndex);
                    setEditingText(task.text);
                  }}
                  onClick={(e) => {
                    if (e.detail === 2) {
                      e.stopPropagation();
                      setEditingLine(task.lineIndex);
                      setEditingText(task.text);
                    }
                  }}
                  title="Double-click to edit"
                  className={[
                    'flex-1 text-[13px] leading-snug break-words cursor-text',
                    task.done ? 'line-through text-[#9ca3af]' : 'text-[#111827]',
                  ].join(' ')}
                >
                  {task.text}
                </span>
              )}

              <button
                type="button"
                title="Remove task"
                onClick={() => deleteTask(task.lineIndex)}
                className="opacity-0 group-hover/item:opacity-100 p-0.5 rounded text-gray-400 hover:text-red-600 hover:bg-red-50 transition-all shrink-0"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          );
        })}

        {adding && (
          <form onSubmit={handleAddTask} className="mt-1">
            <input
              autoFocus
              type="text"
              value={newTaskText}
              onChange={(e) => setNewTaskText(e.target.value)}
              onBlur={() => {
                if (!newTaskText.trim()) setAdding(false);
              }}
              placeholder="New task… (Enter)"
              className="w-full text-[13px] px-2 py-1 rounded border border-blue-400 outline-none bg-white"
            />
          </form>
        )}
      </div>
    </div>
  );
};
