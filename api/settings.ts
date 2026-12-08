import type { VercelRequest,VercelResponse } from '@vercel/node';
import { neon } from '@neondatabase/serverless';
import { requireSession } from './_lib/auth.js';
const admins=new Set(['super_admin','admin']);
const clean=(v:unknown,max=240)=>typeof v==='string'?v.trim().slice(0,max):'';
export default async function handler(req:VercelRequest,res:VercelResponse){
 res.setHeader('Cache-Control','no-store, max-age=0');
 if(!['GET','PUT'].includes(req.method||''))return res.status(405).json({error:'Méthode non autorisée.'});
 const user=await requireSession(req,res);if(!user)return;
 if(!process.env.DATABASE_URL)return res.status(503).json({error:'DATABASE_URL manquant.'});
 const sql=neon(process.env.DATABASE_URL);
 try{
  const p=await sql`SELECT role,is_active FROM public.tm_profiles WHERE user_id=${user.id} LIMIT 1`;
  if(!p[0]?.is_active)return res.status(403).json({error:'Profil absent ou désactivé.'});
  if(req.method==='GET'){
   const rows=await sql`SELECT id,company_name,company_address,company_phone,company_email,currency,organization_name,support_email,support_phone,timezone,ticket_name,ticket_price,default_commission_rate,settings,updated_at FROM public.tm_app_settings ORDER BY id LIMIT 1`;
   return res.status(200).json({settings:rows[0]||null});
  }
  if(!admins.has(p[0].role))return res.status(403).json({error:'Seuls les administrateurs peuvent modifier les paramètres.'});
  const b=typeof req.body==='string'?JSON.parse(req.body):req.body;
  const price=Number(b?.ticket_price),rate=Number(b?.default_commission_rate);
  if(!Number.isSafeInteger(price)||price<0||!Number.isFinite(rate)||rate<0||rate>100)return res.status(400).json({error:'Prix ou taux de commission invalide.'});
  const rows=await sql`INSERT INTO public.tm_app_settings(id,company_name,company_address,company_phone,company_email,currency,organization_name,support_email,support_phone,timezone,ticket_name,ticket_price,default_commission_rate,updated_by)
   VALUES(1,${clean(b.company_name)},${clean(b.company_address)},${clean(b.company_phone)},${clean(b.company_email)},'GNF',${clean(b.organization_name)},${clean(b.support_email)},${clean(b.support_phone)},'Africa/Conakry',${clean(b.ticket_name)||'Ticket standard'},${price},${rate},${user.id})
   ON CONFLICT (id) DO UPDATE SET company_name=EXCLUDED.company_name,company_address=EXCLUDED.company_address,company_phone=EXCLUDED.company_phone,company_email=EXCLUDED.company_email,organization_name=EXCLUDED.organization_name,support_email=EXCLUDED.support_email,support_phone=EXCLUDED.support_phone,ticket_name=EXCLUDED.ticket_name,ticket_price=EXCLUDED.ticket_price,default_commission_rate=EXCLUDED.default_commission_rate,updated_by=EXCLUDED.updated_by,updated_at=now()
   RETURNING id,company_name,company_address,company_phone,company_email,currency,organization_name,support_email,support_phone,timezone,ticket_name,ticket_price,default_commission_rate,updated_at`;
  return res.status(200).json({settings:rows[0]});
 }catch(error){console.error('GEST-TICKET settings API failed',error);return res.status(500).json({error:'Impossible de traiter les paramètres.'});}
}
