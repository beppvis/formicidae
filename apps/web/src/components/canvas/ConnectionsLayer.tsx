import React, { useState } from 'react';
import type { AnyWidget, Connection } from '@formicidae/types';

interface ConnectionsLayerProps {
  widgets: AnyWidget[];
  connections: Connection[];
  onDeleteConnection: (id: string) => void;
}

export const ConnectionsLayer: React.FC<ConnectionsLayerProps> = ({
  widgets,
  connections,
  onDeleteConnection,
}) => {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const widgetMap = new Map(widgets.map((w) => [w.id, w]));

  return (
    <svg
      className="absolute top-0 left-0 overflow-visible pointer-events-none"
      style={{ width: 1, height: 1, zIndex: 5 }}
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
          <path d="M 0 0 L 8 4 L 0 8 z" fill="#475569" />
        </marker>
      </defs>

      {connections.map((conn) => {
        const from = widgetMap.get(conn.fromWidgetId);
        const to = widgetMap.get(conn.toWidgetId);
        if (!from || !to) return null;

        const x1 = from.x + from.width / 2;
        const y1 = from.y + from.height / 2;
        const x2 = to.x + to.width / 2;
        const y2 = to.y + to.height / 2;

        // Shorten end point slightly so arrowhead sits cleanly near target edge
        const dx = x2 - x1;
        const dy = y2 - y1;
        const dist = Math.hypot(dx, dy) || 1;
        const pad = Math.min(40, dist * 0.25);
        const ex = x2 - (dx / dist) * pad;
        const ey = y2 - (dy / dist) * pad;

        const mx = (x1 + ex) / 2;
        const my = (y1 + ey) / 2;
        const isHovered = hoveredId === conn.id;

        return (
          <g
            key={conn.id}
            className="pointer-events-auto cursor-pointer"
            onMouseEnter={() => setHoveredId(conn.id)}
            onMouseLeave={() => setHoveredId(null)}
            onClick={(e) => {
              e.stopPropagation();
              onDeleteConnection(conn.id);
            }}
          >
            {/* Invisible wider hit area */}
            <line
              x1={x1}
              y1={y1}
              x2={ex}
              y2={ey}
              stroke="transparent"
              strokeWidth={14}
            />
            <line
              x1={x1}
              y1={y1}
              x2={ex}
              y2={ey}
              stroke={isHovered ? '#475569' : '#94a3b8'}
              strokeWidth={isHovered ? 2 : 1.5}
              markerEnd={
                isHovered
                  ? 'url(#formicidae-arrowhead-hover)'
                  : 'url(#formicidae-arrowhead)'
              }
            />
            {isHovered && (
              <g transform={`translate(${mx}, ${my})`}>
                <circle r={9} fill="#ffffff" stroke="#d1d5db" strokeWidth={1} />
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
            )}
          </g>
        );
      })}
    </svg>
  );
};
