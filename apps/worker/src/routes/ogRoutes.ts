import type { OgData } from '@formicidae/types';
import { errorResponse, jsonResponse, type Env } from '../env';

export async function handleOgFetch(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const targetUrl = url.searchParams.get('url');
  const origin = env.CORS_ORIGIN;

  if (!targetUrl) {
    return errorResponse('Missing url parameter', 400, origin);
  }

  let parsed: URL;
  try {
    parsed = new URL(targetUrl);
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return errorResponse('Only http/https URLs supported', 400, origin);
    }
  } catch {
    return errorResponse('Invalid URL', 400, origin);
  }

  try {
    const resp = await fetch(parsed.toString(), {
      headers: {
        'User-Agent': 'FormicidaeBot/1.0 (+https://formicidae.app)',
        Accept: 'text/html',
      },
      redirect: 'follow',
    });

    const html = await resp.text();
    const title =
      extractMeta(html, 'og:title') ||
      extractTitle(html) ||
      parsed.hostname;
    const description =
      extractMeta(html, 'og:description') ||
      extractMeta(html, 'description') ||
      '';
    const rawThumb = extractMeta(html, 'og:image') || '';
    const thumbnail = rawThumb ? resolveUrl(rawThumb, parsed) : '';
    const favicon = `https://www.google.com/s2/favicons?domain=${parsed.hostname}&sz=32`;

    const data: OgData = {
      url: parsed.toString(),
      title: decodeEntities(title).slice(0, 140),
      description: decodeEntities(description).slice(0, 240),
      thumbnail,
      favicon,
    };
    return jsonResponse(data, 200, origin);
  } catch {
    const fallback: OgData = {
      url: parsed.toString(),
      title: parsed.hostname,
      description: '',
      thumbnail: '',
      favicon: `https://www.google.com/s2/favicons?domain=${parsed.hostname}&sz=32`,
    };
    return jsonResponse(fallback, 200, origin);
  }
}

function extractMeta(html: string, key: string): string {
  const re1 = new RegExp(
    `<meta[^>]+(?:property|name)=["']${escapeRe(key)}["'][^>]+content=["']([^"']*)["']`,
    'i'
  );
  const re2 = new RegExp(
    `<meta[^>]+content=["']([^"']*)["'][^>]+(?:property|name)=["']${escapeRe(key)}["']`,
    'i'
  );
  return re1.exec(html)?.[1] || re2.exec(html)?.[1] || '';
}

function extractTitle(html: string): string {
  const m = /<title[^>]*>([^<]*)<\/title>/i.exec(html);
  return m?.[1]?.trim() || '';
}

function resolveUrl(raw: string, base: URL): string {
  try {
    return new URL(raw, base).toString();
  } catch {
    return '';
  }
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function decodeEntities(s: string): string {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}
