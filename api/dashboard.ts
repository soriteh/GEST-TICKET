import type { VercelRequest, VercelResponse } from '@vercel/node';
import { neon } from '@neondatabase/serverless';
import { requireSession } from './_lib/auth.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  if (req.method !== 'GET') return res.status(405).json({ error: 'Méthode non autorisée.' });
  const user = await requireSession(req, res);
  if (!user) return;
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) return res.status(503).json({ error: 'DATABASE_URL manquant.' });

  try {
    const sql = neon(databaseUrl);
    const [profileRows, metricsRows, activityRows, stockRows] = await Promise.all([
      sql`SELECT role, is_active, seller_id, receiver_id FROM public.tm_profiles WHERE user_id = ${user.id} LIMIT 1`,
      sql`SELECT
        COALESCE((SELECT SUM(quantity) FROM public.ticket_receipts WHERE status='validated'),0)::bigint AS received,
        COALESCE((SELECT SUM(di.quantity) FROM public.distribution_items di JOIN public.distributions d ON d.id=di.distribution_id WHERE d.status='validated'),0)::bigint AS distributed,
        COALESCE((SELECT SUM(si.quantity) FROM public.sale_items si JOIN public.sales s ON s.id=si.sale_id WHERE s.status='validated'),0)::bigint AS sold,
        COALESCE((SELECT SUM(si.revenue) FROM public.sale_items si JOIN public.sales s ON s.id=si.sale_id WHERE s.status='validated' AND date_trunc('month',s.sold_at)=date_trunc('month',now())),0)::bigint AS sales_amount,
        COALESCE((SELECT SUM(r.amount) FROM public.remittances r WHERE date_trunc('month',r.paid_at)=date_trunc('month',now())),0)::bigint AS remitted,
        COALESCE((SELECT SUM(si.commission_amount) FROM public.sale_items si JOIN public.sales s ON s.id=si.sale_id WHERE s.status='validated'),0)::bigint AS seller_commissions`,
      sql`SELECT s.reference, s.sold_at AS occurred_at, s.status, 'Vente' AS operation FROM public.sales s ORDER BY s.created_at DESC LIMIT 6`,
      sql`SELECT 'Fournisseur' AS actor, COALESCE(SUM(quantity),0)::bigint AS quantity FROM public.ticket_receipts WHERE status='validated'
          UNION ALL SELECT 'Réceptionnaires', COALESCE(SUM(di.quantity),0)::bigint FROM public.distribution_items di JOIN public.distributions d ON d.id=di.distribution_id WHERE d.status='validated'
          UNION ALL SELECT 'Vendeurs', COALESCE(SUM(si.quantity),0)::bigint FROM public.sale_items si JOIN public.sales s ON s.id=si.sale_id WHERE s.status='validated'`,
    ]);
    const profile = profileRows[0];
    if (!profile || !profile.is_active) return res.status(403).json({ error: 'Profil absent ou désactivé.' });
    return res.status(200).json({
      user: { id: user.id, name: user.name ?? user.email ?? 'Utilisateur', role: profile.role },
      metrics: metricsRows[0],
      activity: activityRows,
      stockFlow: stockRows,
    });
  } catch (error) {
    console.error('GEST-TICKET dashboard query failed', error);
    return res.status(500).json({ error: 'Impossible de charger les indicateurs.' });
  }
}
