import React, { useRef, useState } from 'react';
import { Copy, Link2, Palette, Trash2, Check } from 'lucide-react';
import { CARD_COLORS, type AnyWidget } from '@formicidae/types';
import { useCanvasStore } from '../../store/canvasStore';

interface WidgetContainerProps {
  widget: AnyWidget;
  scale: number;
  onUpdate: (id: string, patch: Partial<AnyWidget>) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
  onStartConnect: (id: string) => void;
  onCompleteConnect: (targetId: string) => void;
  children: React.ReactNode;
}

type ResizeDir = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';

const RESIZE_HANDLES: { dir: ResizeDir; className: string }[] = [
  { dir: 'nw', className: '-top-1 -left-1 cursor-nwse-resize' },
  { dir: 'n',  className: '-top-1 left-1/2 -translate-x-1/2 cursor-ns-resize' },
  { dir: 'ne', className: '-top-1 -right-1 cursor-nesw-resize' },
  { dir: 'e',  className: 'top-1/2 -right-1 -translate-y-1/2 cursor-ew-resize' },
  { dir: 'se', className: '-bottom-1 -right-1 cursor-nwse-resize' },
  { dir: 's',  className: '-bottom-1 left-1/2 -translate-x-1/2 cursor-ns-resize' },
  { dir: 'sw', className: '-bottom-1 -left-1 cursor-nesw-resize' },
  { dir: 'w',  className: 'top-1/2 -left-1 -translate-y-1/2 cursor-ew-resize' },
];

export const WidgetContainer: React.FC<WidgetContainerProps> = ({
  widget,
  scale,
  onUpdate,
  onDuplicate,
  onDelete,
  onStartConnect,
  onCompleteConnect,
  children,
}) => {
  const selectedIds = useCanvasStore((s) => s.selectedIds);
  const setSelectedIds = useCanvasStore((s) => s.setSelectedIds);
  const toggleSelectedId = useCanvasStore((s) => s.toggleSelectedId);
  const connectingFromId = useCanvasStore((s) => s.connectingFromId);

  const isSelected = selectedIds.includes(widget.id);
  const isConnectingTarget = connectingFromId !== null && connectingFromId !== widget.id;

  const [colorOpen, setColorOpen] = useState(false);
  const dragRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    dragging: boolean;
  } | null>(null);

  const resizeRef = useRef<{
    dir: ResizeDir;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
  } | null>(null);

  const currentColor =
    widget.type === 'note' || widget.type === 'color'
      ? widget.color
      : widget.type === 'board'
        ? widget.cover
        : '#ffffff';

  const supportsColor =
    widget.type === 'note' || widget.type === 'color' || widget.type === 'board';

  const handleCardPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;

    if (connectingFromId && connectingFromId !== widget.id) {
      e.stopPropagation();
      onCompleteConnect(widget.id);
      return;
    }

    // Do not hijack clicks inside inputs/textareas/buttons
    const target = e.target as HTMLElement;
    if (
      target.closest('button') ||
      target.closest('input') ||
      target.closest('textarea') ||
      target.closest('[data-no-drag="true"]')
    ) {
      if (e.shiftKey) toggleSelectedId(widget.id);
      else if (!isSelected) setSelectedIds([widget.id]);
      return;
    }

    e.stopPropagation();
    if (e.shiftKey) toggleSelectedId(widget.id);
    else setSelectedIds([widget.id]);

    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: widget.x,
      origY: widget.y,
      dragging: false,
    };
  };

  const handleCardPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    const rawDx = e.clientX - dragRef.current.startX;
    const rawDy = e.clientY - dragRef.current.startY;
    if (!dragRef.current.dragging) {
      if (Math.hypot(rawDx, rawDy) < 4) return;
      dragRef.current.dragging = true;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }
    const dx = rawDx / scale;
    const dy = rawDy / scale;
    onUpdate(widget.id, {
      x: Math.round(dragRef.current.origX + dx),
      y: Math.round(dragRef.current.origY + dy),
    });
  };

  const handleCardPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    const wasDragging = dragRef.current.dragging;
    dragRef.current = null;
    if (wasDragging) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }
  };

  const handleResizePointerDown = (dir: ResizeDir) => (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    resizeRef.current = {
      dir,
      startX: e.clientX,
      startY: e.clientY,
      origX: widget.x,
      origY: widget.y,
      origW: widget.width,
      origH: widget.height,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleResizePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!resizeRef.current) return;
    e.stopPropagation();
    const { dir, startX, startY, origX, origY, origW, origH } = resizeRef.current;
    const dx = (e.clientX - startX) / scale;
    const dy = (e.clientY - startY) / scale;

    let x = origX;
    let y = origY;
    let width = origW;
    let height = origH;

    const MIN_W = 140;
    const MIN_H = 80;

    if (dir.includes('e')) width = Math.max(MIN_W, origW + dx);
    if (dir.includes('s')) height = Math.max(MIN_H, origH + dy);
    if (dir.includes('w')) {
      const nextW = Math.max(MIN_W, origW - dx);
      x = origX + (origW - nextW);
      width = nextW;
    }
    if (dir.includes('n')) {
      const nextH = Math.max(MIN_H, origH - dy);
      y = origY + (origH - nextH);
      height = nextH;
    }

    onUpdate(widget.id, {
      x: Math.round(x),
      y: Math.round(y),
      width: Math.round(width),
      height: Math.round(height),
    });
  };

  const handleResizePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!resizeRef.current) return;
    e.stopPropagation();
    resizeRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const applyColor = (val: string) => {
    if (widget.type === 'note' || widget.type === 'color') {
      onUpdate(widget.id, { color: val } as Partial<AnyWidget>);
    } else if (widget.type === 'board') {
      onUpdate(widget.id, { cover: val === 'transparent' ? '#6366f1' : val } as Partial<AnyWidget>);
    }
    setColorOpen(false);
  };

  const isTransparentNote = widget.type === 'note' && widget.color === 'transparent';

  return (
    <div
      onPointerDown={handleCardPointerDown}
      onPointerMove={handleCardPointerMove}
      onPointerUp={handleCardPointerUp}
      style={{
        left: widget.x,
        top: widget.y,
        width: widget.width,
        minHeight: widget.height,
        zIndex: widget.zIndex,
        backgroundColor:
          widget.type === 'note' || widget.type === 'color'
            ? widget.color
            : '#ffffff',
      }}
      className={[
        'group absolute rounded-[6px] transition-[box-shadow,border-color] duration-150 select-none',
        isTransparentNote
          ? 'border border-transparent hover:border-[#d1d1ce]'
          : 'border border-[#e1e1e1] shadow-card hover:shadow-card-hover hover:border-[#c8c8c8]',
        isSelected ? '!border-[#1a73e8] shadow-card-selected' : '',
        isConnectingTarget
          ? 'hover:!border-[#1a73e8] hover:ring-2 hover:ring-blue-400/40 cursor-crosshair'
          : 'cursor-grab active:cursor-grabbing',
      ].join(' ')}
    >
      {/* Floating Milanote Hover Action Toolbar */}
      <div
        className="absolute -top-[14px] right-[10px] z-30 flex items-center gap-[2px] rounded-[6px] border border-[#d0d0d0] bg-white p-[2px] shadow-[0_2px_6px_rgba(0,0,0,0.10)] opacity-0 invisible translate-y-1 transition-all duration-150 group-hover:opacity-100 group-hover:visible group-hover:translate-y-0 group-focus-within:opacity-100 group-focus-within:visible group-focus-within:translate-y-0"
        onPointerDown={(e) => e.stopPropagation()}
      >
        {supportsColor && (
          <div className="relative">
            <button
              type="button"
              title="Change color"
              onClick={() => setColorOpen((v) => !v)}
              className="w-7 h-7 flex items-center justify-center rounded-[4px] text-[#555] hover:bg-[#f2f2f2] hover:text-[#111] transition-colors"
            >
              <Palette className="w-[14px] h-[14px]" />
            </button>

            {colorOpen && (
              <div className="absolute right-0 top-[calc(100%+6px)] z-50 w-[164px] rounded-[6px] border border-[#dcdcdc] bg-white p-2.5 shadow-popover">
                <div className="grid grid-cols-5 gap-2">
                  {CARD_COLORS.map((c) => {
                    const active = currentColor === c.value;
                    return (
                      <button
                        key={c.value}
                        type="button"
                        title={c.label}
                        onClick={() => applyColor(c.value)}
                        style={
                          c.value === 'transparent'
                            ? undefined
                            : { backgroundColor: c.value }
                        }
                        className={[
                          'w-[22px] h-[22px] rounded-full border border-black/15 flex items-center justify-center transition-transform hover:scale-110',
                          c.value === 'transparent' ? 'swatch-transparent' : '',
                          active ? 'ring-2 ring-[#1a1a1a] ring-offset-1' : '',
                        ].join(' ')}
                      >
                        {active && (
                          <Check className="w-3 h-3 text-[#1a1a1a] drop-shadow-sm" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        <button
          type="button"
          title="Duplicate"
          onClick={() => onDuplicate(widget.id)}
          className="w-7 h-7 flex items-center justify-center rounded-[4px] text-[#555] hover:bg-[#f2f2f2] hover:text-[#111] transition-colors"
        >
          <Copy className="w-[14px] h-[14px]" />
        </button>

        <button
          type="button"
          title="Connect arrow"
          onClick={() => onStartConnect(widget.id)}
          className="w-7 h-7 flex items-center justify-center rounded-[4px] text-[#555] hover:bg-[#f2f2f2] hover:text-[#111] transition-colors"
        >
          <Link2 className="w-[14px] h-[14px]" />
        </button>

        <div className="w-px h-3.5 bg-[#eee] mx-0.5" />

        <button
          type="button"
          title="Delete"
          onClick={() => onDelete(widget.id)}
          className="w-7 h-7 flex items-center justify-center rounded-[4px] text-[#555] hover:bg-[#ffe6e6] hover:text-[#d93838] transition-colors"
        >
          <Trash2 className="w-[14px] h-[14px]" />
        </button>
      </div>

      {/* Card Content */}
      <div className="w-full h-full">{children}</div>

      {/* 8-Point Resize Handles */}
      {RESIZE_HANDLES.map(({ dir, className }) => (
        <div
          key={dir}
          onPointerDown={handleResizePointerDown(dir)}
          onPointerMove={handleResizePointerMove}
          onPointerUp={handleResizePointerUp}
          className={`absolute w-2 h-2 bg-white border border-[#9ca3af] rounded-[1px] opacity-0 group-hover:opacity-100 ${
            isSelected ? '!opacity-100 !border-[#1a73e8]' : ''
          } transition-opacity z-20 ${className}`}
        />
      ))}
    </div>
  );
};
