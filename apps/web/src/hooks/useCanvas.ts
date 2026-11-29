import { useCallback, useEffect, useRef } from 'react';
import type { AnyWidget } from '@formicidae/types';
import { useCanvasStore, type Viewport } from '../store/canvasStore';

const MIN_SCALE = 0.2;
const MAX_SCALE = 2.5;

export function useCanvas(containerRef: React.RefObject<HTMLDivElement>) {
  const viewport = useCanvasStore((s) => s.viewport);
  const setViewport = useCanvasStore((s) => s.setViewport);
  const setSelectedIds = useCanvasStore((s) => s.setSelectedIds);
  const setConnectingFromId = useCanvasStore((s) => s.setConnectingFromId);

  const vpRef = useRef<Viewport>(viewport);
  vpRef.current = viewport;

  const isPanningRef = useRef(false);
  const panStartRef = useRef({ x: 0, y: 0, vpX: 0, vpY: 0 });
  const spaceHeldRef = useRef(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !isInputFocused()) {
        spaceHeldRef.current = true;
      }
      if (e.code === 'Escape') {
        setConnectingFromId(null);
        setSelectedIds([]);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') spaceHeldRef.current = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [setConnectingFromId, setSelectedIds]);

  const screenToWorld = useCallback(
    (clientX: number, clientY: number) => {
      const rect = containerRef.current?.getBoundingClientRect();
      const left = rect?.left ?? 0;
      const top = rect?.top ?? 0;
      const { x, y, scale } = vpRef.current;
      return {
        x: (clientX - left - x) / scale,
        y: (clientY - top - y) / scale,
      };
    },
    [containerRef]
  );

  const onPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      // Pan on background click, middle mouse, or space+drag
      const target = e.target as HTMLElement;
      const isBg = target.dataset.canvasBg === 'true';
      if (!isBg && e.button !== 1 && !spaceHeldRef.current) return;

      if (isBg && e.button === 0 && !spaceHeldRef.current) {
        setSelectedIds([]);
        setConnectingFromId(null);
      }

      isPanningRef.current = true;
      panStartRef.current = {
        x: e.clientX,
        y: e.clientY,
        vpX: vpRef.current.x,
        vpY: vpRef.current.y,
      };
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    },
    [setConnectingFromId, setSelectedIds]
  );

  const onPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!isPanningRef.current) return;
      const dx = e.clientX - panStartRef.current.x;
      const dy = e.clientY - panStartRef.current.y;
      setViewport({
        ...vpRef.current,
        x: panStartRef.current.vpX + dx,
        y: panStartRef.current.vpY + dy,
      });
    },
    [setViewport]
  );

  const onPointerUp = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (!isPanningRef.current) return;
    isPanningRef.current = false;
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    const handleWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const rect = containerRef.current?.getBoundingClientRect();
        if (!rect) return;
        // Only zoom canvas if pointer is inside canvas container
        if (
          e.clientX < rect.left ||
          e.clientX > rect.right ||
          e.clientY < rect.top ||
          e.clientY > rect.bottom
        ) {
          return;
        }
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;

        const { x, y, scale } = vpRef.current;
        const zoomFactor = e.deltaY < 0 ? 1.08 : 0.92;
        const nextScale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale * zoomFactor));

        const worldX = (mouseX - x) / scale;
        const worldY = (mouseY - y) / scale;

        setViewport({
          x: mouseX - worldX * nextScale,
          y: mouseY - worldY * nextScale,
          scale: nextScale,
        });
      } else if (containerRef.current?.contains(e.target as Node)) {
        setViewport({
          ...vpRef.current,
          x: vpRef.current.x - e.deltaX,
          y: vpRef.current.y - e.deltaY,
        });
      }
    };

    window.addEventListener('wheel', handleWheel, { passive: false });
    return () => window.removeEventListener('wheel', handleWheel);
  }, [containerRef, setViewport]);

  const setZoom = useCallback(
    (nextScale: number) => {
      const clamped = Math.min(MAX_SCALE, Math.max(MIN_SCALE, nextScale));
      const rect = containerRef.current?.getBoundingClientRect();
      const cx = (rect?.width ?? 800) / 2;
      const cy = (rect?.height ?? 600) / 2;
      const { x, y, scale } = vpRef.current;
      const worldX = (cx - x) / scale;
      const worldY = (cy - y) / scale;
      setViewport({
        x: cx - worldX * clamped,
        y: cy - worldY * clamped,
        scale: clamped,
      });
    },
    [containerRef, setViewport]
  );

  const fitToScreen = useCallback(
    (widgets: AnyWidget[]) => {
      const rect = containerRef.current?.getBoundingClientRect();
      const vw = rect?.width ?? 1000;
      const vh = rect?.height ?? 700;
      if (widgets.length === 0) {
        setViewport({ x: 0, y: 0, scale: 1 });
        return;
      }

      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const w of widgets) {
        minX = Math.min(minX, w.x);
        minY = Math.min(minY, w.y);
        maxX = Math.max(maxX, w.x + w.width);
        maxY = Math.max(maxY, w.y + w.height);
      }

      const padding = 80;
      const contentW = maxX - minX + padding * 2;
      const contentH = maxY - minY + padding * 2;
      const scale = Math.min(1, Math.max(MIN_SCALE, Math.min(vw / contentW, vh / contentH)));
      const x = vw / 2 - ((minX + maxX) / 2) * scale;
      const y = vh / 2 - ((minY + maxY) / 2) * scale;
      setViewport({ x, y, scale });
    },
    [containerRef, setViewport]
  );

  return {
    viewport,
    screenToWorld,
    onPointerDown,
    onPointerMove,
    onPointerUp,
    setZoom,
    fitToScreen,
  };
}

function isInputFocused(): boolean {
  const el = document.activeElement;
  if (!el) return false;
  const tag = el.tagName.toLowerCase();
  return tag === 'input' || tag === 'textarea' || (el as HTMLElement).isContentEditable;
}
