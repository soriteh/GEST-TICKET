import type { VercelRequest, VercelResponse } from '@vercel/node';

export type SessionUser = { id: string; email?: string; name?: string };

export async function requireSession(req: VercelRequest, res: VercelResponse): Promise<SessionUser | null> {
  const authBase = process.env.NEON_AUTH_BASE_URL;
  if (!authBase) {
    res.status(503).json({ error: 'NEON_AUTH_BASE_URL manquant.' });
    return null;
  }
  const cookie = req.headers.cookie;
  if (!cookie) {
    res.status(401).json({ error: 'Session absente. Connectez-vous.' });
    return null;
  }
  try {
    const response = await fetch(`${authBase.replace(/\/$/, '')}/get-session`, {
      headers: { cookie, accept: 'application/json' },
      cache: 'no-store',
    });
    if (!response.ok) {
      res.status(401).json({ error: 'Session invalide ou expirée.' });
      return null;
    }
    const payload = await response.json() as { user?: SessionUser } | null;
    if (!payload?.user?.id) {
      res.status(401).json({ error: 'Session invalide ou expirée.' });
      return null;
    }
    return payload.user;
  } catch {
    res.status(503).json({ error: 'Service Neon Auth momentanément indisponible.' });
    return null;
  }
}
