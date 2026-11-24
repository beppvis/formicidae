export interface Env {
  BOARD_DO: DurableObjectNamespace;
  KV: KVNamespace;
  JWT_SECRET: string;
  CORS_ORIGIN: string;
}

export function corsHeaders(origin?: string): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': origin || '*',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
  };
}

export function jsonResponse(
  data: unknown,
  status = 200,
  origin?: string
): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...corsHeaders(origin),
    },
  });
}

export function errorResponse(
  message: string,
  status = 400,
  origin?: string
): Response {
  return jsonResponse({ error: message }, status, origin);
}
