import type { VercelRequest, VercelResponse } from '@vercel/node';
import { neon } from '@neondatabase/serverless';
import { requireSession } from './_lib/auth.js';

const managers = new Set(['super_admin','admin','sales_manager']);
const clean = (v: unknown, max=300) => typeof v==='string' ? v.trim().slice(0,max) : '';
const uuid = (v: unknown) => typeof v==='string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);

export default async function handler(req: VercelRequest,res: VercelResponse) {
  res.setHeader('Cache-Control','no-store, max-age=0');
  if(!['GET','POST'].includes(req.method||'')) return res.status(405).json({error:'Méthode non autorisée.'});
  const user=await requireSession(req,res); if(!user) return;
  if(!process.env.DATABASE_URL) return res.status(503).json({error:'DATABASE_URL manquant.'});
  const sql=neon(process.env.DATABASE_URL);
  try {
    const profiles=await sql`SELECT role,is_active,seller_id FROM public.tm_profiles WHERE user_id=${user.id} LIMIT 1`;
    const profile=profiles[0]; if(!profile?.is_active) return res.status(403).json({error:'Profil absent ou désactivé.'});
    if(req.method==='GET') {
      const [sales,sellers,types,availableItems]=await Promise.all([
        sql`SELECT s.id,s.reference,s.sold_at,s.status,se.full_name AS seller_name,COALESCE(SUM(si.quantity),0)::bigint AS quantity,COALESCE(SUM(si.revenue),0)::bigint AS revenue,COALESCE(SUM(si.commission_amount),0)::bigint AS commission
             FROM public.sales s JOIN public.sellers se ON se.id=s.seller_id LEFT JOIN public.sale_items si ON si.sale_id=s.id
             GROUP BY s.id,se.full_name ORDER BY s.sold_at DESC LIMIT 100`,
        sql`SELECT id,full_name,commission_rate FROM public.sellers WHERE is_active=true ORDER BY full_name`,
        sql`SELECT id,name FROM public.ticket_types WHERE is_active=true ORDER BY name`,
        sql`SELECT di.id AS source_distribution_item_id,di.ticket_type_id,tt.name AS ticket_type_name,d.reference AS distribution_reference,di.quantity,
          (di.quantity-COALESCE((SELECT SUM(si.quantity) FROM public.sale_items si JOIN public.sales s ON s.id=si.sale_id WHERE si.source_distribution_item_id=di.id AND s.status='validated'),0))::bigint AS remaining
          FROM public.distribution_items di JOIN public.distributions d ON d.id=di.distribution_id JOIN public.ticket_types tt ON tt.id=di.ticket_type_id
          WHERE d.status='validated' AND ((d.seller_id IS NOT NULL) OR d.receiver_id IS NOT NULL) ORDER BY d.distributed_at DESC LIMIT 250`
      ]);
      return res.status(200).json({sales,sellers,ticketTypes:types,availableItems});
    }
    if(!managers.has(profile.role) && !profile.seller_id) return res.status(403).json({error:'Droits insuffisants pour enregistrer une vente.'});
    const body=typeof req.body==='string'?JSON.parse(req.body):req.body;
    const sellerId=profile.seller_id || clean(body?.seller_id,50);
    if(!uuid(sellerId)) return res.status(400).json({error:'Vendeur invalide ou non associé au compte.'});
    if(!Array.isArray(body?.items)||body.items.length<1||body.items.length>30) return res.status(400).json({error:'Ajoutez entre 1 et 30 lignes de vente.'});
    const items=body.items.map((item:any)=>({ticket_type_id:clean(item?.ticket_type_id,50),quantity:Number(item?.quantity),unit_price:Number(item?.unit_price),source_distribution_item_id:clean(item?.source_distribution_item_id,50)}));
    if(items.some((i:any)=>!uuid(i.ticket_type_id)||!Number.isSafeInteger(i.quantity)||i.quantity<1||!Number.isSafeInteger(i.unit_price)||i.unit_price<0||!uuid(i.source_distribution_item_id))) return res.status(400).json({error:'Une ligne de vente contient des valeurs invalides.'});
    if(new Set(items.map((item:any)=>item.source_distribution_item_id)).size!==items.length)return res.status(400).json({error:'Une seule ligne par lot distribué est autorisée dans une vente.'});
    const reference=`VTE-${new Date().toISOString().slice(0,10).replaceAll('-','')}-${crypto.randomUUID().slice(0,6).toUpperCase()}`;
    const periodStart=new Date(); periodStart.setDate(1); periodStart.setHours(0,0,0,0);
    const periodEnd=new Date(periodStart.getFullYear(),periodStart.getMonth()+1,0);
    const rows=await sql`WITH seller AS (
      SELECT id,commission_rate FROM public.sellers WHERE id=${sellerId} AND is_active=true
    ), input_items AS (
      SELECT * FROM jsonb_to_recordset(${JSON.stringify(items)}::jsonb) AS x(ticket_type_id uuid,quantity integer,unit_price bigint,source_distribution_item_id uuid)
    ), locked_items AS MATERIALIZED (
      SELECT x.*,pg_advisory_xact_lock(hashtextextended(x.source_distribution_item_id::text,1)) AS stock_lock FROM input_items x
    ), valid_items AS (
      SELECT x.ticket_type_id,x.quantity,x.unit_price,x.source_distribution_item_id,d.supplier_id
      FROM locked_items x
      JOIN public.distribution_items di ON di.id=x.source_distribution_item_id AND di.ticket_type_id=x.ticket_type_id
      JOIN public.distributions d ON d.id=di.distribution_id AND d.status='validated'
      WHERE di.quantity-COALESCE((SELECT SUM(si.quantity) FROM public.sale_items si JOIN public.sales s ON s.id=si.sale_id WHERE si.source_distribution_item_id=di.id AND s.status='validated'),0)>=x.quantity
        AND (d.seller_id=${sellerId} OR EXISTS (
        SELECT 1 FROM public.seller_receiver_assignments a WHERE a.seller_id=${sellerId} AND a.receiver_id=d.receiver_id
          AND a.valid_from<=current_date AND (a.valid_to IS NULL OR a.valid_to>=current_date)
      ))
    ), new_sale AS (
      INSERT INTO public.sales(reference,seller_id,sold_at,period_start,period_end,status,notes,created_by)
      SELECT ${reference},seller.id,now(),${periodStart.toISOString().slice(0,10)},${periodEnd.toISOString().slice(0,10)},'validated',${clean(body?.notes,1000)||null},${user.id}
      FROM seller WHERE (SELECT count(*) FROM valid_items)=(SELECT count(*) FROM input_items)
      RETURNING id,reference,sold_at,status,receiver_commission_rate
    ), inserted_items AS (
      INSERT INTO public.sale_items(sale_id,ticket_type_id,quantity,unit_price,commission_rate,revenue,commission_amount,receiver_commission_rate,receiver_commission_amount,source_distribution_item_id,supplier_id)
      SELECT ns.id,x.ticket_type_id,x.quantity,x.unit_price,seller.commission_rate,
        (x.quantity::bigint*x.unit_price)::bigint,
        round((x.quantity::numeric*x.unit_price*seller.commission_rate)/100)::bigint,
        COALESCE(ns.receiver_commission_rate,0),round((x.quantity::numeric*x.unit_price*COALESCE(ns.receiver_commission_rate,0))/100)::bigint,
        x.source_distribution_item_id,x.supplier_id
      FROM new_sale ns CROSS JOIN seller CROSS JOIN valid_items x
      RETURNING sale_id,quantity,revenue,commission_amount
    )
    SELECT ns.id,ns.reference,ns.sold_at,ns.status,count(ii.sale_id)::int AS lines,
      COALESCE(sum(ii.quantity),0)::bigint AS quantity,COALESCE(sum(ii.revenue),0)::bigint AS revenue
    FROM new_sale ns LEFT JOIN inserted_items ii ON ii.sale_id=ns.id GROUP BY ns.id,ns.reference,ns.sold_at,ns.status`;
    if(!rows[0] || Number(rows[0].lines)!==items.length) return res.status(400).json({error:'Vente non créée : vérifiez les distributions attribuées au vendeur et les types de tickets.'});
    return res.status(201).json({item:rows[0]});
  } catch(error) {
    console.error('GEST-TICKET sales API failed',error);
    return res.status(500).json({error:'Impossible de traiter la vente.'});
  }
}
