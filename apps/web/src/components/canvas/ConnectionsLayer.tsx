import React, { useRef, useState } from 'react';
import type { AnchorSide, AnyWidget, Connection } from '@formicidae/types';

interface ConnectionsLayerProps {
  widgets: AnyWidget[];
  connections: Connection[];
  scale: number;
  onUpdateConnection: (id: string, patch: Partial<Connection>) => void;
  onDeleteConnection: (id: string) => void;
}

interface Point {
  x: number;
  y: number;
}

const CORNER_RADIUS = 12;

function getAnchorPoint(w: AnyWidget, side: AnchorSide): Point {
  switch (side) {
    case 'top':
      return { x: w.x + w.width / 2, y: w.y };
    case 'right':
      return { x: w.x + w.width, y: w.y + w.height / 2 };
    case 'bottom':
      return { x: w.x + w.width / 2, y: w.y + w.height };
    case 'left':
      return { x: w.x, y: w.y + w.height / 2 };
  }
}

function getAutoSides(from: AnyWidget, to: AnyWidget): {
  fromSide: AnchorSide;
  toSide: AnchorSide;
} {
  const fx = from.x + from.width / 2;
  const fy = from.y + from.height / 2;
  const tx = to.x + to.width / 2;
  const ty = to.y + to.height / 2;
  const dx = tx - fx;
  const dy = ty - fy;

  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx >= 0
      ? { fromSide: 'right', toSide: 'left' }
      : { fromSide: 'left', toSide: 'right' };
  }
  return dy >= 0
    ? { fromSide: 'bottom', toSide: 'top' }
    : { fromSide: 'top', toSide: 'bottom' };
}

function nearestSide(w: AnyWidget, worldPt: Point): AnchorSide {
  const sides: AnchorSide[] = ['top', 'right', 'bottom', 'left'];
  let best: AnchorSide = 'right';
  let bestDist = Infinity;
  for (const s of sides) {
    const p = getAnchorPoint(w, s);
    const d = Math.hypot(worldPt.x - p.x, worldPt.y - p.y);
    if (d < bestDist) {
      bestDist = d;
      best = s;
    }
  }
  return best;
}

function isHorizontal(side: AnchorSide): boolean {
  return side === 'left' || side === 'right';
}

function buildOrthogonalPoints(
  p1: Point,
  fromSide: AnchorSide,
  p2: Point,
  toSide: AnchorSide,
  midOffset = 0
): { points: Point[]; midHandle: Point; midAxis: 'x' | 'y' } {
  const h1 = isHorizontal(fromSide);
  const h2 = isHorizontal(toSide);

  if (h1 && h2) {
    const midX = (p1.x + p2.x) / 2 + midOffset;
    const points: Point[] = [p1, { x: midX, y: p1.y }, { x: midX, y: p2.y }, p2];
    return {
      points,
      midHandle: { x: midX, y: (p1.y + p2.y) / 2 },
      midAxis: 'x',
    };
  }

  if (!h1 && !h2) {
    const midY = (p1.y + p2.y) / 2 + midOffset;
    const points: Point[] = [p1, { x: p1.x, y: midY }, { x: p2.x, y: midY }, p2];
    return {
      points,
      midHandle: { x: (p1.x + p2.x) / 2, y: midY },
      midAxis: 'y',
    };
  }

  // Perpendicular sides: L-shape
  if (h1 && !h2) {
    const corner: Point = { x: p2.x, y: p1.y };
    return {
      points: [p1, corner, p2],
      midHandle: corner,
      midAxis: 'x',
    };
  }

  const corner: Point = { x: p1.x, y: p2.y };
  return {
    points: [p1, corner, p2],
    midHandle: corner,
    midAxis: 'y',
  };
}

function buildRoundedPath(points: Point[], radius = CORNER_RADIUS): string {
  if (points.length < 2) return '';
  if (points.length === 2) {
    return `M ${points[0].x} ${points[0].y} L ${points[1].x} ${points[1].y}`;
  }

  const cmds: string[] = [`M ${points[0].x} ${points[0].y}`];

  for (let i = 1; i < points.length - 1; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const next = points[i + 1];

    const dx1 = curr.x - prev.x;
    const dy1 = curr.y - prev.y;
    const len1 = Math.hypot(dx1, dy1);

    const dx2 = next.x - curr.x;
    const dy2 = next.y - curr.y;
    const len2 = Math.hypot(dx2, dy2);

    if (len1 < 0.5 || len2 < 0.5) {
      cmds.push(`L ${curr.x} ${curr.y}`);
      continue;
    }

    const r = Math.min(radius, len1 / 2, len2 / 2);
    const beforeX = curr.x - (dx1 / len1) * r;
    const beforeY = curr.y - (dy1 / len1) * r;
    const afterX = curr.x + (dx2 / len2) * r;
    const afterY = curr.y + (dy2 / len2) * r;

    cmds.push(`L ${beforeX} ${beforeY}`);
    cmds.push(`Q ${curr.x} ${curr.y} ${afterX} ${afterY}`);
  }

  const last = points[points.length - 1];
  cmds.push(`L ${last.x} ${last.y}`);
  return cmds.join(' ');
}

export const ConnectionsLayer: React.FC<ConnectionsLayerProps> = ({
  widgets,
  connections,
  scale,
  onUpdateConnection,
  onDeleteConnection,
}) => {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [selectedConnId, setSelectedConnId] = useState<string | null>(null);

  const dragStateRef = useRef<{
    connId: string;
    kind: 'mid' | 'from' | 'to';
    startClientX: number;
    startClientY: number;
    origOffset: number;
    midAxis: 'x' | 'y';
    origAnchor?: Point;
  } | null>(null);

  const widgetMap = new Map(widgets.map((w) => [w.id, w]));

  const startMidDrag = (
    e: React.PointerEvent<SVGCircleElement>,
    conn: Connection,
    midAxis: 'x' | 'y'
  ) => {
    e.stopPropagation();
    setSelectedConnId(conn.id);
    dragStateRef.current = {
      connId: conn.id,
      kind: 'mid',
      startClientX: e.clientX,
      startClientY: e.clientY,
      origOffset: conn.midOffset ?? 0,
      midAxis,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const startAnchorDrag = (
    e: React.PointerEvent<SVGCircleElement>,
    conn: Connection,
    kind: 'from' | 'to',
    origAnchor: Point
  ) => {
    e.stopPropagation();
    setSelectedConnId(conn.id);
    dragStateRef.current = {
      connId: conn.id,
      kind,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origOffset: 0,
      midAxis: 'x',
      origAnchor,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleHandleMove = (e: React.PointerEvent<SVGCircleElement>) => {
    const st = dragStateRef.current;
    if (!st) return;
    e.stopPropagation();

    const dx = (e.clientX - st.startClientX) / scale;
    const dy = (e.clientY - st.startClientY) / scale;

    if (st.kind === 'mid') {
      const delta = st.midAxis === 'x' ? dx : dy;
      onUpdateConnection(st.connId, {
        midOffset: Math.round(st.origOffset + delta),
      });
      return;
    }

    const conn = connections.find((c) => c.id === st.connId);
    if (!conn || !st.origAnchor) return;
    const widget = widgetMap.get(
      st.kind === 'from' ? conn.fromWidgetId : conn.toWidgetId
    );
    if (!widget) return;

    const pointerWorld: Point = {
      x: st.origAnchor.x + dx,
      y: st.origAnchor.y + dy,
    };
    const side = nearestSide(widget, pointerWorld);
    if (st.kind === 'from') {
      onUpdateConnection(st.connId, { fromSide: side });
    } else {
      onUpdateConnection(st.connId, { toSide: side });
    }
  };

  const handleHandleUp = (e: React.PointerEvent<SVGCircleElement>) => {
    if (!dragStateRef.current) return;
    e.stopPropagation();
    dragStateRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  return (
    <svg
      className="absolute top-0 left-0 overflow-visible pointer-events-none"
      style={{ width: 1, height: 1, zIndex: 15 }}
    >
      <defs>
        <marker
          id="formicidae-arrowhead"
          markerWidth="8"
          markerHeight="8"
          refX="7"
          refY="4"
          orient="auto"
        >
          <path d="M 0 0 L 8 4 L 0 8 z" fill="#94a3b8" />
        </marker>
        <marker
          id="formicidae-arrowhead-hover"
          markerWidth="8"
          markerHeight="8"
          refX="7"
          refY="4"
          orient="auto"
        >
          <path d="M 0 0 L 8 4 L 0 8 z" fill="#1a73e8" />
        </marker>
      </defs>

      {connections.map((conn) => {
        const from = widgetMap.get(conn.fromWidgetId);
        const to = widgetMap.get(conn.toWidgetId);
        if (!from || !to) return null;

        const auto = getAutoSides(from, to);
        const fromSide = conn.fromSide ?? auto.fromSide;
        const toSide = conn.toSide ?? auto.toSide;

        const p1 = getAnchorPoint(from, fromSide);
        const p2 = getAnchorPoint(to, toSide);

        const { points, midHandle, midAxis } = buildOrthogonalPoints(
          p1,
          fromSide,
          p2,
          toSide,
          conn.midOffset ?? 0
        );
        const d = buildRoundedPath(points, CORNER_RADIUS);

        const isActive = hoveredId === conn.id || selectedConnId === conn.id;

        return (
          <g
            key={conn.id}
            className="pointer-events-auto"
            onMouseEnter={() => setHoveredId(conn.id)}
            onMouseLeave={() => setHoveredId(null)}
            onPointerDown={(e) => {
              e.stopPropagation();
              setSelectedConnId(conn.id);
            }}
          >
            {/* Invisible wider hit area */}
            <path d={d} stroke="transparent" strokeWidth={16} fill="none" />

            {/* Visible routed rounded curve */}
            <path
              d={d}
              stroke={isActive ? '#1a73e8' : '#94a3b8'}
              strokeWidth={isActive ? 2 : 1.5}
              fill="none"
              markerEnd={
                isActive
                  ? 'url(#formicidae-arrowhead-hover)'
                  : 'url(#formicidae-arrowhead)'
              }
            />

            {/* Interactive control points on hover/select */}
            {isActive && (
              <>
                {/* Start anchor handle (drag to snap to top/right/bottom/left) */}
                <circle
                  cx={p1.x}
                  cy={p1.y}
                  r={5}
                  fill="#ffffff"
                  stroke="#1a73e8"
                  strokeWidth={2}
                  className="cursor-grab active:cursor-grabbing"
                  onPointerDown={(e) => startAnchorDrag(e, conn, 'from', p1)}
                  onPointerMove={handleHandleMove}
                  onPointerUp={handleHandleUp}
                />

                {/* End anchor handle */}
                <circle
                  cx={p2.x}
                  cy={p2.y}
                  r={5}
                  fill="#ffffff"
                  stroke="#1a73e8"
                  strokeWidth={2}
                  className="cursor-grab active:cursor-grabbing"
                  onPointerDown={(e) => startAnchorDrag(e, conn, 'to', p2)}
                  onPointerMove={handleHandleMove}
                  onPointerUp={handleHandleUp}
                />

                {/* Middle segment handle (drag to shift the routed curve) */}
                {isHorizontal(fromSide) === isHorizontal(toSide) && (
                  <circle
                    cx={midHandle.x}
                    cy={midHandle.y}
                    r={5.5}
                    fill="#1a73e8"
                    stroke="#ffffff"
                    strokeWidth={1.5}
                    className={midAxis === 'x' ? 'cursor-ew-resize' : 'cursor-ns-resize'}
                    onPointerDown={(e) => startMidDrag(e, conn, midAxis)}
                    onPointerMove={handleHandleMove}
                    onPointerUp={handleHandleUp}
                  />
                )}

                {/* Delete button near midpoint */}
                <g
                  transform={`translate(${midHandle.x + 14}, ${midHandle.y - 14})`}
                  className="cursor-pointer"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteConnection(conn.id);
                    if (selectedConnId === conn.id) setSelectedConnId(null);
                  }}
                >
                  <circle r={8} fill="#ffffff" stroke="#d1d5db" strokeWidth={1} />
                  <text
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize="11"
                    fill="#dc2626"
                    fontWeight="bold"
                  >
                    ×
                  </text>
                </g>
              </>
            )}
          </g>
        );
      })}
    </svg>
  );
};
