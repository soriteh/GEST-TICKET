import type { VercelRequest, VercelResponse } from '@vercel/node';
import { neon } from '@neondatabase/serverless';
import { requireSession } from './_lib/auth.js';

const managers = new Set(['super_admin', 'admin', 'stock_manager']);
const text = (value: unknown, max = 180) => typeof value === 'string' ? value.trim().slice(0, max) : '';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  if (!['GET', 'POST'].includes(req.method || '')) return res.status(405).json({ error: 'Méthode non autorisée.' });
  const user = await requireSession(req, res);
  if (!user) return;
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) return res.status(503).json({ error: 'DATABASE_URL manquant.' });

  try {
    const sql = neon(databaseUrl);
    const profiles = await sql`SELECT role, is_active FROM public.tm_profiles WHERE user_id = ${user.id} LIMIT 1`;
    const profile = profiles[0];
    if (!profile?.is_active) return res.status(403).json({ error: 'Profil absent ou désactivé.' });

    if (req.method === 'GET') {
      const [receipts, suppliers, ticketTypes] = await Promise.all([
        sql`SELECT r.id, r.reference, r.received_at, r.quantity, r.unit_cost, r.status, r.notes, s.name AS supplier_name, t.name AS ticket_type_name
             FROM public.ticket_receipts r JOIN public.suppliers s ON s.id = r.supplier_id
             LEFT JOIN public.ticket_types t ON t.id = r.ticket_type_id
             ORDER BY r.received_at DESC LIMIT 100`,
        sql`SELECT id, name FROM public.suppliers WHERE is_active = true ORDER BY name`,
        sql`SELECT id, name FROM public.ticket_types WHERE is_active = true ORDER BY name`,
      ]);
      return res.status(200).json({ receipts, suppliers, ticketTypes });
    }

    if (!managers.has(profile.role)) return res.status(403).json({ error: 'Droits insuffisants pour réceptionner le stock.' });
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    const supplierId = text(body?.supplier_id, 80);
    const ticketTypeId = text(body?.ticket_type_id, 80);
    const quantity = Number(body?.quantity);
    const unitCost = Number(body?.unit_cost);
    const notes = text(body?.notes, 1000) || null;
    if (!supplierId || !ticketTypeId) return res.status(400).json({ error: 'Le fournisseur et le type de ticket sont obligatoires.' });
    if (!Number.isSafeInteger(quantity) || quantity <= 0) return res.status(400).json({ error: 'La quantité doit être un entier positif.' });
    if (!Number.isSafeInteger(unitCost) || unitCost < 0) return res.status(400).json({ error: 'Le coût unitaire doit être un montant GNF positif ou nul.' });
    const reference = `REC-${new Date().toISOString().slice(0,10).replaceAll('-', '')}-${crypto.randomUUID().slice(0,6).toUpperCase()}`;
    const rows = await sql`INSERT INTO public.ticket_receipts
      (reference, supplier_id, ticket_type_id, received_at, quantity, unit_cost, status, notes, created_by)
      VALUES (${reference}, ${supplierId}, ${ticketTypeId}, now(), ${quantity}, ${unitCost}, 'validated', ${notes}, ${user.id})
      RETURNING id, reference, received_at, quantity, unit_cost, status, notes`;
    return res.status(201).json({ item: rows[0] });
  } catch (error) {
    console.error('GEST-TICKET stock API failed', error);
    return res.status(500).json({ error: 'Impossible de traiter la réception de stock.' });
  }
}
