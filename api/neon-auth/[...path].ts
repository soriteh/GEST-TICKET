import type { VercelRequest, VercelResponse } from '@vercel/node';

function serializeBody(body: unknown): string | undefined {
  if (body === undefined || body === null) return undefined;
  return typeof body === 'string' ? body : JSON.stringify(body);
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const authBase = process.env.NEON_AUTH_BASE_URL;
  if (!authBase) return res.status(503).json({ error: 'NEON_AUTH_BASE_URL manquant.' });

  const authUrl = new URL(authBase);
  const pathParts = req.query.path;
  const authPath = Array.isArray(pathParts) ? pathParts : pathParts ? [pathParts] : [];
  const target = new URL(authPath.map((part) => encodeURIComponent(part)).join('/'), authUrl.toString().replace(/\/$/, '') + '/');
  const originalUrl = req.url || '';
  const queryString = originalUrl.includes('?') ? originalUrl.slice(originalUrl.indexOf('?') + 1) : '';
  if (queryString) target.search = queryString;

  const headers = new Headers();
  headers.set('accept', String(req.headers.accept || 'application/json'));
  headers.set('host', authUrl.host);
  if (req.headers['content-type']) headers.set('content-type', String(req.headers['content-type']));
  if (req.headers.cookie) headers.set('cookie', String(req.headers.cookie));
  if (req.headers.origin) headers.set('origin', String(req.headers.origin));
  if (req.headers.referer) headers.set('referer', String(req.headers.referer));
  if (req.headers['user-agent']) headers.set('user-agent', String(req.headers['user-agent']));
  headers.set('x-forwarded-host', String(req.headers.host || ''));
  headers.set('x-forwarded-proto', 'https');

  try {
    const upstream = await fetch(target, {
      method: req.method,
      headers,
      body: req.method === 'GET' || req.method === 'HEAD' ? undefined : serializeBody(req.body),
      redirect: 'manual',
      cache: 'no-store',
    });

    const contentType = upstream.headers.get('content-type');
    if (contentType) res.setHeader('Content-Type', contentType);
    const cacheControl = upstream.headers.get('cache-control');
    if (cacheControl) res.setHeader('Cache-Control', cacheControl);
    const setCookies = upstream.headers.getSetCookie?.() || [];
    if (setCookies.length) {
      res.setHeader('Set-Cookie', setCookies.map((cookie) =>
        cookie.replace(/;\\s*Domain=[^;]*/ig, '')
      ));
    }
    const location = upstream.headers.get('location');
    if (location) res.setHeader('Location', location);
    res.status(upstream.status);
    if (req.method === 'HEAD' || upstream.status === 204 || upstream.status === 304) return res.end();
    const responseBody = Buffer.from(await upstream.arrayBuffer());
    return res.send(responseBody);
  } catch (error) {
    console.error('Neon Auth proxy failed', error);
    return res.status(502).json({ error: 'Impossible de joindre Neon Auth.' });
  }
}
