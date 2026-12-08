import type { VercelRequest, VercelResponse } from '@vercel/node';
import { neon } from '@neondatabase/serverless';
import { requireSession } from './_lib/auth.js';

const managers = new Set(['super_admin', 'admin', 'stock_manager', 'sales_manager']);
const clean = (v: unknown, max = 300) => typeof v === 'string' ? v.trim().slice(0, max) : '';
const uuid = (v: unknown) => typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  if (!['GET', 'POST'].includes(req.method || '')) return res.status(405).json({ error: 'Méthode non autorisée.' });
  const user = await requireSession(req, res);
  if (!user) return;
  if (!process.env.DATABASE_URL) return res.status(503).json({ error: 'DATABASE_URL manquant.' });
  const sql = neon(process.env.DATABASE_URL);
  try {
    const profiles = await sql`SELECT role, is_active FROM public.tm_profiles WHERE user_id = ${user.id} LIMIT 1`;
    const profile = profiles[0];
    if (!profile?.is_active) return res.status(403).json({ error: 'Profil absent ou désactivé.' });
    if (req.method === 'GET') {
      const [distributions, suppliers, receivers, sellers, ticketTypes] = await Promise.all([
        sql`SELECT d.id, d.reference, d.distributed_at, d.status, d.notes, sp.name AS supplier_name, r.full_name AS receiver_name, se.full_name AS seller_name,
             COALESCE(json_agg(json_build_object('ticket_type_id',di.ticket_type_id,'ticket_type_name',tt.name,'quantity',di.quantity,'unit_price',di.reference_unit_price)) FILTER (WHERE di.id IS NOT NULL),'[]') AS items
             FROM public.distributions d LEFT JOIN public.suppliers sp ON sp.id=d.supplier_id
             LEFT JOIN public.receivers r ON r.id=d.receiver_id LEFT JOIN public.sellers se ON se.id=d.seller_id
             LEFT JOIN public.distribution_items di ON di.distribution_id=d.id LEFT JOIN public.ticket_types tt ON tt.id=di.ticket_type_id
             GROUP BY d.id,sp.name,r.full_name,se.full_name ORDER BY d.distributed_at DESC LIMIT 100`,
        sql`SELECT id,name FROM public.suppliers WHERE is_active=true ORDER BY name`,
        sql`SELECT id,full_name FROM public.receivers WHERE is_active=true ORDER BY full_name`,
        sql`SELECT id,full_name FROM public.sellers WHERE is_active=true ORDER BY full_name`,
        sql`SELECT id,name FROM public.ticket_types WHERE is_active=true ORDER BY name`,
      ]);
      return res.status(200).json({ distributions, suppliers, receivers, sellers, ticketTypes });
    }
    if (!managers.has(profile.role)) return res.status(403).json({ error: 'Droits insuffisants pour créer une distribution.' });
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    const supplierId = clean(body?.supplier_id, 50), receiverId = clean(body?.receiver_id, 50), sellerId = clean(body?.seller_id, 50);
    if (!uuid(supplierId) || (!uuid(receiverId) && !uuid(sellerId))) return res.status(400).json({ error: 'Le fournisseur et un destinataire (réceptionnaire ou vendeur) sont obligatoires.' });
    if (receiverId && sellerId) return res.status(400).json({ error: 'Une distribution cible soit un réceptionnaire, soit un vendeur.' });
    if (!Array.isArray(body?.items) || body.items.length < 1 || body.items.length > 30) return res.status(400).json({ error: 'Ajoutez entre 1 et 30 lignes de tickets.' });
    const items = body.items.map((item: any) => ({ ticket_type_id: clean(item?.ticket_type_id,50), quantity: Number(item?.quantity), reference_unit_price: Number(item?.reference_unit_price || 0) }));
    if (items.some((item: any) => !uuid(item.ticket_type_id) || !Number.isSafeInteger(item.quantity) || item.quantity < 1 || !Number.isSafeInteger(item.reference_unit_price) || item.reference_unit_price < 0)) return res.status(400).json({ error: 'Une ligne de distribution contient des valeurs invalides.' });
    if (new Set(items.map((item: any) => item.ticket_type_id)).size !== items.length) return res.status(400).json({ error: 'Regroupez les quantités par type de ticket : une seule ligne par type.' });
    const reference = `DST-${new Date().toISOString().slice(0,10).replaceAll('-','')}-${crypto.randomUUID().slice(0,6).toUpperCase()}`;
    const rows = await sql`WITH supplier_lock AS MATERIALIZED (
      SELECT pg_advisory_xact_lock(hashtextextended(${supplierId},0))
    ), input_items AS (
      SELECT * FROM jsonb_to_recordset(${JSON.stringify(items)}::jsonb) AS x(ticket_type_id uuid,quantity integer,reference_unit_price bigint)
    ), available_items AS (
      SELECT x.ticket_type_id,x.quantity,x.reference_unit_price,
        COALESCE(received.total,0)-COALESCE(distributed.total,0) AS available
      FROM input_items x CROSS JOIN supplier_lock
      LEFT JOIN LATERAL (
        SELECT SUM(tr.quantity)::bigint AS total FROM public.ticket_receipts tr
        WHERE tr.supplier_id=${supplierId} AND tr.ticket_type_id=x.ticket_type_id AND tr.status='validated'
      ) received ON true
      LEFT JOIN LATERAL (
        SELECT SUM(di.quantity)::bigint AS total FROM public.distribution_items di
        JOIN public.distributions d ON d.id=di.distribution_id
        WHERE d.supplier_id=${supplierId} AND d.status='validated' AND di.ticket_type_id=x.ticket_type_id
      ) distributed ON true
    ), new_distribution AS (
      INSERT INTO public.distributions (reference,supplier_id,receiver_id,seller_id,distributed_at,status,notes,created_by)
      SELECT ${reference},${supplierId},${receiverId || null},${sellerId || null},now(),'validated',${clean(body?.notes,1000)||null},${user.id}
      WHERE (SELECT count(*) FROM available_items WHERE available>=quantity)=(SELECT count(*) FROM input_items)
      RETURNING id,reference,distributed_at,status
    ), inserted_items AS (
      INSERT INTO public.distribution_items (distribution_id,ticket_type_id,quantity,reference_unit_price)
      SELECT nd.id,x.ticket_type_id,x.quantity,x.reference_unit_price
      FROM new_distribution nd CROSS JOIN input_items x
      RETURNING distribution_id
    )
    SELECT nd.id,nd.reference,nd.distributed_at,nd.status,count(ii.distribution_id)::int AS lines
    FROM new_distribution nd LEFT JOIN inserted_items ii ON ii.distribution_id=nd.id
    GROUP BY nd.id,nd.reference,nd.distributed_at,nd.status`;
    return res.status(201).json({ item: rows[0] });
  } catch (error) {
    console.error('GEST-TICKET distributions API failed', error);
    return res.status(500).json({ error: 'Impossible de traiter la distribution.' });
  }
}
