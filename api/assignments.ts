import type {VercelRequest,VercelResponse} from '@vercel/node';
import {neon} from '@neondatabase/serverless';
import {requireSession} from './_lib/auth.js';
const managers=new Set(['super_admin','admin','sales_manager']);
const clean=(v:unknown,max=500)=>typeof v==='string'?v.trim().slice(0,max):'';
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
   const [assignments,sellers,receivers]=await Promise.all([
    sql`SELECT a.id,a.seller_id,s.full_name AS seller_name,a.receiver_id,r.full_name AS receiver_name,a.valid_from,a.valid_to,a.notes FROM public.seller_receiver_assignments a JOIN public.sellers s ON s.id=a.seller_id JOIN public.receivers r ON r.id=a.receiver_id ORDER BY a.valid_from DESC LIMIT 300`,
    sql`SELECT id,full_name FROM public.sellers WHERE is_active=true ORDER BY full_name`,
    sql`SELECT id,full_name FROM public.receivers WHERE is_active=true ORDER BY full_name`
   ]);
   return res.status(200).json({assignments,sellers,receivers});
  }
  if(!managers.has(p[0].role))return res.status(403).json({error:'Droits insuffisants pour affecter un vendeur.'});
  const b=typeof req.body==='string'?JSON.parse(req.body):req.body;
  const sellerId=clean(b?.seller_id,50),receiverId=clean(b?.receiver_id,50),validFrom=clean(b?.valid_from,10);
  if(!uuid(sellerId)||!uuid(receiverId)||!/^\d{4}-\d{2}-\d{2}$/.test(validFrom))return res.status(400).json({error:'Vendeur, réceptionnaire et date de début obligatoires.'});
  const rows=await sql`WITH close_previous AS (
    UPDATE public.seller_receiver_assignments SET valid_to=(${validFrom}::date-1)
    WHERE seller_id=${sellerId} AND valid_to IS NULL AND valid_from<${validFrom}::date
    RETURNING id
  ), new_assignment AS (
    INSERT INTO public.seller_receiver_assignments(seller_id,receiver_id,valid_from,valid_to,assigned_by,notes)
    SELECT ${sellerId},${receiverId},${validFrom}::date,NULL,${user.id},${clean(b?.notes,1000)||null}
    WHERE EXISTS(SELECT 1 FROM public.sellers WHERE id=${sellerId} AND is_active=true)
      AND EXISTS(SELECT 1 FROM public.receivers WHERE id=${receiverId} AND is_active=true)
      AND NOT EXISTS(SELECT 1 FROM public.seller_receiver_assignments WHERE seller_id=${sellerId} AND valid_to IS NULL AND valid_from>=${validFrom}::date)
    RETURNING id,seller_id,receiver_id,valid_from,valid_to
  ) SELECT * FROM new_assignment`;
  if(!rows[0])return res.status(409).json({error:'Affectation impossible : vérifiez les partenaires et la chronologie.'});
  return res.status(201).json({item:rows[0]});
 }catch(error){console.error('GEST-TICKET assignments API failed',error);return res.status(500).json({error:'Impossible de modifier l’affectation.'});}
}
