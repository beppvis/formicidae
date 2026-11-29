import React from 'react';
import * as Y from 'yjs';
import type { AnyWidget, Connection, WidgetType } from '@formicidae/types';
import { useCanvas } from '../../hooks/useCanvas';
import type { PeerAwareness, FormicidaeYjsProvider } from '../../lib/yjsProvider';
import { useCanvasStore } from '../../store/canvasStore';
import { WidgetContainer } from '../widgets/WidgetContainer';
import { NoteWidget } from '../widgets/NoteWidget';
import { ImageWidget } from '../widgets/ImageWidget';
import { PdfWidget } from '../widgets/PdfWidget';
import { LinkWidget } from '../widgets/LinkWidget';
import { TodoWidget } from '../widgets/TodoWidget';
import { BoardWidget } from '../widgets/BoardWidget';
import { ColorWidget } from '../widgets/ColorWidget';
import { ConnectionsLayer } from './ConnectionsLayer';

interface CanvasViewportProps {
  containerRef: React.RefObject<HTMLDivElement>;
  doc: Y.Doc;
  provider: FormicidaeYjsProvider | null;
  widgets: AnyWidget[];
  connections: Connection[];
  peers: Map<number, PeerAwareness>;
  onAddWidget: (type: WidgetType, x: number, y: number) => void;
  onUpdateWidget: (id: string, patch: Partial<AnyWidget>) => void;
  onDuplicateWidget: (id: string) => void;
  onDeleteWidget: (id: string) => void;
  onAddConnection: (fromId: string, toId: string) => void;
  onUpdateConnection: (id: string, patch: Partial<Connection>) => void;
  onDeleteConnection: (id: string) => void;
  onOpenBoard: (boardId: string, label: string) => void;
}

export const CanvasViewport: React.FC<CanvasViewportProps> = ({
  containerRef,
  doc,
  provider,
  widgets,
  connections,
  peers,
  onAddWidget,
  onUpdateWidget,
  onDuplicateWidget,
  onDeleteWidget,
  onAddConnection,
  onUpdateConnection,
  onDeleteConnection,
  onOpenBoard,
}) => {
  const {
    viewport,
    screenToWorld,
    onPointerDown,
    onPointerMove,
    onPointerUp,
  } = useCanvas(containerRef);

  const connectingFromId = useCanvasStore((s) => s.connectingFromId);
  const setConnectingFromId = useCanvasStore((s) => s.setConnectingFromId);

  const handlePointerMoveAll = (e: React.PointerEvent<HTMLDivElement>) => {
    onPointerMove(e);
    if (provider) {
      const world = screenToWorld(e.clientX, e.clientY);
      provider.setCursor({ x: Math.round(world.x), y: Math.round(world.y) });
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const widgetType = e.dataTransfer.getData('application/formicidae-widget') as WidgetType;
    if (!widgetType) return;
    const world = screenToWorld(e.clientX, e.clientY);
    onAddWidget(widgetType, world.x, world.y);
  };

  return (
    <div
      ref={containerRef}
      data-canvas-bg="true"
      onPointerDown={onPointerDown}
      onPointerMove={handlePointerMoveAll}
      onPointerUp={onPointerUp}
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleDrop}
      style={{
        backgroundPosition: `${viewport.x}px ${viewport.y}px`,
        backgroundSize: `${24 * viewport.scale}px ${24 * viewport.scale}px`,
      }}
      className={[
        'relative flex-1 h-full overflow-hidden milanote-dot-grid',
        connectingFromId ? 'cursor-crosshair' : 'cursor-default',
      ].join(' ')}
    >
      {/* Connect Mode Banner */}
      {connectingFromId && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-40 px-3.5 py-1.5 rounded-full bg-[#1a1a1a] text-white text-xs shadow-lg flex items-center gap-2">
          <span>Click another card to connect arrow</span>
          <button
            type="button"
            onClick={() => setConnectingFromId(null)}
            className="text-gray-300 hover:text-white underline"
          >
            Cancel
          </button>
        </div>
      )}

      {/* World-space Transform Container */}
      <div
        data-canvas-bg="true"
        style={{
          transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.scale})`,
          transformOrigin: '0 0',
        }}
        className="absolute top-0 left-0 w-0 h-0"
      >
        <ConnectionsLayer
          widgets={widgets}
          connections={connections}
          scale={viewport.scale}
          onUpdateConnection={onUpdateConnection}
          onDeleteConnection={onDeleteConnection}
        />

        {widgets.map((widget) => (
          <WidgetContainer
            key={widget.id}
            widget={widget}
            scale={viewport.scale}
            onUpdate={onUpdateWidget}
            onDuplicate={onDuplicateWidget}
            onDelete={onDeleteWidget}
            onStartConnect={(id) => setConnectingFromId(id)}
            onCompleteConnect={(targetId) => {
              if (connectingFromId) {
                onAddConnection(connectingFromId, targetId);
                setConnectingFromId(null);
              }
            }}
          >
            {widget.type === 'note' && <NoteWidget widget={widget} doc={doc} />}
            {widget.type === 'image' && (
              <ImageWidget widget={widget} onUpdate={onUpdateWidget} />
            )}
            {widget.type === 'pdf' && (
              <PdfWidget widget={widget} onUpdate={onUpdateWidget} />
            )}
            {widget.type === 'link' && (
              <LinkWidget widget={widget} onUpdate={onUpdateWidget} />
            )}
            {widget.type === 'todo' && (
              <TodoWidget widget={widget} doc={doc} onUpdate={onUpdateWidget} />
            )}
            {widget.type === 'board' && (
              <BoardWidget
                widget={widget}
                onUpdate={onUpdateWidget}
                onOpenBoard={onOpenBoard}
              />
            )}
            {widget.type === 'color' && (
              <ColorWidget widget={widget} onUpdate={onUpdateWidget} />
            )}
          </WidgetContainer>
        ))}

        {/* Remote Peer Cursors */}
        {Array.from(peers.values()).map((peer) => {
          if (!peer.cursor) return null;
          return (
            <div
              key={peer.clientId}
              style={{
                left: peer.cursor.x,
                top: peer.cursor.y,
                zIndex: 9999,
              }}
              className="absolute pointer-events-none flex items-start gap-1"
            >
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                <path
                  d="M1 1L12 5.5L7 7.5L5 12.5L1 1Z"
                  fill={peer.color}
                  stroke="#ffffff"
                  strokeWidth="1.2"
                />
              </svg>
              <span
                style={{ backgroundColor: peer.color }}
                className="px-1.5 py-0.5 rounded text-[10px] font-medium text-white shadow-sm whitespace-nowrap"
              >
                {peer.name}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
