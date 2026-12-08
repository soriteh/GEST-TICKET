import type { VercelRequest, VercelResponse } from '@vercel/node';

function bodyToString(body: unknown): string | undefined {
  if (body === undefined || body === null) return undefined;
  return typeof body === 'string' ? body : JSON.stringify(body);
}

export function createNeonAuthProxy(upstreamPath: string) {
  return async function neonAuthProxy(req: VercelRequest, res: VercelResponse) {
    const base = process.env.NEON_AUTH_BASE_URL;
    if (!base) return res.status(503).json({ error: 'NEON_AUTH_BASE_URL manquant.' });

    const baseUrl = new URL(base);
    const target = new URL(upstreamPath.replace(/^\\/+/, ''), baseUrl.toString().replace(/\\/$/, '') + '/');
    const rawUrl = req.url || '';
    const query = rawUrl.includes('?') ? rawUrl.slice(rawUrl.indexOf('?') + 1) : '';
    if (query) target.search = query;

    const headers = new Headers({
      accept: String(req.headers.accept || 'application/json'),
      host: baseUrl.host,
      'x-forwarded-proto': 'https',
    });
    for (const name of ['content-type', 'cookie', 'origin', 'referer', 'user-agent'] as const) {
      const value = req.headers[name];
      if (value) headers.set(name, String(value));
    }

    try {
      const upstream = await fetch(target, {
        method: req.method,
        headers,
        body: req.method === 'GET' || req.method === 'HEAD' ? undefined : bodyToString(req.body),
        redirect: 'manual',
        cache: 'no-store',
      });

      const contentType = upstream.headers.get('content-type');
      if (contentType) res.setHeader('Content-Type', contentType);
      const cacheControl = upstream.headers.get('cache-control');
      if (cacheControl) res.setHeader('Cache-Control', cacheControl);
      const cookies = upstream.headers.getSetCookie?.() || [];
      if (cookies.length) res.setHeader('Set-Cookie', cookies.map(cookie => cookie.replace(/;\\s*Domain=[^;]*/ig, '')));
      const location = upstream.headers.get('location');
      if (location) res.setHeader('Location', location);
      res.status(upstream.status);
      if (req.method === 'HEAD' || upstream.status === 204 || upstream.status === 304) return res.end();
      return res.send(Buffer.from(await upstream.arrayBuffer()));
    } catch (error) {
      console.error('Neon Auth proxy failed', error);
      return res.status(502).json({ error: 'Impossible de joindre Neon Auth.' });
    }
  };
}
