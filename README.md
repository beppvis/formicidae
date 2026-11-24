# Formicidae

A Milanote-inspired collaborative project planning application built with **React + Vite + TypeScript**, **Yjs CRDT**, and **Cloudflare Workers + Durable Objects**.

## Key Features
- **Infinite Dot-Grid Canvas**: Pan, zoom, fit-to-screen, and drag-and-drop widgets freely.
- **Milanote-Faithful UI**: Collapsible sidebar, floating vertical element palette, hover action toolbars, 10-swatch pastel/transparent color picker, 8-point resize handles, and SVG connection arrows.
- **6 Widget Types**:
  - **Note**: Simple Markdown (`Y.Text` + `react-markdown`)
  - **To-do List**: GFM `- [ ]` / `- [x]` checklists synced as Markdown
  - **Image**: Drag-and-drop / file upload with caption
  - **Link Preview**: Auto-fetches OpenGraph title, description, thumbnail, and favicon
  - **Nested Board**: Links to a child board with its own Durable Object CRDT room
  - **Color Block**: Resizable section/grouping background with editable label
- **Open File Format (Zero Lock-in)**:
  - Graph structure (positions, sizes, connections) → `board.json`
  - All text content (notes, to-dos, board briefs) → standalone `.md` files
  - Exportable directly from the sidebar (`Export JSON + Markdown`).
- **Real-time Collaboration**: Cloudflare Durable Objects with WebSocket Hibernation + SQLite persistence, plus local-first offline fallback.

## Local Development

```bash
pnpm install
pnpm dev
```

- Frontend runs at `http://localhost:5173` (proxies `/api` and `/ws` to Wrangler at `:8787`)
- You can also use **Offline / Local Mode** on the login screen without running the Worker.

## Cloudflare Deployment

1. Create a KV namespace for auth & board metadata:
   ```bash
   cd apps/worker
   npx wrangler kv namespace create KV
   ```
   Paste the returned `id` into `apps/worker/wrangler.toml`.
2. Set your JWT secret and CORS origin:
   ```bash
   npx wrangler secret put JWT_SECRET
   ```
3. Deploy the Worker + Durable Object:
   ```bash
   pnpm --filter @formicidae/worker deploy
   ```
4. Deploy the frontend to Cloudflare Pages:
   ```bash
   pnpm --filter @formicidae/web build
   npx wrangler pages deploy apps/web/dist --project-name formicidae
   ```
