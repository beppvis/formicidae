import type { User } from '@formicidae/types';
import { hashPassword, signJwt, verifyPassword, authenticateRequest } from '../auth';
import { errorResponse, jsonResponse, type Env } from '../env';

interface StoredUser extends User {
  passwordHash: string;
}

export async function handleAuth(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname;
  const origin = env.CORS_ORIGIN;

  if (path === '/auth/register' && request.method === 'POST') {
    const body = (await request.json().catch(() => null)) as {
      email?: string;
      password?: string;
    } | null;

    const email = body?.email?.trim().toLowerCase();
    const password = body?.password;

    if (!email || !password || password.length < 6) {
      return errorResponse('Valid email and password (min 6 chars) required', 400, origin);
    }

    const existing = await env.KV.get(`user:email:${email}`);
    if (existing) {
      return errorResponse('Account already exists for this email', 409, origin);
    }

    const userId = crypto.randomUUID();
    const passwordHash = await hashPassword(password);
    const stored: StoredUser = {
      id: userId,
      email,
      createdAt: new Date().toISOString(),
      passwordHash,
    };

    await env.KV.put(`user:email:${email}`, JSON.stringify(stored));
    await env.KV.put(`user:id:${userId}`, JSON.stringify({ id: userId, email, createdAt: stored.createdAt }));

    const token = await signJwt({ sub: userId, email }, env);
    const user: User = { id: userId, email, createdAt: stored.createdAt };
    return jsonResponse({ token, user }, 201, origin);
  }

  if (path === '/auth/login' && request.method === 'POST') {
    const body = (await request.json().catch(() => null)) as {
      email?: string;
      password?: string;
    } | null;

    const email = body?.email?.trim().toLowerCase();
    const password = body?.password;

    if (!email || !password) {
      return errorResponse('Email and password required', 400, origin);
    }

    const raw = await env.KV.get(`user:email:${email}`);
    if (!raw) {
      return errorResponse('Invalid credentials', 401, origin);
    }

    const stored = JSON.parse(raw) as StoredUser;
    const valid = await verifyPassword(password, stored.passwordHash);
    if (!valid) {
      return errorResponse('Invalid credentials', 401, origin);
    }

    const token = await signJwt({ sub: stored.id, email: stored.email }, env);
    const user: User = {
      id: stored.id,
      email: stored.email,
      createdAt: stored.createdAt,
    };
    return jsonResponse({ token, user }, 200, origin);
  }

  if (path === '/auth/me' && request.method === 'GET') {
    const claims = await authenticateRequest(request, env);
    if (!claims) {
      return errorResponse('Unauthorized', 401, origin);
    }
    const raw = await env.KV.get(`user:id:${claims.sub}`);
    if (!raw) {
      return errorResponse('User not found', 404, origin);
    }
    return jsonResponse({ user: JSON.parse(raw) }, 200, origin);
  }

  return errorResponse('Not found', 404, origin);
}
