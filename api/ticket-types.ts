import type {VercelRequest,VercelResponse} from '@vercel/node';
import {neon} from '@neondatabase/serverless';
import {requireSession} from './_lib/auth.js';
const managers=new Set(['super_admin','admin','stock_manager']);
const clean=(v:unknown,max=160)=>typeof v==='string'?v.trim().slice(0,max):'';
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
   const types=await sql`SELECT t.id,t.name,t.description,t.is_active,p.unit_price,p.valid_from FROM public.ticket_types t LEFT JOIN LATERAL (SELECT unit_price,valid_from FROM public.ticket_prices WHERE ticket_type_id=t.id AND (valid_to IS NULL OR valid_to>now()) ORDER BY valid_from DESC LIMIT 1) p ON true ORDER BY t.name`;
   return res.status(200).json({ticketTypes:types});
  }
  if(!managers.has(p[0].role))return res.status(403).json({error:'Droits insuffisants pour gérer les types de tickets.'});
  const b=typeof req.body==='string'?JSON.parse(req.body):req.body;
  const price=Number(b?.unit_price);
  if(!Number.isSafeInteger(price)||price<0)return res.status(400).json({error:'Le prix doit être un montant GNF positif ou nul.'});
  if(b?.kind==='create'){
   const name=clean(b?.name);
   if(!name)return res.status(400).json({error:'Le nom du type de ticket est obligatoire.'});
   const rows=await sql`WITH new_type AS (
     INSERT INTO public.ticket_types(name,description,is_active) VALUES(${name},${clean(b?.description,500)||null},true) RETURNING id,name
    ), new_price AS (
     INSERT INTO public.ticket_prices(ticket_type_id,unit_price,valid_from) SELECT id,${price},now() FROM new_type RETURNING ticket_type_id,unit_price
    ) SELECT nt.id,nt.name,np.unit_price FROM new_type nt JOIN new_price np ON np.ticket_type_id=nt.id`;
   return res.status(201).json({item:rows[0]});
  }
  if(b?.kind==='price'){
   if(!uuid(b?.ticket_type_id))return res.status(400).json({error:'Type de ticket invalide.'});
   const rows=await sql`WITH close_price AS (
     UPDATE public.ticket_prices SET valid_to=now() WHERE ticket_type_id=${b.ticket_type_id} AND valid_to IS NULL RETURNING id
    ), new_price AS (
     INSERT INTO public.ticket_prices(ticket_type_id,unit_price,valid_from)
     SELECT ${b.ticket_type_id},${price},now() WHERE EXISTS(SELECT 1 FROM public.ticket_types WHERE id=${b.ticket_type_id})
     RETURNING ticket_type_id,unit_price,valid_from
    ) SELECT * FROM new_price`;
   if(!rows[0])return res.status(404).json({error:'Type de ticket introuvable.'});
   return res.status(200).json({item:rows[0]});
  }
  return res.status(400).json({error:'Action de gestion invalide.'});
 }catch(error){console.error('GEST-TICKET ticket types API failed',error);return res.status(500).json({error:'Impossible de gérer les types de tickets.'});}
}
