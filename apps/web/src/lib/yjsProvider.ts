import * as Y from 'yjs';

const MSG_YJS_UPDATE = 0;
const MSG_AWARENESS = 1;

export interface PeerAwareness {
  clientId: number;
  name: string;
  color: string;
  cursor?: { x: number; y: number } | null;
}

type StatusListener = (status: 'connecting' | 'connected' | 'offline') => void;
type AwarenessListener = (peers: Map<number, PeerAwareness>) => void;

export class FormicidaeYjsProvider {
  public doc: Y.Doc;
  public boardId: string;
  public status: 'connecting' | 'connected' | 'offline' = 'connecting';
  public peers = new Map<number, PeerAwareness>();

  private ws: WebSocket | null = null;
  private destroyed = false;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private reconnectAttempts = 0;
  private statusListeners = new Set<StatusListener>();
  private awarenessListeners = new Set<AwarenessListener>();
  private localAwareness: PeerAwareness;
  private storageKey: string;

  constructor(boardId: string, doc: Y.Doc, userName = 'Anonymous') {
    this.boardId = boardId;
    this.doc = doc;
    this.storageKey = `formicidae_yjs_${boardId}`;

    const palette = ['#ef4444', '#f59e0b', '#10b981', '#3b82f6', '#8b5cf6', '#ec4899'];
    this.localAwareness = {
      clientId: doc.clientID,
      name: userName,
      color: palette[doc.clientID % palette.length],
      cursor: null,
    };

    // Hydrate from localStorage for instant offline/local-first load
    this.loadLocal();

    // Listen to local doc updates → persist locally + send over WS
    this.doc.on('update', this.handleDocUpdate);

    this.connect();
  }

  private getWsUrl(): string {
    const customWs = import.meta.env.VITE_WS_URL as string | undefined;
    const token = localStorage.getItem('formicidae_token');
    const base = customWs
      ? customWs
      : `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}/ws`;
    const params = new URLSearchParams({ boardId: this.boardId });
    if (token) params.set('token', token);
    return `${base}?${params.toString()}`;
  }

  private connect() {
    if (this.destroyed) return;
    this.setStatus('connecting');

    try {
      const ws = new WebSocket(this.getWsUrl());
      ws.binaryType = 'arraybuffer';
      this.ws = ws;

      ws.onopen = () => {
        if (this.destroyed) return;
        this.reconnectAttempts = 0;
        this.setStatus('connected');
        // Send our current state vector/update so offline edits merge on reconnect
        const update = Y.encodeStateAsUpdate(this.doc);
        ws.send(frameMessage(MSG_YJS_UPDATE, update));
        this.broadcastAwareness();
      };

      ws.onmessage = (event) => {
        if (!(event.data instanceof ArrayBuffer)) return;
        const data = new Uint8Array(event.data);
        if (data.length < 2) return;
        const msgType = data[0];
        const payload = data.subarray(1);

        if (msgType === MSG_YJS_UPDATE) {
          Y.applyUpdate(this.doc, payload, 'remote');
          this.saveLocal();
        } else if (msgType === MSG_AWARENESS) {
          try {
            const peer = JSON.parse(new TextDecoder().decode(payload)) as PeerAwareness;
            if (peer.clientId !== this.doc.clientID) {
              this.peers.set(peer.clientId, peer);
              this.emitAwareness();
            }
          } catch {
            // Ignore malformed awareness packets
          }
        }
      };

      ws.onclose = () => {
        if (this.destroyed) return;
        this.setStatus('offline');
        this.scheduleReconnect();
      };

      ws.onerror = () => {
        if (this.destroyed) return;
        this.setStatus('offline');
      };
    } catch {
      this.setStatus('offline');
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect() {
    if (this.reconnectTimer || this.destroyed || this.reconnectAttempts >= 5) return;
    const delay = Math.min(30_000, 3000 * Math.pow(2, this.reconnectAttempts));
    this.reconnectAttempts += 1;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, delay);
  }

  private handleDocUpdate = (update: Uint8Array, origin: unknown) => {
    this.saveLocal();
    if (origin === 'remote') return;
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(frameMessage(MSG_YJS_UPDATE, update));
    }
  };

  public setCursor(cursor: { x: number; y: number } | null) {
    this.localAwareness.cursor = cursor;
    this.broadcastAwareness();
  }

  private broadcastAwareness() {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    const bytes = new TextEncoder().encode(JSON.stringify(this.localAwareness));
    this.ws.send(frameMessage(MSG_AWARENESS, bytes));
  }

  private loadLocal() {
    try {
      const b64 = localStorage.getItem(this.storageKey);
      if (b64) {
        const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
        Y.applyUpdate(this.doc, bin, 'local-init');
      }
    } catch {
      // Ignore corrupt local cache
    }
  }

  private saveLocal() {
    try {
      const state = Y.encodeStateAsUpdate(this.doc);
      let binary = '';
      for (let i = 0; i < state.length; i++) {
        binary += String.fromCharCode(state[i]);
      }
      localStorage.setItem(this.storageKey, btoa(binary));
    } catch {
      // Ignore storage quota errors
    }
  }

  public onStatus(cb: StatusListener): () => void {
    this.statusListeners.add(cb);
    cb(this.status);
    return () => this.statusListeners.delete(cb);
  }

  public onAwareness(cb: AwarenessListener): () => void {
    this.awarenessListeners.add(cb);
    cb(this.peers);
    return () => this.awarenessListeners.delete(cb);
  }

  private setStatus(status: 'connecting' | 'connected' | 'offline') {
    this.status = status;
    this.statusListeners.forEach((cb) => cb(status));
  }

  private emitAwareness() {
    this.awarenessListeners.forEach((cb) => cb(new Map(this.peers)));
  }

  public destroy() {
    this.destroyed = true;
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.doc.off('update', this.handleDocUpdate);
    this.ws?.close();
    this.statusListeners.clear();
    this.awarenessListeners.clear();
  }
}

function frameMessage(type: number, payload: Uint8Array): Uint8Array {
  const out = new Uint8Array(1 + payload.length);
  out[0] = type;
  out.set(payload, 1);
  return out;
}
