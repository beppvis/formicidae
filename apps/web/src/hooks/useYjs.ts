import { useCallback, useEffect, useMemo, useState } from 'react';
import * as Y from 'yjs';
import { nanoid } from 'nanoid';
import {
  DEFAULT_WIDGET_SIZES,
  type AnyWidget,
  type BoardGraph,
  type Connection,
  type WidgetType,
} from '@formicidae/types';
import { FormicidaeYjsProvider, type PeerAwareness } from '../lib/yjsProvider';
import { useAuthStore } from '../store/authStore';

export function useYjs(boardId: string, boardTitle = 'Untitled Board') {
  const user = useAuthStore((s) => s.user);
  const doc = useMemo(() => new Y.Doc(), [boardId]);

  const [widgets, setWidgets] = useState<AnyWidget[]>([]);
  const [connections, setConnections] = useState<Connection[]>([]);
  const [status, setStatus] = useState<'connecting' | 'connected' | 'offline'>('connecting');
  const [peers, setPeers] = useState<Map<number, PeerAwareness>>(new Map());
  const [provider, setProvider] = useState<FormicidaeYjsProvider | null>(null);

  const syncFromDoc = useCallback(() => {
    const graphMap = doc.getMap<unknown>('graph');
    const widgetsMap = graphMap.get('widgets') as Y.Map<AnyWidget> | undefined;
    const connectionsMap = graphMap.get('connections') as Y.Map<Connection> | undefined;

    const nextWidgets: AnyWidget[] = [];
    if (widgetsMap) {
      widgetsMap.forEach((w) => {
        if (w) nextWidgets.push(w);
      });
    }
    nextWidgets.sort((a, b) => a.zIndex - b.zIndex);

    const nextConns: Connection[] = [];
    if (connectionsMap) {
      connectionsMap.forEach((c) => {
        if (c) nextConns.push(c);
      });
    }

    setWidgets(nextWidgets);
    setConnections(nextConns);
  }, [doc]);

  useEffect(() => {
    const graphMap = doc.getMap<unknown>('graph');
    doc.transact(() => {
      if (!graphMap.has('id')) graphMap.set('id', boardId);
      if (!graphMap.has('title')) graphMap.set('title', boardTitle);
      if (!graphMap.has('createdAt')) graphMap.set('createdAt', new Date().toISOString());
      if (!graphMap.has('widgets')) graphMap.set('widgets', new Y.Map<AnyWidget>());
      if (!graphMap.has('connections')) graphMap.set('connections', new Y.Map<Connection>());
    });

    const p = new FormicidaeYjsProvider(boardId, doc, user?.email?.split('@')[0] || 'User');
    setProvider(p);

    const unsubStatus = p.onStatus(setStatus);
    const unsubAwareness = p.onAwareness(setPeers);

    syncFromDoc();
    doc.on('update', syncFromDoc);

    return () => {
      doc.off('update', syncFromDoc);
      unsubStatus();
      unsubAwareness();
      p.destroy();
    };
  }, [boardId, boardTitle, doc, syncFromDoc, user?.email]);

  const getWidgetsMap = useCallback(() => {
    const graphMap = doc.getMap<unknown>('graph');
    let map = graphMap.get('widgets') as Y.Map<AnyWidget> | undefined;
    if (!map) {
      map = new Y.Map<AnyWidget>();
      graphMap.set('widgets', map);
    }
    return map;
  }, [doc]);

  const getConnectionsMap = useCallback(() => {
    const graphMap = doc.getMap<unknown>('graph');
    let map = graphMap.get('connections') as Y.Map<Connection> | undefined;
    if (!map) {
      map = new Y.Map<Connection>();
      graphMap.set('connections', map);
    }
    return map;
  }, [doc]);

  const addWidget = useCallback(
    (type: WidgetType, x: number, y: number, extra?: Partial<AnyWidget>): AnyWidget => {
      const id = `w-${nanoid(8)}`;
      const size = DEFAULT_WIDGET_SIZES[type];
      const maxZ = widgets.reduce((m, w) => Math.max(m, w.zIndex), 0);

      let widget: AnyWidget;
      const base = {
        id,
        x: Math.round(x - size.width / 2),
        y: Math.round(y - size.height / 2),
        width: size.width,
        height: size.height,
        zIndex: type === 'color' ? 0 : maxZ + 1,
      };

      switch (type) {
        case 'note': {
          widget = {
            ...base,
            type: 'note',
            color: '#ffffff',
            contentFile: `notes/${id}.md`,
            ...extra,
          } as AnyWidget;
          doc.transact(() => {
            const ytext = doc.getText(`content:${id}`);
            if (ytext.length === 0) {
              ytext.insert(0, '## New Note\n\nDouble-click to edit markdown…');
            }
            getWidgetsMap().set(id, widget);
          });
          return widget;
        }
        case 'todo': {
          widget = {
            ...base,
            type: 'todo',
            title: 'To-do List',
            contentFile: `todos/${id}.md`,
            ...extra,
          } as AnyWidget;
          doc.transact(() => {
            const ytext = doc.getText(`content:${id}`);
            if (ytext.length === 0) {
              ytext.insert(0, '- [ ] First task\n- [ ] Second task');
            }
            getWidgetsMap().set(id, widget);
          });
          return widget;
        }
        case 'image':
          widget = { ...base, type: 'image', src: '', caption: '', ...extra } as AnyWidget;
          break;
        case 'pdf':
          widget = { ...base, type: 'pdf', src: '', filename: '', ...extra } as AnyWidget;
          break;
        case 'link':
          widget = {
            ...base,
            type: 'link',
            url: '',
            title: '',
            description: '',
            thumbnail: '',
            favicon: '',
            ...extra,
          } as AnyWidget;
          break;
        case 'board': {
          const childBoardId = `b-${nanoid(8)}`;
          widget = {
            ...base,
            type: 'board',
            boardId: childBoardId,
            label: 'New Board',
            cover: '#6366f1',
            contentFile: `boards/${id}.md`,
            ...extra,
          } as AnyWidget;
          doc.transact(() => {
            const ytext = doc.getText(`content:${id}`);
            if (ytext.length === 0) {
              ytext.insert(0, 'Board description…');
            }
            getWidgetsMap().set(id, widget);
          });
          return widget;
        }
        case 'color':
          widget = {
            ...base,
            type: 'color',
            color: '#f0fdf4',
            label: 'Section',
            ...extra,
          } as AnyWidget;
          break;
      }

      getWidgetsMap().set(id, widget);
      return widget;
    },
    [doc, getWidgetsMap, widgets]
  );

  const updateWidget = useCallback(
    (id: string, patch: Partial<AnyWidget>) => {
      const map = getWidgetsMap();
      const existing = map.get(id);
      if (!existing) return;
      map.set(id, { ...existing, ...patch } as AnyWidget);
    },
    [getWidgetsMap]
  );

  const duplicateWidget = useCallback(
    (id: string) => {
      const map = getWidgetsMap();
      const existing = map.get(id);
      if (!existing) return;
      const newId = `w-${nanoid(8)}`;
      const clone: AnyWidget = {
        ...existing,
        id: newId,
        x: existing.x + 24,
        y: existing.y + 24,
        zIndex: existing.zIndex + 1,
      };
      if ('contentFile' in clone && clone.contentFile) {
        const folder = clone.contentFile.split('/')[0];
        clone.contentFile = `${folder}/${newId}.md`;
      }
      doc.transact(() => {
        if ('contentFile' in existing && existing.contentFile) {
          const srcText = doc.getText(`content:${id}`).toString();
          doc.getText(`content:${newId}`).insert(0, srcText);
        }
        map.set(newId, clone);
      });
    },
    [doc, getWidgetsMap]
  );

  const deleteWidget = useCallback(
    (id: string) => {
      doc.transact(() => {
        getWidgetsMap().delete(id);
        const connMap = getConnectionsMap();
        connMap.forEach((c, cid) => {
          if (c.fromWidgetId === id || c.toWidgetId === id) {
            connMap.delete(cid);
          }
        });
      });
    },
    [doc, getConnectionsMap, getWidgetsMap]
  );

  const addConnection = useCallback(
    (fromWidgetId: string, toWidgetId: string) => {
      if (fromWidgetId === toWidgetId) return;
      const id = `c-${nanoid(8)}`;
      getConnectionsMap().set(id, { id, fromWidgetId, toWidgetId });
    },
    [getConnectionsMap]
  );

  const updateConnection = useCallback(
    (id: string, patch: Partial<Connection>) => {
      const map = getConnectionsMap();
      const existing = map.get(id);
      if (!existing) return;
      map.set(id, { ...existing, ...patch });
    },
    [getConnectionsMap]
  );

  const deleteConnection = useCallback(
    (id: string) => {
      getConnectionsMap().delete(id);
    },
    [getConnectionsMap]
  );

  const exportOpenFormat = useCallback((): {
    board: BoardGraph;
    files: Record<string, string>;
  } => {
    const graphMap = doc.getMap<unknown>('graph');
    const board: BoardGraph = {
      id: (graphMap.get('id') as string) || boardId,
      title: (graphMap.get('title') as string) || boardTitle,
      createdAt: (graphMap.get('createdAt') as string) || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      widgets,
      connections,
    };
    const files: Record<string, string> = {
      'board.json': JSON.stringify(board, null, 2),
    };
    for (const w of widgets) {
      if ('contentFile' in w && w.contentFile) {
        files[w.contentFile] = doc.getText(`content:${w.id}`).toString();
      }
    }
    return { board, files };
  }, [boardId, boardTitle, connections, doc, widgets]);

  return {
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
  };
}
