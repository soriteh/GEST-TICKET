import type { VercelRequest, VercelResponse } from '@vercel/node';
import { neon } from '@neondatabase/serverless';
import { requireSession } from './_lib/auth.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  if (req.method !== 'GET') return res.status(405).json({ error: 'Méthode non autorisée.' });
  const user = await requireSession(req, res);
  if (!user) return;
  if (!process.env.DATABASE_URL) return res.status(503).json({ error: 'DATABASE_URL manquant.' });

  try {
    const sql = neon(process.env.DATABASE_URL);
    const [profileRows, metricsRows, activityRows, stockRows, trendRows, stockTypeRows] = await Promise.all([
      sql`SELECT role, is_active FROM public.tm_profiles WHERE user_id = ${user.id} LIMIT 1`,
      sql`SELECT
        COALESCE((SELECT SUM(quantity) FROM public.ticket_receipts WHERE status='validated'),0)::bigint AS received,
        COALESCE((SELECT SUM(di.quantity) FROM public.distribution_items di JOIN public.distributions d ON d.id=di.distribution_id WHERE d.status='validated'),0)::bigint AS distributed,
        COALESCE((SELECT SUM(si.quantity) FROM public.sale_items si JOIN public.sales s ON s.id=si.sale_id WHERE s.status='validated'),0)::bigint AS sold,
        GREATEST(0,COALESCE((SELECT SUM(quantity) FROM public.ticket_receipts WHERE status='validated'),0)-COALESCE((SELECT SUM(si.quantity) FROM public.sale_items si JOIN public.sales s ON s.id=si.sale_id WHERE s.status='validated'),0))::bigint AS available,
        COALESCE((SELECT SUM(si.revenue) FROM public.sale_items si JOIN public.sales s ON s.id=si.sale_id WHERE s.status='validated' AND s.sold_at >= date_trunc('month',now()) AND s.sold_at < date_trunc('month',now()) + interval '1 month'),0)::bigint AS sales_amount,
        COALESCE((SELECT SUM(r.amount) FROM public.remittances r WHERE r.paid_at >= date_trunc('month',now()) AND r.paid_at < date_trunc('month',now()) + interval '1 month'),0)::bigint AS remitted,
        COALESCE((SELECT SUM(si.commission_amount) FROM public.sale_items si JOIN public.sales s ON s.id=si.sale_id WHERE s.status='validated' AND s.sold_at >= date_trunc('month',now()) AND s.sold_at < date_trunc('month',now()) + interval '1 month'),0)::bigint AS seller_commissions`,
      sql`SELECT reference, occurred_at, status, operation FROM (
        SELECT r.reference, r.received_at AS occurred_at, r.status, 'Réception' AS operation FROM public.ticket_receipts r
        UNION ALL SELECT d.reference, d.distributed_at AS occurred_at, d.status, 'Distribution' AS operation FROM public.distributions d
        UNION ALL SELECT s.reference, s.sold_at AS occurred_at, s.status, 'Vente' AS operation FROM public.sales s
        UNION ALL SELECT r.reference, r.paid_at AS occurred_at, 'validated' AS status, 'Reversement' AS operation FROM public.remittances r
      ) operations ORDER BY occurred_at DESC LIMIT 8`,
      sql`SELECT 'Fournisseur' AS actor, COALESCE(SUM(quantity),0)::bigint AS quantity FROM public.ticket_receipts WHERE status='validated'
        UNION ALL SELECT 'Réceptionnaires', COALESCE(SUM(di.quantity),0)::bigint FROM public.distribution_items di JOIN public.distributions d ON d.id=di.distribution_id WHERE d.status='validated'
        UNION ALL SELECT 'Vendeurs', COALESCE(SUM(si.quantity),0)::bigint FROM public.sale_items si JOIN public.sales s ON s.id=si.sale_id WHERE s.status='validated'`,
      sql`SELECT to_char(months.month_start,'YYYY-MM') AS month,
        COALESCE(SUM(si.quantity),0)::bigint AS tickets_sold,
        COALESCE(SUM(si.revenue),0)::bigint AS revenue
        FROM generate_series(date_trunc('month',now()) - interval '5 months', date_trunc('month',now()), interval '1 month') AS months(month_start)
        LEFT JOIN public.sales s ON s.sold_at >= months.month_start AND s.sold_at < months.month_start + interval '1 month' AND s.status='validated'
        LEFT JOIN public.sale_items si ON si.sale_id=s.id
        GROUP BY months.month_start ORDER BY months.month_start`,
      sql`SELECT tt.name AS ticket_type,
        COALESCE((SELECT SUM(tr.quantity) FROM public.ticket_receipts tr WHERE tr.ticket_type_id=tt.id AND tr.status='validated'),0)::bigint AS received,
        COALESCE((SELECT SUM(di.quantity) FROM public.distribution_items di JOIN public.distributions d ON d.id=di.distribution_id WHERE di.ticket_type_id=tt.id AND d.status='validated'),0)::bigint AS distributed,
        COALESCE((SELECT SUM(si.quantity) FROM public.sale_items si JOIN public.sales s ON s.id=si.sale_id WHERE si.ticket_type_id=tt.id AND s.status='validated'),0)::bigint AS sold,
        GREATEST(0,COALESCE((SELECT SUM(tr.quantity) FROM public.ticket_receipts tr WHERE tr.ticket_type_id=tt.id AND tr.status='validated'),0)-COALESCE((SELECT SUM(si.quantity) FROM public.sale_items si JOIN public.sales s ON s.id=si.sale_id WHERE si.ticket_type_id=tt.id AND s.status='validated'),0))::bigint AS available
        FROM public.ticket_types tt WHERE tt.is_active=true ORDER BY tt.name`
    ]);
    const profile = profileRows[0];
    if (!profile || !profile.is_active) return res.status(403).json({ error: 'Profil absent ou désactivé.' });
    return res.status(200).json({
      user: { id: user.id, name: user.name ?? user.email ?? 'Utilisateur', role: profile.role },
      metrics: metricsRows[0],
      activity: activityRows,
      stockFlow: stockRows,
      trend: trendRows,
      stockByType: stockTypeRows,
    });
  } catch (error) {
    console.error('GEST-TICKET dashboard query failed', error);
    return res.status(500).json({ error: 'Impossible de charger les indicateurs.' });
  }
}
