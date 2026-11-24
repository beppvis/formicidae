import { BoardDO } from './BoardDO';
import { authenticateRequest } from './auth';
import { corsHeaders, errorResponse, jsonResponse, type Env } from './env';
import { handleAuth } from './routes/authRoutes';
import { handleBoards } from './routes/boardRoutes';
import { handleOgFetch } from './routes/ogRoutes';

export { BoardDO };

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const origin = env.CORS_ORIGIN;

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }

    // Health check
    if (url.pathname === '/health') {
      return jsonResponse({ ok: true, service: 'formicidae-worker' }, 200, origin);
    }

    // Auth REST endpoints
    if (url.pathname.startsWith('/auth')) {
      return handleAuth(request, env);
    }

    // Board REST endpoints
    if (url.pathname.startsWith('/boards')) {
      return handleBoards(request, env);
    }

    // OG link preview endpoint
    if (url.pathname === '/og' && request.method === 'GET') {
      return handleOgFetch(request, env);
    }

    // WebSocket upgrade → route to BoardDO by boardId
    if (request.headers.get('Upgrade') === 'websocket') {
      const boardId = url.searchParams.get('boardId');
      if (!boardId) {
        return errorResponse('Missing boardId', 400, origin);
      }

      // Optional auth check when token is provided; also allow local/dev rooms
      const token = url.searchParams.get('token');
      if (token) {
        const claims = await authenticateRequest(request, env);
        if (!claims) {
          return errorResponse('Invalid token', 401, origin);
        }
      }

      const id = env.BOARD_DO.idFromName(boardId);
      return env.BOARD_DO.get(id).fetch(request);
    }

    return errorResponse('Not found', 404, origin);
  },
};
