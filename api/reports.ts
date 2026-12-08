import type { VercelRequest,VercelResponse } from '@vercel/node';
import { neon } from '@neondatabase/serverless';
import { requireSession } from './_lib/auth.js';
export default async function handler(req:VercelRequest,res:VercelResponse){
 res.setHeader('Cache-Control','no-store, max-age=0');
 if(req.method!=='GET')return res.status(405).json({error:'Méthode non autorisée.'});
 const user=await requireSession(req,res);if(!user)return;
 if(!process.env.DATABASE_URL)return res.status(503).json({error:'DATABASE_URL manquant.'});
 const sql=neon(process.env.DATABASE_URL);
 try{
  const p=await sql`SELECT role,is_active FROM public.tm_profiles WHERE user_id=${user.id} LIMIT 1`;
  if(!p[0]?.is_active)return res.status(403).json({error:'Profil absent ou désactivé.'});
  const [sales,stock,receivers,sellers,supplierStock]=await Promise.all([
   sql`SELECT date_trunc('month',s.sold_at)::date AS month,COUNT(DISTINCT s.id)::int AS sales_count,COALESCE(SUM(si.quantity),0)::bigint AS tickets_sold,COALESCE(SUM(si.revenue),0)::bigint AS revenue,COALESCE(SUM(si.commission_amount),0)::bigint AS seller_commission FROM public.sales s LEFT JOIN public.sale_items si ON si.sale_id=s.id WHERE s.status='validated' GROUP BY 1 ORDER BY 1 DESC LIMIT 12`,
   sql`SELECT tt.name AS ticket_type,COALESCE((SELECT SUM(tr.quantity) FROM public.ticket_receipts tr WHERE tr.ticket_type_id=tt.id AND tr.status='validated'),0)::bigint AS received,COALESCE((SELECT SUM(di.quantity) FROM public.distribution_items di JOIN public.distributions d ON d.id=di.distribution_id WHERE di.ticket_type_id=tt.id AND d.status='validated'),0)::bigint AS distributed,COALESCE((SELECT SUM(si.quantity) FROM public.sale_items si JOIN public.sales s ON s.id=si.sale_id WHERE si.ticket_type_id=tt.id AND s.status='validated'),0)::bigint AS sold FROM public.ticket_types tt ORDER BY tt.name`,
   sql`SELECT * FROM public.receiver_monthly_commission_summary ORDER BY period_start DESC LIMIT 100`,
   sql`SELECT * FROM public.seller_financial_summary ORDER BY seller_code`,
   sql`SELECT * FROM public.supplier_ticket_stock ORDER BY supplier_name,ticket_type_name`
  ]);
  return res.status(200).json({sales,stock,receivers,sellers,supplierStock});
 }catch(error){console.error('GEST-TICKET reports API failed',error);return res.status(500).json({error:'Impossible de générer les rapports.'});}
}
