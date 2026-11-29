import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Check,
  ChevronRight,
  Copy,
  Download,
  Maximize2,
  Share2,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import type { BoardGraph, WidgetType } from '@formicidae/types';
import { CanvasViewport } from '../components/canvas/CanvasViewport';
import { LeftPalette } from '../components/toolbar/LeftPalette';
import { Sidebar } from '../components/toolbar/Sidebar';
import { useCanvas } from '../hooks/useCanvas';
import { useYjs } from '../hooks/useYjs';
import { api } from '../lib/api';
import { useAuthStore } from '../store/authStore';
import { useCanvasStore } from '../store/canvasStore';

export const BoardPage: React.FC = () => {
  const { boardId = 'welcome-board' } = useParams<{ boardId: string }>();
  const navigate = useNavigate();
  const containerRef = useRef<HTMLDivElement>(null);

  const token = useAuthStore((s) => s.token);
  const boards = useCanvasStore((s) => s.boards);
  const upsertBoard = useCanvasStore((s) => s.upsertBoard);
  const breadcrumbs = useCanvasStore((s) => s.breadcrumbs);
  const pushBreadcrumb = useCanvasStore((s) => s.pushBreadcrumb);
  const setConnectingFromId = useCanvasStore((s) => s.setConnectingFromId);
  const selectedIds = useCanvasStore((s) => s.selectedIds);

  const currentMeta = boards.find((b) => b.id === boardId);
  const boardTitle = currentMeta?.title || 'Untitled Board';

  const {
    doc,
    provider,
    widgets,
    connections,
    status,
    peers,
    addWidget,
    updateWidget,
    duplicateWidget,
    deleteWidget,
    addConnection,
    updateConnection,
    deleteConnection,
    exportOpenFormat,
  } = useYjs(boardId, boardTitle);

  const { viewport, screenToWorld, setZoom, fitToScreen } = useCanvas(containerRef);

  const [shareOpen, setShareOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [exportData, setExportData] = useState<{
    board: BoardGraph;
    files: Record<string, string>;
  } | null>(null);
  const [activeExportFile, setActiveExportFile] = useState<string>('board.json');

  useEffect(() => {
    pushBreadcrumb({ id: boardId, title: boardTitle });
  }, [boardId, boardTitle, pushBreadcrumb]);

  // If authenticated and joining via link, register membership
  useEffect(() => {
    if (!token) return;
    api.boards
      .join(boardId)
      .then(({ board }) => upsertBoard(board))
      .catch(() => {
        // Ignore if board is local-only
      });
  }, [boardId, token, upsertBoard]);

  const handleAddAtCenter = (type: WidgetType) => {
    const rect = containerRef.current?.getBoundingClientRect();
    const cx = (rect?.left ?? 0) + (rect?.width ?? 800) / 2;
    const cy = (rect?.top ?? 0) + (rect?.height ?? 600) / 2;
    const world = screenToWorld(cx, cy);
    addWidget(type, world.x, world.y);
  };

  const handleStartConnectFromToolbar = () => {
    if (selectedIds.length > 0) {
      setConnectingFromId(selectedIds[0]);
    } else if (widgets.length > 0) {
      setConnectingFromId(widgets[0].id);
    }
  };

  const handleCreateBoard = async () => {
    const id = `b-${Math.random().toString(36).slice(2, 10)}`;
    if (token) {
      try {
        const { board } = await api.boards.create('Untitled Board', undefined, id);
        upsertBoard(board);
        navigate(`/board/${board.id}`);
        return;
      } catch {
        // fall through to local
      }
    }
    upsertBoard({
      id,
      title: 'Untitled Board',
      cover: '#6366f1',
      ownerId: 'local-user',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      memberIds: ['local-user'],
    });
    navigate(`/board/${id}`);
  };

  const handleOpenChildBoard = (childBoardId: string, label: string) => {
    const existing = boards.find((b) => b.id === childBoardId);
    if (!existing) {
      upsertBoard({
        id: childBoardId,
        title: label || 'Sub-board',
        cover: '#6366f1',
        ownerId: 'local-user',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        memberIds: ['local-user'],
      });
    }
    navigate(`/board/${childBoardId}`);
  };

  const handleExport = () => {
    const data = exportOpenFormat();
    setExportData(data);
    setActiveExportFile('board.json');
  };

  const downloadFile = (filename: string, content: string) => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename.split('/').pop() || filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="w-screen h-screen flex overflow-hidden bg-[#f9f9f7]">
      <Sidebar
        activeBoardId={boardId}
        onCreateBoard={handleCreateBoard}
        onExportBoard={handleExport}
      />

      <div className="flex-1 flex flex-col min-w-0 h-full relative">
        {/* Top Breadcrumb Bar */}
        <header className="h-10 px-4 bg-white/90 backdrop-blur border-b border-[#e5e5e3] flex items-center justify-between shrink-0 z-20">
          <nav className="flex items-center gap-1 text-[12px] text-[#6b7280] min-w-0">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="hover:text-[#111827] transition-colors"
            >
              Home
            </button>
            {breadcrumbs.map((bc, idx) => (
              <React.Fragment key={bc.id}>
                <ChevronRight className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                <button
                  type="button"
                  onClick={() => navigate(`/board/${bc.id}`)}
                  className={[
                    'truncate max-w-[180px]',
                    idx === breadcrumbs.length - 1
                      ? 'font-semibold text-[#111827]'
                      : 'hover:text-[#111827]',
                  ].join(' ')}
                >
                  {bc.title}
                </button>
              </React.Fragment>
            ))}
          </nav>

          <div className="flex items-center gap-2.5">
            {/* Sync Status Pill */}
            <div
              title={
                status === 'connected'
                  ? 'Connected to Durable Object CRDT'
                  : 'Local-first mode (changes saved locally)'
              }
              className="flex items-center gap-1.5 px-2 py-1 rounded-full text-[11px] bg-[#f3f4f6] text-[#4b5563]"
            >
              {status === 'connected' ? (
                <>
                  <Wifi className="w-3 h-3 text-emerald-600" />
                  <span>Live</span>
                </>
              ) : (
                <>
                  <WifiOff className="w-3 h-3 text-amber-600" />
                  <span>Local</span>
                </>
              )}
            </div>

            {/* Active Peer Avatars */}
            {peers.size > 0 && (
              <div className="flex -space-x-1.5">
                {Array.from(peers.values()).map((p) => (
                  <div
                    key={p.clientId}
                    title={p.name}
                    style={{ backgroundColor: p.color }}
                    className="w-6 h-6 rounded-full border-2 border-white text-white text-[10px] font-bold flex items-center justify-center uppercase"
                  >
                    {p.name.slice(0, 2)}
                  </div>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => setShareOpen(true)}
              className="h-7 px-2.5 rounded-[5px] bg-[#1a1a1a] text-white text-[12px] font-medium flex items-center gap-1.5 hover:bg-[#333] transition-colors"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Share</span>
            </button>
          </div>
        </header>

        {/* Canvas Area */}
        <div className="relative flex-1 min-h-0 flex">
          <LeftPalette
            onAddAtCenter={handleAddAtCenter}
            onStartConnectMode={handleStartConnectFromToolbar}
          />

          <CanvasViewport
            containerRef={containerRef}
            doc={doc}
            provider={provider}
            widgets={widgets}
            connections={connections}
            peers={peers}
            onAddWidget={addWidget}
            onUpdateWidget={updateWidget}
            onDuplicateWidget={duplicateWidget}
            onDeleteWidget={deleteWidget}
            onAddConnection={addConnection}
            onUpdateConnection={updateConnection}
            onDeleteConnection={deleteConnection}
            onOpenBoard={handleOpenChildBoard}
          />
        </div>

        {/* Bottom Zoom Bar */}
        <footer className="h-9 px-4 bg-white/90 backdrop-blur border-t border-[#e5e5e3] flex items-center justify-between text-[12px] text-[#6b7280] shrink-0 z-20">
          <span>
            {widgets.length} {widgets.length === 1 ? 'widget' : 'widgets'} ·{' '}
            {connections.length} {connections.length === 1 ? 'link' : 'links'}
          </span>

          <div className="flex items-center gap-2">
            <select
              value={Math.round(viewport.scale * 100)}
              onChange={(e) => setZoom(Number(e.target.value) / 100)}
              className="bg-transparent border border-gray-200 rounded px-1.5 py-0.5 text-[12px] text-[#111827] outline-none"
            >
              {[50, 75, 100, 125, 150, 200].map((pct) => (
                <option key={pct} value={pct}>
                  {pct}%
                </option>
              ))}
              {![50, 75, 100, 125, 150, 200].includes(Math.round(viewport.scale * 100)) && (
                <option value={Math.round(viewport.scale * 100)}>
                  {Math.round(viewport.scale * 100)}%
                </option>
              )}
            </select>

            <button
              type="button"
              onClick={() => fitToScreen(widgets)}
              title="Fit to screen"
              className="px-2 py-0.5 rounded border border-gray-200 hover:bg-gray-100 text-[#111827] flex items-center gap-1"
            >
              <Maximize2 className="w-3 h-3" />
              <span>Fit</span>
            </button>
          </div>
        </footer>
      </div>

      {/* Share Modal */}
      {shareOpen && (
        <div className="fixed inset-0 z-50 bg-black/30 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-lg shadow-popover border border-gray-200 p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-semibold">Share Board</h2>
              <button
                type="button"
                onClick={() => setShareOpen(false)}
                className="p-1 rounded hover:bg-gray-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-gray-500 mb-3">
              Anyone with this link can collaborate on this board in real time via its
              Durable Object CRDT room.
            </p>
            <div className="flex items-center gap-2">
              <input
                readOnly
                value={window.location.href}
                className="flex-1 text-xs px-3 py-2 rounded border border-gray-200 bg-gray-50 text-gray-700 outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(window.location.href);
                  setCopiedLink(true);
                  setTimeout(() => setCopiedLink(false), 2000);
                }}
                className="px-3 py-2 rounded bg-[#1a1a1a] text-white text-xs font-medium flex items-center gap-1.5"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedLink ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Open-Format Export Modal (board.json + .md files) */}
      {exportData && (
        <div className="fixed inset-0 z-50 bg-black/30 flex items-center justify-center p-4">
          <div className="w-full max-w-3xl h-[540px] bg-white rounded-lg shadow-popover border border-gray-200 flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-gray-200 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold">
                  Open Format Export — Zero Lock-in
                </h2>
                <p className="text-xs text-gray-500">
                  Graph structure in <code>board.json</code>, all content in portable{' '}
                  <code>.md</code> files.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setExportData(null)}
                className="p-1 rounded hover:bg-gray-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 flex min-h-0">
              <div className="w-52 border-r border-gray-200 bg-[#f7f7f5] p-2 overflow-y-auto flex flex-col gap-1">
                {Object.keys(exportData.files).map((fname) => (
                  <button
                    key={fname}
                    type="button"
                    onClick={() => setActiveExportFile(fname)}
                    className={[
                      'px-2.5 py-1.5 rounded text-left text-xs font-mono truncate',
                      activeExportFile === fname
                        ? 'bg-[#1a1a1a] text-white'
                        : 'text-gray-700 hover:bg-[#ececea]',
                    ].join(' ')}
                  >
                    {fname}
                  </button>
                ))}
              </div>

              <div className="flex-1 flex flex-col min-w-0">
                <div className="px-4 py-2 border-b border-gray-100 flex items-center justify-between bg-gray-50">
                  <span className="text-xs font-mono text-gray-600">
                    {activeExportFile}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      downloadFile(
                        activeExportFile,
                        exportData.files[activeExportFile] || ''
                      )
                    }
                    className="px-2.5 py-1 rounded bg-[#1a1a1a] text-white text-xs flex items-center gap-1"
                  >
                    <Download className="w-3 h-3" />
                    <span>Download</span>
                  </button>
                </div>
                <pre className="flex-1 p-4 overflow-auto text-xs font-mono text-gray-800 bg-white">
                  {exportData.files[activeExportFile]}
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
