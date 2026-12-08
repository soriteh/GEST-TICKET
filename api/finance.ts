import type { VercelRequest,VercelResponse } from '@vercel/node';
import { neon } from '@neondatabase/serverless';
import { requireSession } from './_lib/auth.js';
const financeRoles=new Set(['super_admin','admin','finance_manager']);
const clean=(v:unknown,max=300)=>typeof v==='string'?v.trim().slice(0,max):'';
const uuid=(v:unknown)=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
export default async function handler(req:VercelRequest,res:VercelResponse){
 res.setHeader('Cache-Control','no-store, max-age=0');
 if(!['GET','POST'].includes(req.method||''))return res.status(405).json({error:'Méthode non autorisée.'});
 const user=await requireSession(req,res);if(!user)return;
 if(!process.env.DATABASE_URL)return res.status(503).json({error:'DATABASE_URL manquant.'});
 const sql=neon(process.env.DATABASE_URL);
 try{
  const p=await sql`SELECT role,is_active FROM public.tm_profiles WHERE user_id=${user.id} LIMIT 1`;
  if(!p[0]?.is_active)return res.status(403).json({error:'Profil absent ou désactivé.'});
  if(req.method==='GET'){
   const [remittances,commissions,receiverPayments,sellers,receivers,suppliers]=await Promise.all([
    sql`SELECT r.id,r.reference,r.amount,r.payment_method,r.transaction_reference,r.paid_at,r.notes,s.full_name AS seller_name FROM public.remittances r JOIN public.sellers s ON s.id=r.seller_id ORDER BY r.paid_at DESC LIMIT 150`,
    sql`SELECT * FROM public.seller_financial_summary ORDER BY seller_code`,
    sql`SELECT p.receiver_id,r.full_name AS receiver_name,p.period_start,p.period_end,p.amount_paid FROM public.receiver_commission_payment_summary p JOIN public.receivers r ON r.id=p.receiver_id ORDER BY p.period_start DESC LIMIT 150`,
    sql`SELECT id,full_name FROM public.sellers WHERE is_active=true ORDER BY full_name`,
    sql`SELECT id,full_name FROM public.receivers WHERE is_active=true ORDER BY full_name`,
    sql`SELECT id,name FROM public.suppliers WHERE is_active=true ORDER BY name`
   ]);
   return res.status(200).json({remittances,commissions,receiverPayments,sellers,receivers,suppliers});
  }
  if(!financeRoles.has(p[0].role))return res.status(403).json({error:'Droits insuffisants pour enregistrer un paiement.'});
  const body=typeof req.body==='string'?JSON.parse(req.body):req.body;
  const amount=Number(body?.amount),method=clean(body?.payment_method,40);
  if(!Number.isSafeInteger(amount)||amount<=0)return res.status(400).json({error:'Le montant doit être un entier GNF positif.'});
  if(!['cash','mobile_money','bank_transfer','other'].includes(method))return res.status(400).json({error:'Mode de paiement invalide.'});
  const reference=clean(body?.reference,60)||`PAY-${new Date().toISOString().slice(0,10).replaceAll('-','')}-${crypto.randomUUID().slice(0,6).toUpperCase()}`;
  if(body?.kind==='seller_remittance'){
   if(!uuid(body?.seller_id))return res.status(400).json({error:'Vendeur invalide.'});
   const rows=await sql`INSERT INTO public.remittances(reference,seller_id,amount,payment_method,transaction_reference,paid_at,received_by,notes)
    VALUES(${reference},${body.seller_id},${amount},${method},${clean(body?.transaction_reference,120)||null},now(),${user.id},${clean(body?.notes,1000)||null})
    RETURNING id,reference,amount,payment_method,paid_at`;
   return res.status(201).json({item:rows[0]});
  }
  if(body?.kind==='receiver_commission'){
   if(!uuid(body?.receiver_id)||!/^\d{4}-\d{2}-\d{2}$/.test(clean(body?.period_start,10))||!/^\d{4}-\d{2}-\d{2}$/.test(clean(body?.period_end,10)))return res.status(400).json({error:'Réceptionnaire ou période invalide.'});
   const rows=await sql`INSERT INTO public.receiver_commission_payments(reference,receiver_id,period_start,period_end,amount,payment_method,transaction_reference,paid_at,received_by,notes,supplier_id)
    VALUES(${reference},${body.receiver_id},${body.period_start},${body.period_end},${amount},${method},${clean(body?.transaction_reference,120)||null},now(),${user.id},${clean(body?.notes,1000)||null},${uuid(body?.supplier_id)?body.supplier_id:null})
    RETURNING id,reference,amount,payment_method,paid_at`;
   return res.status(201).json({item:rows[0]});
  }
  return res.status(400).json({error:'Type de paiement invalide.'});
 }catch(error){console.error('GEST-TICKET finance API failed',error);return res.status(500).json({error:'Impossible de traiter le paiement.'});}
}
