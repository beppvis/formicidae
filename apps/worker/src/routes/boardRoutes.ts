import type { BoardMeta } from '@formicidae/types';
import { authenticateRequest } from '../auth';
import { corsHeaders, errorResponse, jsonResponse, type Env } from '../env';

const COVER_PALETTE = ['#6366f1', '#ec4899', '#10b981', '#f59e0b', '#3b82f6', '#8b5cf6'];

async function getUserBoardIds(env: Env, userId: string): Promise<string[]> {
  const raw = await env.KV.get(`user_boards:${userId}`);
  return raw ? (JSON.parse(raw) as string[]) : [];
}

async function addUserBoardId(env: Env, userId: string, boardId: string): Promise<void> {
  const ids = await getUserBoardIds(env, userId);
  if (!ids.includes(boardId)) {
    ids.unshift(boardId);
    await env.KV.put(`user_boards:${userId}`, JSON.stringify(ids));
  }
}

async function removeUserBoardId(env: Env, userId: string, boardId: string): Promise<void> {
  const ids = await getUserBoardIds(env, userId);
  const next = ids.filter((id) => id !== boardId);
  await env.KV.put(`user_boards:${userId}`, JSON.stringify(next));
}

export async function handleBoards(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname;
  const origin = env.CORS_ORIGIN;

  const claims = await authenticateRequest(request, env);
  if (!claims) {
    return errorResponse('Unauthorized', 401, origin);
  }

  // GET /boards — list boards accessible to user
  if (path === '/boards' && request.method === 'GET') {
    const ids = await getUserBoardIds(env, claims.sub);
    const boards = (
      await Promise.all(
        ids.map(async (id) => {
          const raw = await env.KV.get(`board:${id}`);
          return raw ? (JSON.parse(raw) as BoardMeta) : null;
        })
      )
    ).filter((b): b is BoardMeta => b !== null);

    return jsonResponse({ boards }, 200, origin);
  }

  // POST /boards — create a new board
  if (path === '/boards' && request.method === 'POST') {
    const body = (await request.json().catch(() => ({}))) as {
      id?: string;
      title?: string;
      cover?: string;
    };

    const id = body.id || crypto.randomUUID().slice(0, 12);
    const now = new Date().toISOString();
    const meta: BoardMeta = {
      id,
      title: body.title?.trim() || 'Untitled Board',
      cover: body.cover || COVER_PALETTE[Math.floor(Math.random() * COVER_PALETTE.length)],
      ownerId: claims.sub,
      createdAt: now,
      updatedAt: now,
      memberIds: [claims.sub],
    };

    await env.KV.put(`board:${id}`, JSON.stringify(meta));
    await addUserBoardId(env, claims.sub, id);

    return jsonResponse({ board: meta }, 201, origin);
  }

  // Match /boards/:id/*
  const match = path.match(/^\/boards\/([^/]+)(?:\/(.*))?$/);
  if (!match) {
    return errorResponse('Not found', 404, origin);
  }

  const boardId = match[1];
  const subPath = match[2] || '';

  const rawMeta = await env.KV.get(`board:${boardId}`);
  if (!rawMeta) {
    return errorResponse('Board not found', 404, origin);
  }
  const meta = JSON.parse(rawMeta) as BoardMeta;

  // GET /boards/:id/export — export open-format board.json + .md files from DO
  if (subPath === 'export' && request.method === 'GET') {
    const doId = env.BOARD_DO.idFromName(boardId);
    const resp = await env.BOARD_DO.get(doId).fetch(
      new Request(`https://do/export`)
    );
    const data = await resp.text();
    return new Response(data, {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        ...corsHeaders(origin),
      },
    });
  }

  // POST /boards/:id/join — join a shared board via link
  if (subPath === 'join' && request.method === 'POST') {
    if (!meta.memberIds.includes(claims.sub)) {
      meta.memberIds.push(claims.sub);
      meta.updatedAt = new Date().toISOString();
      await env.KV.put(`board:${boardId}`, JSON.stringify(meta));
      await addUserBoardId(env, claims.sub, boardId);
    }
    return jsonResponse({ board: meta }, 200, origin);
  }

  // Require membership for GET/PATCH/DELETE
  if (!meta.memberIds.includes(claims.sub)) {
    return errorResponse('Forbidden', 403, origin);
  }

  if (!subPath && request.method === 'GET') {
    return jsonResponse({ board: meta }, 200, origin);
  }

  if (!subPath && request.method === 'PATCH') {
    const body = (await request.json().catch(() => ({}))) as {
      title?: string;
      cover?: string;
    };
    if (body.title !== undefined) meta.title = body.title.trim() || 'Untitled Board';
    if (body.cover !== undefined) meta.cover = body.cover;
    meta.updatedAt = new Date().toISOString();
    await env.KV.put(`board:${boardId}`, JSON.stringify(meta));
    return jsonResponse({ board: meta }, 200, origin);
  }

  if (!subPath && request.method === 'DELETE') {
    if (meta.ownerId !== claims.sub) {
      return errorResponse('Only the owner can delete a board', 403, origin);
    }
    await env.KV.delete(`board:${boardId}`);
    await Promise.all(meta.memberIds.map((uid) => removeUserBoardId(env, uid, boardId)));
    return jsonResponse({ deleted: true }, 200, origin);
  }

  return errorResponse('Not found', 404, origin);
}
