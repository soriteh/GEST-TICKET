import type { VercelRequest, VercelResponse } from '@vercel/node';
import { neon } from '@neondatabase/serverless';
import { requireSession } from './_lib/auth.js';

const canManage = new Set(['super_admin', 'admin', 'sales_manager']);
const code = (prefix: string) => `${prefix}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
const clean = (value: unknown, max = 180) => typeof value === 'string' ? value.trim().slice(0, max) : '';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  const user = await requireSession(req, res);
  if (!user) return;
  if (!process.env.DATABASE_URL) return res.status(503).json({ error: 'DATABASE_URL manquant.' });
  const sql = neon(process.env.DATABASE_URL);
  try {
    const profiles = await sql`SELECT role, is_active FROM public.tm_profiles WHERE user_id = ${user.id} LIMIT 1`;
    const profile = profiles[0];
    if (!profile?.is_active) return res.status(403).json({ error: 'Profil absent ou désactivé.' });
    if (req.method === 'GET') {
      const [suppliers, receivers, sellers] = await Promise.all([
        sql`SELECT id, supplier_code AS code, name, contact_name, phone, email, address, is_active, created_at FROM public.suppliers ORDER BY created_at DESC`,
        sql`SELECT id, receiver_code AS code, full_name, phone, email, address, commission_rate, is_active, created_at FROM public.receivers ORDER BY created_at DESC`,
        sql`SELECT id, seller_code AS code, full_name, phone, commission_rate, is_active, created_at FROM public.sellers ORDER BY created_at DESC`,
      ]);
      return res.status(200).json({ suppliers, receivers, sellers });
    }
    if (req.method !== 'POST') return res.status(405).json({ error: 'Méthode non autorisée.' });
    if (!canManage.has(profile.role)) return res.status(403).json({ error: 'Droits insuffisants pour créer un partenaire.' });
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    const kind = clean(body?.kind, 20);
    const name = clean(body?.name, 160);
    const phone = clean(body?.phone, 40) || null;
    if (!name) return res.status(400).json({ error: 'Le nom est obligatoire.' });
    if (kind === 'supplier') {
      const rows = await sql`INSERT INTO public.suppliers (supplier_code, name, contact_name, phone, email, address, tax_id) VALUES (${code('FOU')}, ${name}, ${clean(body.contact_name,160)||null}, ${phone}, ${clean(body.email,180)||null}, ${clean(body.address,240)||null}, ${clean(body.tax_id,80)||null}) RETURNING id, supplier_code AS code, name, contact_name, phone, email, address, is_active, created_at`;
      return res.status(201).json({ item: rows[0] });
    }
    const rate = Number(body?.commission_rate ?? 0);
    if (!Number.isFinite(rate) || rate < 0 || rate > 100) return res.status(400).json({ error: 'Le taux de commission doit être compris entre 0 et 100 %.' });
    if (kind === 'receiver') {
      const rows = await sql`INSERT INTO public.receivers (receiver_code, full_name, phone, email, address, commission_rate) VALUES (${code('REC')}, ${name}, ${phone}, ${clean(body.email,180)||null}, ${clean(body.address,240)||null}, ${rate}) RETURNING id, receiver_code AS code, full_name, phone, email, address, commission_rate, is_active, created_at`;
      return res.status(201).json({ item: rows[0] });
    }
    if (kind === 'seller') {
      const rows = await sql`INSERT INTO public.sellers (seller_code, full_name, phone, commission_rate) VALUES (${code('VEN')}, ${name}, ${phone}, ${rate}) RETURNING id, seller_code AS code, full_name, phone, commission_rate, is_active, created_at`;
      return res.status(201).json({ item: rows[0] });
    }
    return res.status(400).json({ error: 'Type de partenaire invalide.' });
  } catch (error) {
    console.error('GEST-TICKET partners API failed', error);
    return res.status(500).json({ error: 'Impossible de traiter les partenaires.' });
  }
}
