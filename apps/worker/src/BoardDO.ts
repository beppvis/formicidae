import { DurableObject } from 'cloudflare:workers';
import * as Y from 'yjs';
import type { AnyWidget, BoardGraph, Connection } from '@formicidae/types';
import type { Env } from './env';

// Wire protocol framing:
// byte 0 = 0x00 -> Yjs binary update
// byte 0 = 0x01 -> Awareness JSON payload (ephemeral, broadcast only)
const MSG_YJS_UPDATE = 0;
const MSG_AWARENESS = 1;

export class BoardDO extends DurableObject<Env> {
  private doc: Y.Doc;
  private saveTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.doc = new Y.Doc();

    ctx.blockConcurrencyWhile(async () => {
      ctx.storage.sql.exec(
        'CREATE TABLE IF NOT EXISTS yjs_state (id TEXT PRIMARY KEY, state BLOB)'
      );
      const rows = ctx.storage.sql
        .exec('SELECT state FROM yjs_state WHERE id = ?', 'doc')
        .toArray();
      if (rows.length > 0 && rows[0].state) {
        const buf = rows[0].state as ArrayBuffer;
        Y.applyUpdate(this.doc, new Uint8Array(buf));
      }
    });
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    // Export open-format files: board.json + markdown files
    if (url.pathname.endsWith('/export')) {
      return this.handleExport();
    }

    if (request.headers.get('Upgrade') !== 'websocket') {
      return new Response('Expected WebSocket', { status: 426 });
    }

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);

    this.ctx.acceptWebSocket(server);

    // Send full Yjs state snapshot to newly connected client
    const fullState = Y.encodeStateAsUpdate(this.doc);
    server.send(frameMessage(MSG_YJS_UPDATE, fullState));

    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, message: ArrayBuffer | string) {
    if (typeof message === 'string') return;
    const data = new Uint8Array(message);
    if (data.length < 2) return;

    const msgType = data[0];
    const payload = data.subarray(1);

    if (msgType === MSG_YJS_UPDATE) {
      Y.applyUpdate(this.doc, payload);
      this.persistDebounced();
    }

    // Broadcast to all other connected sockets
    for (const socket of this.ctx.getWebSockets()) {
      if (socket !== ws) {
        try {
          socket.send(data);
        } catch {
          // Socket may already be closing
        }
      }
    }
  }

  async webSocketClose(ws: WebSocket, code: number, reason: string) {
    try {
      ws.close(code, reason);
    } catch {
      // Ignore already-closed errors
    }
  }

  private persistDebounced() {
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.persist(), 400);
  }

  private persist() {
    const state = Y.encodeStateAsUpdate(this.doc);
    this.ctx.storage.sql.exec(
      'INSERT OR REPLACE INTO yjs_state (id, state) VALUES (?, ?)',
      'doc',
      state
    );
  }

  private handleExport(): Response {
    const graphMap = this.doc.getMap<unknown>('graph');
    const widgetsMap = graphMap.get('widgets') as Y.Map<unknown> | undefined;
    const connectionsMap = graphMap.get('connections') as Y.Map<unknown> | undefined;

    const widgets: AnyWidget[] = [];
    if (widgetsMap && typeof widgetsMap.forEach === 'function') {
      widgetsMap.forEach((val) => {
        if (val && typeof (val as Y.Map<unknown>).toJSON === 'function') {
          widgets.push((val as Y.Map<unknown>).toJSON() as AnyWidget);
        } else if (val && typeof val === 'object') {
          widgets.push(val as AnyWidget);
        }
      });
    }

    const connections: Connection[] = [];
    if (connectionsMap && typeof connectionsMap.forEach === 'function') {
      connectionsMap.forEach((val) => {
        if (val && typeof (val as Y.Map<unknown>).toJSON === 'function') {
          connections.push((val as Y.Map<unknown>).toJSON() as Connection);
        } else if (val && typeof val === 'object') {
          connections.push(val as Connection);
        }
      });
    }

    const boardJson: BoardGraph = {
      id: (graphMap.get('id') as string) || 'board',
      title: (graphMap.get('title') as string) || 'Untitled Board',
      createdAt: (graphMap.get('createdAt') as string) || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      widgets,
      connections,
    };

    const files: Record<string, string> = {
      'board.json': JSON.stringify(boardJson, null, 2),
    };

    for (const w of widgets) {
      if ('contentFile' in w && w.contentFile) {
        const ytext = this.doc.getText(`content:${w.id}`);
        files[w.contentFile] = ytext.toString();
      }
    }

    return new Response(JSON.stringify({ board: boardJson, files }, null, 2), {
      headers: { 'Content-Type': 'application/json' },
    });
  }
}

function frameMessage(type: number, payload: Uint8Array): Uint8Array {
  const out = new Uint8Array(1 + payload.length);
  out[0] = type;
  out.set(payload, 1);
  return out;
}
