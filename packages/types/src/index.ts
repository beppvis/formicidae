// ─── Widget Types ─────────────────────────────────────────────────────────────

export type WidgetType = 'note' | 'image' | 'pdf' | 'link' | 'todo' | 'board' | 'color';

export interface WidgetBase {
  id: string;
  type: WidgetType;
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
}

export interface NoteWidget extends WidgetBase {
  type: 'note';
  color: string;         // background tint (hex or 'transparent')
  contentFile: string;   // "notes/<id>.md"
}

export interface ImageWidget extends WidgetBase {
  type: 'image';
  src: string;           // base64 data URL or asset path
  caption: string;
}

export interface PdfWidget extends WidgetBase {
  type: 'pdf';
  src: string;           // base64 data URL (application/pdf)
  filename: string;
}

export interface LinkWidget extends WidgetBase {
  type: 'link';
  url: string;
  title: string;
  description: string;
  thumbnail: string;     // OG image URL
  favicon: string;
}

export interface TodoWidget extends WidgetBase {
  type: 'todo';
  title: string;
  contentFile: string;   // "todos/<id>.md" (GFM task list)
}

export interface BoardWidget extends WidgetBase {
  type: 'board';
  boardId: string;       // child board ID → its own Durable Object
  label: string;
  cover: string;         // solid color hex for the cover area
  contentFile: string;   // "boards/<id>.md" brief/description
}

export interface ColorWidget extends WidgetBase {
  type: 'color';
  color: string;
  label: string;
}

export type AnyWidget =
  | NoteWidget
  | ImageWidget
  | PdfWidget
  | LinkWidget
  | TodoWidget
  | BoardWidget
  | ColorWidget;

// ─── Graph / Board ─────────────────────────────────────────────────────────────

export type AnchorSide = 'top' | 'right' | 'bottom' | 'left';

export interface Connection {
  id: string;
  fromWidgetId: string;
  toWidgetId: string;
  fromSide?: AnchorSide;
  toSide?: AnchorSide;
  midOffset?: number;
}

export interface BoardGraph {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  widgets: AnyWidget[];
  connections: Connection[];
}

// ─── Auth / User ───────────────────────────────────────────────────────────────

export interface User {
  id: string;
  email: string;
  createdAt: string;
}

export interface BoardMeta {
  id: string;
  title: string;
  cover: string;         // color used on dashboard card
  ownerId: string;
  createdAt: string;
  updatedAt: string;
  memberIds: string[];   // collaborators
}

// ─── API Payloads ──────────────────────────────────────────────────────────────

export interface AuthResponse {
  token: string;
  user: User;
}

export interface OgData {
  url: string;
  title: string;
  description: string;
  thumbnail: string;
  favicon: string;
}

// ─── Milanote card color palette ──────────────────────────────────────────────

export const CARD_COLORS = [
  { label: 'White',       value: '#ffffff' },
  { label: 'Yellow',      value: '#fef9c3' },
  { label: 'Orange',      value: '#ffedd5' },
  { label: 'Pink',        value: '#fce7f3' },
  { label: 'Purple',      value: '#ede9fe' },
  { label: 'Blue',        value: '#dbeafe' },
  { label: 'Cyan',        value: '#cffafe' },
  { label: 'Green',       value: '#dcfce7' },
  { label: 'Grey',        value: '#f3f4f6' },
  { label: 'Transparent', value: 'transparent' },
] as const;

export type CardColor = (typeof CARD_COLORS)[number]['value'];

export const DEFAULT_WIDGET_SIZES: Record<WidgetType, { width: number; height: number }> = {
  note:  { width: 280, height: 200 },
  image: { width: 320, height: 240 },
  pdf:   { width: 360, height: 420 },
  link:  { width: 280, height: 180 },
  todo:  { width: 260, height: 240 },
  board: { width: 200, height: 160 },
  color: { width: 400, height: 300 },
};
