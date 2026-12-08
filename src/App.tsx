import { useEffect, useState, type FormEvent } from 'react';
import {
  Activity, ArrowDownToLine, ArrowLeftRight, BarChart3, Boxes, BriefcaseBusiness,
  ChevronDown, CircleDollarSign, ClipboardList, CreditCard, LayoutDashboard,
  Menu, Package, Settings, ShieldCheck, Store, Truck, Users, Wifi, X,
} from 'lucide-react';

type Partner = { id: string; code: string; name?: string; full_name?: string; phone?: string; commission_rate?: number; is_active: boolean };
type PartnersData = { suppliers: Partner[]; receivers: Partner[]; sellers: Partner[] };
type DashboardData = { user: { id: string; name: string; role: string }; metrics: { received: number; distributed: number; sold: number; available: number; sales_amount: number; remitted: number; seller_commissions: number }; activity: { reference: string; occurred_at: string; status: string; operation: string }[]; stockFlow: { actor: string; quantity: number }[]; trend: { month: string; tickets_sold: number; revenue: number }[]; stockByType: { ticket_type: string; received: number; distributed: number; sold: number; available: number }[] };

const formatGNF = (value: number) => new Intl.NumberFormat('fr-FR').format(Number(value || 0)) + ' GNF';

type ModuleKey = 'dashboard' | 'stock' | 'transfers' | 'sales' | 'payments' | 'commissions' | 'partners' | 'reports' | 'settings';

const navigation: { key: ModuleKey; label: string; icon: typeof LayoutDashboard; group: string }[] = [
  { key: 'dashboard', label: 'Vue d’ensemble', icon: LayoutDashboard, group: 'PILOTAGE' },
  { key: 'stock', label: 'Stocks & lots', icon: Boxes, group: 'EXPLOITATION' },
  { key: 'transfers', label: 'Distributions', icon: ArrowLeftRight, group: 'EXPLOITATION' },
  { key: 'sales', label: 'Ventes', icon: Store, group: 'EXPLOITATION' },
  { key: 'payments', label: 'Reversements', icon: CreditCard, group: 'FINANCES' },
  { key: 'commissions', label: 'Commissions', icon: CircleDollarSign, group: 'FINANCES' },
  { key: 'partners', label: 'Partenaires & vendeurs', icon: Users, group: 'ADMINISTRATION' },
  { key: 'reports', label: 'Rapports', icon: BarChart3, group: 'ADMINISTRATION' },
  { key: 'settings', label: 'Paramètres', icon: Settings, group: 'ADMINISTRATION' },
];

const metrics = [
  { label: 'Tickets réceptionnés', value: '—', note: 'Total validé', icon: Package, tone: 'blue' },
  { label: 'Tickets distribués', value: '—', note: 'Total validé', icon: ArrowDownToLine, tone: 'orange' },
  { label: 'Tickets vendus', value: '—', note: 'Total validé', icon: Wifi, tone: 'green' },
  { label: 'Stock disponible', value: '—', note: 'Estimation cumulée', icon: Boxes, tone: 'violet' },
  { label: 'Montant des ventes', value: '— GNF', note: 'Mois en cours', icon: CircleDollarSign, tone: 'blue' },
  { label: 'Reversements reçus', value: '— GNF', note: 'Mois en cours', icon: CreditCard, tone: 'green' },
  { label: 'Commissions à régler', value: '— GNF', note: 'Commissions vendeurs', icon: BriefcaseBusiness, tone: 'orange' },
  { label: 'Écarts à régulariser', value: '— GNF', note: 'À contrôler', icon: ShieldCheck, tone: 'red' },
];

function App() {
  const [active, setActive] = useState<ModuleKey>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [authEmail,setAuthEmail]=useState(''); const [authPassword,setAuthPassword]=useState(''); const [authError,setAuthError]=useState(''); const [authBusy,setAuthBusy]=useState(false); const [authenticated,setAuthenticated]=useState(false);
  const [loadError, setLoadError] = useState('');
  const [partners, setPartners] = useState<PartnersData>({ suppliers: [], receivers: [], sellers: [] });
  const [partnerLoading, setPartnerLoading] = useState(false);
  const [partnerError, setPartnerError] = useState('');
  const [partnerKind, setPartnerKind] = useState<'supplier' | 'receiver' | 'seller'>('supplier');
  const [partnerName, setPartnerName] = useState('');
  const [partnerPhone, setPartnerPhone] = useState('');
  const [partnerRate, setPartnerRate] = useState('0');
  const [partnerSaving, setPartnerSaving] = useState(false);
  const [assignmentData,setAssignmentData]=useState<any>({assignments:[],sellers:[],receivers:[]}); const [assignmentForm,setAssignmentForm]=useState<any>({seller_id:'',receiver_id:'',valid_from:new Date().toISOString().slice(0,10),notes:''}); const [assignmentError,setAssignmentError]=useState(''); const [assignmentSaving,setAssignmentSaving]=useState(false);
  const [stock, setStock] = useState<{ receipts: { id: string; reference: string; received_at: string; quantity: number; unit_cost: number; status: string; supplier_name: string; ticket_type_name: string | null }[]; suppliers: { id: string; name: string }[]; ticketTypes: { id: string; name: string }[] }>({ receipts: [], suppliers: [], ticketTypes: [] });
  const [stockError, setStockError] = useState('');
  const [ticketTypeData,setTicketTypeData]=useState<any[]>([]); const [ticketTypeForm,setTicketTypeForm]=useState<any>({name:'',description:'',unit_price:'5000'}); const [ticketTypeError,setTicketTypeError]=useState(''); const [ticketTypeSaving,setTicketTypeSaving]=useState(false);
  const [stockSaving, setStockSaving] = useState(false);
  const [stockSupplier, setStockSupplier] = useState('');
  const [stockType, setStockType] = useState('');
  const [stockQuantity, setStockQuantity] = useState('1');
  const [stockCost, setStockCost] = useState('0');
  const [stockNotes, setStockNotes] = useState('');
  const [distributionData,setDistributionData]=useState<any>({distributions:[],suppliers:[],receivers:[],sellers:[],ticketTypes:[]});
  const [distributionForm,setDistributionForm]=useState({supplier_id:'',receiver_id:'',seller_id:'',ticket_type_id:'',quantity:'1',reference_unit_price:'0',notes:''});
  const [distributionError,setDistributionError]=useState(''); const [distributionSaving,setDistributionSaving]=useState(false);
  const [salesData,setSalesData]=useState<any>({sales:[],sellers:[],ticketTypes:[],availableItems:[]});
  const [saleForm,setSaleForm]=useState({seller_id:'',ticket_type_id:'',source_distribution_item_id:'',quantity:'1',unit_price:'0',notes:''});
  const [salesError,setSalesError]=useState(''); const [salesSaving,setSalesSaving]=useState(false);
  const [financeData,setFinanceData]=useState<any>({remittances:[],commissions:[],receiverPayments:[]});
  const [financeError,setFinanceError]=useState('');
  const [paymentForm,setPaymentForm]=useState<any>({kind:'seller_remittance',seller_id:'',receiver_id:'',supplier_id:'',amount:'0',payment_method:'cash',period_start:new Date(new Date().getFullYear(),new Date().getMonth(),1).toISOString().slice(0,10),period_end:new Date(new Date().getFullYear(),new Date().getMonth()+1,0).toISOString().slice(0,10),transaction_reference:'',notes:''}); const [paymentSaving,setPaymentSaving]=useState(false);
  const [settings,setSettings]=useState<any>({company_name:'Soritech Innov Business',company_address:'',company_phone:'',company_email:'',ticket_name:'Ticket standard',ticket_price:5000,default_commission_rate:10}); const [settingsError,setSettingsError]=useState(''); const [settingsSaving,setSettingsSaving]=useState(false);
  const [reports,setReports]=useState<any>({sales:[],stock:[],receivers:[],sellers:[],supplierStock:[]}); const [reportsError,setReportsError]=useState('');




  useEffect(() => {
    let activeRequest = true;
    fetch('/api/dashboard', { credentials: 'include', cache: 'no-store' })
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || 'Erreur de chargement');
        return payload as DashboardData;
      })
      .then((payload) => { if (activeRequest) { setDashboard(payload); setAuthenticated(true); } })
      .catch((error: unknown) => { if (activeRequest) setLoadError(error instanceof Error ? error.message : 'Erreur de connexion'); })
      .finally(() => { if (activeRequest) setLoading(false); });
    return () => { activeRequest = false; };
  }, []);

  useEffect(() => {
    if (active !== 'partners') return;
    setPartnerLoading(true); setPartnerError('');
    fetch('/api/partners', { credentials: 'include', cache: 'no-store' })
      .then(async (response) => { const data = await response.json(); if (!response.ok) throw new Error(data.error || 'Chargement impossible'); return data as PartnersData; })
      .then(setPartners).catch((error: unknown) => setPartnerError(error instanceof Error ? error.message : 'Erreur de connexion'))
      .finally(() => setPartnerLoading(false));
  }, [active]);

  useEffect(()=>{if(active!=='partners')return;fetch('/api/assignments',{credentials:'include',cache:'no-store'}).then(async r=>{const d=await r.json();if(!r.ok)throw new Error(d.error||'Chargement impossible');return d;}).then(d=>{setAssignmentData(d);setAssignmentForm((v:any)=>({...v,seller_id:v.seller_id||d.sellers[0]?.id||'',receiver_id:v.receiver_id||d.receivers[0]?.id||''}));}).catch(e=>setAssignmentError(e instanceof Error?e.message:'Erreur de chargement'));},[active]);
  async function createAssignment(e:FormEvent<HTMLFormElement>){e.preventDefault();setAssignmentSaving(true);setAssignmentError('');try{const r=await fetch('/api/assignments',{method:'POST',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify(assignmentForm)});const d=await r.json();if(!r.ok)throw new Error(d.error||'Affectation impossible');const refreshed=await fetch('/api/assignments',{credentials:'include',cache:'no-store'});if(refreshed.ok)setAssignmentData(await refreshed.json());}catch(e){setAssignmentError(e instanceof Error?e.message:'Erreur d’affectation');}finally{setAssignmentSaving(false);}}

  async function createPartner(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setPartnerSaving(true); setPartnerError('');
    try {
      const response = await fetch('/api/partners', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: partnerKind, name: partnerName, phone: partnerPhone, commission_rate: Number(partnerRate) }) });
      const payload = await response.json(); if (!response.ok) throw new Error(payload.error || 'Création impossible');
      setPartnerName(''); setPartnerPhone(''); setPartnerRate('0');
      const refreshed = await fetch('/api/partners', { credentials: 'include', cache: 'no-store' });
      if (refreshed.ok) setPartners(await refreshed.json() as PartnersData);
    } catch (error) { setPartnerError(error instanceof Error ? error.message : 'Erreur de création'); }
    finally { setPartnerSaving(false); }
  }


  useEffect(() => {
    if (active !== 'stock') return;
    setStockError('');
    fetch('/api/stock', { credentials: 'include', cache: 'no-store' })
      .then(async (response) => { const data = await response.json(); if (!response.ok) throw new Error(data.error || 'Chargement impossible'); return data; })
      .then((data) => { setStock(data); if (!stockSupplier && data.suppliers[0]) setStockSupplier(data.suppliers[0].id); if (!stockType && data.ticketTypes[0]) setStockType(data.ticketTypes[0].id); })
      .catch((error: unknown) => setStockError(error instanceof Error ? error.message : 'Erreur de connexion'));
  }, [active]);

  useEffect(()=>{if(active!=='stock')return;fetch('/api/ticket-types',{credentials:'include',cache:'no-store'}).then(async r=>{const d=await r.json();if(!r.ok)throw new Error(d.error||'Chargement impossible');return d;}).then(d=>setTicketTypeData(d.ticketTypes||[])).catch(e=>setTicketTypeError(e instanceof Error?e.message:'Erreur de chargement'));},[active]);
  async function createTicketType(){setTicketTypeSaving(true);setTicketTypeError('');try{const r=await fetch('/api/ticket-types',{method:'POST',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify({kind:'create',...ticketTypeForm,unit_price:Number(ticketTypeForm.unit_price)})});const d=await r.json();if(!r.ok)throw new Error(d.error||'Création impossible');setTicketTypeForm({name:'',description:'',unit_price:'5000'});const refreshed=await fetch('/api/ticket-types',{credentials:'include',cache:'no-store'});if(refreshed.ok){const data=await refreshed.json();setTicketTypeData(data.ticketTypes||[]);}const stockRefresh=await fetch('/api/stock',{credentials:'include',cache:'no-store'});if(stockRefresh.ok)setStock(await stockRefresh.json());}catch(e){setTicketTypeError(e instanceof Error?e.message:'Erreur de création');}finally{setTicketTypeSaving(false);}}
  async function createReceipt(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setStockSaving(true); setStockError('');
    try {
      const response = await fetch('/api/stock', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ supplier_id: stockSupplier, ticket_type_id: stockType, quantity: Number(stockQuantity), unit_cost: Number(stockCost), notes: stockNotes }) });
      const payload = await response.json(); if (!response.ok) throw new Error(payload.error || 'Réception impossible');
      setStockQuantity('1'); setStockCost('0'); setStockNotes('');
      const refreshed = await fetch('/api/stock', { credentials: 'include', cache: 'no-store' });
      if (refreshed.ok) setStock(await refreshed.json());
    } catch (error) { setStockError(error instanceof Error ? error.message : 'Erreur de réception'); }
    finally { setStockSaving(false); }
  }


  useEffect(()=>{if(active!=='transfers')return;setDistributionError('');fetch('/api/distributions',{credentials:'include',cache:'no-store'}).then(async r=>{const d=await r.json();if(!r.ok)throw new Error(d.error||'Chargement impossible');return d;}).then(d=>{setDistributionData(d);setDistributionForm(v=>({...v,supplier_id:v.supplier_id||d.suppliers[0]?.id||'',receiver_id:v.receiver_id||d.receivers[0]?.id||'',ticket_type_id:v.ticket_type_id||d.ticketTypes[0]?.id||''}));}).catch(e=>setDistributionError(e instanceof Error?e.message:'Erreur de chargement'));},[active]);
  async function createDistribution(e:FormEvent<HTMLFormElement>){e.preventDefault();setDistributionSaving(true);setDistributionError('');try{const r=await fetch('/api/distributions',{method:'POST',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify({supplier_id:distributionForm.supplier_id,receiver_id:distributionForm.receiver_id||null,seller_id:distributionForm.seller_id||null,notes:distributionForm.notes,items:[{ticket_type_id:distributionForm.ticket_type_id,quantity:Number(distributionForm.quantity),reference_unit_price:Number(distributionForm.reference_unit_price)}]})});const d=await r.json();if(!r.ok)throw new Error(d.error||'Distribution impossible');setDistributionForm(v=>({...v,quantity:'1',notes:''}));const refreshed=await fetch('/api/distributions',{credentials:'include',cache:'no-store'});if(refreshed.ok)setDistributionData(await refreshed.json());}catch(e){setDistributionError(e instanceof Error?e.message:'Erreur de distribution');}finally{setDistributionSaving(false);}}
  useEffect(()=>{if(active!=='sales')return;setSalesError('');fetch('/api/sales',{credentials:'include',cache:'no-store'}).then(async r=>{const d=await r.json();if(!r.ok)throw new Error(d.error||'Chargement impossible');return d;}).then(d=>setSalesData(d)).catch(e=>setSalesError(e instanceof Error?e.message:'Erreur de chargement'));},[active]);
  async function createSale(e:FormEvent<HTMLFormElement>){e.preventDefault();setSalesSaving(true);setSalesError('');try{const r=await fetch('/api/sales',{method:'POST',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify({seller_id:saleForm.seller_id,ticket_type_id:saleForm.ticket_type_id,notes:saleForm.notes,items:[{ticket_type_id:saleForm.ticket_type_id,source_distribution_item_id:saleForm.source_distribution_item_id,quantity:Number(saleForm.quantity),unit_price:Number(saleForm.unit_price)}]})});const d=await r.json();if(!r.ok)throw new Error(d.error||'Vente impossible');setSaleForm(v=>({...v,quantity:'1',notes:''}));const refreshed=await fetch('/api/sales',{credentials:'include',cache:'no-store'});if(refreshed.ok)setSalesData(await refreshed.json());}catch(e){setSalesError(e instanceof Error?e.message:'Erreur de vente');}finally{setSalesSaving(false);}}
  useEffect(()=>{if(active!=='payments'&&active!=='commissions')return;setFinanceError('');fetch('/api/finance',{credentials:'include',cache:'no-store'}).then(async r=>{const d=await r.json();if(!r.ok)throw new Error(d.error||'Chargement impossible');return d;}).then(setFinanceData).catch(e=>setFinanceError(e instanceof Error?e.message:'Erreur de chargement'));},[active]);

  async function signIn(event:FormEvent<HTMLFormElement>){
    event.preventDefault();setAuthBusy(true);setAuthError('');
    try{
      const authUrl=import.meta.env.VITE_NEON_AUTH_BASE_URL;
      if(!authUrl)throw new Error('URL Neon Auth non configurée.');
      const response=await fetch(`${authUrl.replace(/\/$/,'')}/sign-in/email`,{method:'POST',credentials:'include',headers:{'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify({email:authEmail,password:authPassword})});
      const rawResponse = await response.text();
      let payload: any = {};
      try { payload = rawResponse ? JSON.parse(rawResponse) : {}; } catch { payload = { message: rawResponse }; }
      const readableError = (value: unknown): string => {
        if (typeof value === 'string' && value.trim()) return value;
        if (value && typeof value === 'object') {
          const item = value as Record<string, unknown>;
          for (const key of ['message', 'error_description', 'detail', 'error']) {
            const nested = readableError(item[key]);
            if (nested) return nested;
          }
          if (Array.isArray(value)) return value.map(readableError).filter(Boolean).join(' · ');
        }
        return '';
      };
      if(!response.ok)throw new Error(readableError(payload.message) || readableError(payload.error) || readableError(payload) || 'Identifiants invalides ou connexion refusée.');
      const check=await fetch('/api/dashboard',{credentials:'include',cache:'no-store'});
      const data=await check.json();if(!check.ok)throw new Error(data.error||'Profil GEST-TICKET absent ou désactivé.');
      setDashboard(data);setAuthenticated(true);setLoadError('');setAuthPassword('');
    }catch(error){setAuthError(error instanceof Error?error.message:'Échec de connexion.');}
    finally{setAuthBusy(false);}
  }
  async function signOut(){
    try{const authUrl=import.meta.env.VITE_NEON_AUTH_BASE_URL;if(authUrl)await fetch(`${authUrl.replace(/\/$/,'')}/sign-out`,{method:'POST',credentials:'include'});}finally{setAuthenticated(false);setDashboard(null);setAuthEmail('');setAuthPassword('');}
  }

  useEffect(()=>{if(active!=='settings')return;fetch('/api/settings',{credentials:'include',cache:'no-store'}).then(async r=>{const d=await r.json();if(!r.ok)throw new Error(d.error||'Chargement impossible');return d;}).then(d=>{if(d.settings)setSettings(d.settings);}).catch(e=>setSettingsError(e instanceof Error?e.message:'Erreur de chargement'));},[active]);
  async function saveSettings(e:FormEvent<HTMLFormElement>){e.preventDefault();setSettingsSaving(true);setSettingsError('');try{const r=await fetch('/api/settings',{method:'PUT',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify(settings)});const d=await r.json();if(!r.ok)throw new Error(d.error||'Enregistrement impossible');setSettings(d.settings);}catch(e){setSettingsError(e instanceof Error?e.message:'Erreur de sauvegarde');}finally{setSettingsSaving(false);}}
  useEffect(()=>{if(active!=='reports')return;fetch('/api/reports',{credentials:'include',cache:'no-store'}).then(async r=>{const d=await r.json();if(!r.ok)throw new Error(d.error||'Chargement impossible');return d;}).then(setReports).catch(e=>setReportsError(e instanceof Error?e.message:'Erreur de chargement'));},[active]);


  async function createPayment(e:FormEvent<HTMLFormElement>){e.preventDefault();setPaymentSaving(true);setFinanceError('');try{const r=await fetch('/api/finance',{method:'POST',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify(paymentForm)});const d=await r.json();if(!r.ok)throw new Error(d.error||'Paiement impossible');const refreshed=await fetch('/api/finance',{credentials:'include',cache:'no-store'});if(refreshed.ok)setFinanceData(await refreshed.json());setPaymentForm((v:any)=>({...v,amount:'0',transaction_reference:'',notes:''}));}catch(e){setFinanceError(e instanceof Error?e.message:'Erreur de paiement');}finally{setPaymentSaving(false);}}

  const current = navigation.find((item) => item.key === active);

  if(!authenticated && !loading && (loadError.toLowerCase().includes('session') || loadError.toLowerCase().includes('connectez') || loadError.toLowerCase().includes('invalide') || loadError.toLowerCase().includes('absente'))) return (
    <main className="auth-shell"><form className="auth-card" onSubmit={signIn}>
      <div className="brand-mark auth-mark"><span>S</span><i>I</i><span>B</span></div>
      <div className="eyebrow">SORITECH INNOV BUSINESS</div><h1>GEST-TICKET</h1><p>Connectez-vous à votre espace de gestion des tickets Wi-Fi.</p>
      <label>Adresse e-mail<input type="email" autoComplete="username" required value={authEmail} onChange={e=>setAuthEmail(e.target.value)} placeholder="nom@entreprise.com"/></label>
      <label>Mot de passe<input type="password" autoComplete="current-password" required value={authPassword} onChange={e=>setAuthPassword(e.target.value)} placeholder="Votre mot de passe"/></label>
      {authError&&<p className="form-error">{authError}</p>}<button className="primary-button" disabled={authBusy}>{authBusy?'Connexion…':'Se connecter'}</button>
      <small>Authentification sécurisée par Neon Auth</small>
    </form></main>
  );

  return (
    <div className="app-shell">
      {sidebarOpen && <button className="mobile-scrim" aria-label="Fermer le menu" onClick={() => setSidebarOpen(false)} />}
      <aside className={`sidebar ${sidebarOpen ? 'sidebar-open' : ''}`}>
        <div className="brand">
          <div className="brand-mark"><span>S</span><i>I</i><span>B</span></div>
          <div><strong>GEST-TICKET</strong><small>SORITECH INNOV BUSINESS</small></div>
          <button className="icon-button sidebar-close" onClick={() => setSidebarOpen(false)} aria-label="Fermer"><X size={18}/></button>
        </div>
        <div className="workspace"><div className="workspace-icon"><Wifi size={17}/></div><div><b>Réseau Wi-Fi</b><small>Gestion opérationnelle</small></div><ChevronDown size={15}/></div>
        <nav className="navigation">
          {(['PILOTAGE', 'EXPLOITATION', 'FINANCES', 'ADMINISTRATION']).map((group) => (
            <div className="nav-group" key={group}>
              <p>{group}</p>
              {navigation.filter((item) => item.group === group).map((item) => {
                const Icon = item.icon;
                return <button key={item.key} className={`nav-link ${active === item.key ? 'active' : ''}`} onClick={() => { setActive(item.key); setSidebarOpen(false); }}><Icon size={18}/><span>{item.label}</span></button>;
              })}
            </div>
          ))}
        </nav>
        <div className="sidebar-footer"><div className="status-dot"/><span>{dashboard ? 'Neon : connecté' : loading ? 'Neon : connexion…' : 'Neon : non connecté'}</span></div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left"><button className="icon-button menu-toggle" onClick={() => setSidebarOpen(true)} aria-label="Ouvrir le menu"><Menu size={20}/></button><div className="breadcrumb">GEST-TICKET <span>/</span> {current?.label ?? 'Vue d’ensemble'}</div></div>
          <div className="topbar-right"><span className="environment"><i/> ENVIRONNEMENT INITIAL</span><button className="avatar logout-avatar" title="Se déconnecter" onClick={signOut}>{dashboard?.user.name?.charAt(0)?.toUpperCase() || 'S'}</button></div>
        </header>
        <section className="page-content">
          <div className="page-heading"><div><div className="eyebrow">SORITECH INNOV BUSINESS <span>•</span> GESTION DES TICKETS</div><h1>{current?.label ?? 'Vue d’ensemble'}</h1><p>Suivez les opérations, les stocks et les flux financiers depuis un espace centralisé.</p></div><div className="date-chip"><Activity size={15}/> Suivi opérationnel</div></div>
          {active === 'dashboard' ? <>
            <div className="dashboard-welcome">
              <div><span className="welcome-kicker">CENTRE DE PILOTAGE</span><h2>Bonjour{dashboard?.user.name ? ', '+dashboard.user.name.split(' ')[0] : ''} 👋</h2><p>Voici la synthèse de vos opérations et de votre activité ce mois-ci.</p></div>
              <div className="welcome-date"><Activity size={16}/><span>{new Date().toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</span></div>
            </div>
            <div className="section-title"><div><h2>Indicateurs clés</h2><p>{loading ? 'Chargement des données Neon…' : loadError || 'Volumes cumulés et performances financières du mois en cours.'}</p></div><span className="subtle-tag">DONNÉES EN TEMPS RÉEL</span></div>
            <div className="metrics-grid">{metrics.map((metric) => { const Icon = metric.icon; const values: Record<string, string> = { 'Tickets réceptionnés': dashboard ? String(dashboard.metrics.received) : '—', 'Tickets distribués': dashboard ? String(dashboard.metrics.distributed) : '—', 'Tickets vendus': dashboard ? String(dashboard.metrics.sold) : '—', 'Stock disponible': dashboard ? String(dashboard.metrics.available) : '—', 'Montant des ventes': dashboard ? formatGNF(dashboard.metrics.sales_amount) : '— GNF', 'Reversements reçus': dashboard ? formatGNF(dashboard.metrics.remitted) : '— GNF', 'Commissions à régler': dashboard ? formatGNF(dashboard.metrics.seller_commissions) : '— GNF', 'Écarts à régulariser': 'À calculer' }; return <article className="metric-card" key={metric.label}><div className={`metric-icon ${metric.tone}`}><Icon size={19}/></div><span className="metric-label">{metric.label}</span><strong>{values[metric.label]}</strong><small>{metric.label.includes('Montant') || metric.label.includes('Reversements') || metric.label.includes('Commissions') ? 'Mois en cours' : metric.label === 'Stock disponible' ? 'Réceptionné − vendu' : 'Depuis le démarrage'}</small></article>; })}</div>
            <div className="dashboard-analytics">
              <article className="panel trend-panel"><div className="panel-heading"><div><h3>Évolution des ventes</h3><p>Chiffre d’affaires mensuel sur les 6 derniers mois</p></div><span className="trend-legend"><i/> CA (GNF)</span></div>
                {dashboard?.trend?.length ? <div className="trend-chart">{dashboard.trend.map((item)=><div className="trend-column" key={item.month}><div className="trend-bar-wrap"><div className="trend-bar" style={{height:`${Math.max(4,Math.round((Number(item.revenue)/Math.max(1,...dashboard.trend.map(x=>Number(x.revenue))))*100))}%`}} title={formatGNF(Number(item.revenue))}/></div><b>{new Intl.DateTimeFormat('fr-FR',{month:'short'}).format(new Date(item.month+'-01T12:00:00'))}</b><small>{Number(item.tickets_sold).toLocaleString('fr-FR')} tickets</small></div>)}</div> : <div className="empty-state compact-empty"><div className="empty-icon"><BarChart3 size={22}/></div><b>Aucune donnée de vente</b><span>Les tendances apparaîtront après les premières ventes validées.</span></div>}
              </article>
              <article className="panel stock-summary"><div className="panel-heading"><div><h3>État du stock</h3><p>Disponibilité par type de ticket</p></div><Boxes size={18} color="#1766c2"/></div>
                {dashboard?.stockByType?.length ? <div className="stock-type-list">{dashboard.stockByType.map((item)=><div className="stock-type-row" key={item.ticket_type}><div><b>{item.ticket_type}</b><small>{Number(item.received).toLocaleString('fr-FR')} reçus · {Number(item.sold).toLocaleString('fr-FR')} vendus</small></div><strong className={Number(item.available)<=10?'stock-low':''}>{Number(item.available).toLocaleString('fr-FR')} <small>disponibles</small></strong></div>)}</div> : <div className="empty-state compact-empty"><div className="empty-icon"><Package size={22}/></div><b>Aucun stock enregistré</b><span>Les niveaux de stock s’afficheront par type de ticket.</span></div>}
              </article>
            </div>
            <div className="lower-grid"><article className="panel"><div className="panel-heading"><div><h3>Activité récente</h3><p>Dernières réceptions, distributions, ventes et reversements</p></div><span className="subtle-tag">{dashboard?.activity.length ? 'JOURNAL' : 'AUCUNE ACTIVITÉ'}</span></div>{dashboard?.activity.length ? <div className="partner-rows">{dashboard.activity.map((item) => <div className="partner-row activity-row" key={item.reference}><span className={`activity-dot ${item.operation.toLowerCase()}`}/><div><b>{item.operation} · {item.reference}</b><small>{new Date(item.occurred_at).toLocaleString('fr-FR')} · {item.status}</small></div></div>)}</div> : <div className="empty-state"><div className="empty-icon"><ClipboardList size={23}/></div><b>Aucune opération à afficher</b><span>Les mouvements de stock, ventes et reversements apparaîtront ici.</span></div>}</article>
              <article className="panel"><div className="panel-heading"><div><h3>Flux opérationnel</h3><p>Volumes cumulés par étape</p></div></div><div className="stock-flow"><div><span className="flow-icon supplier"><Truck size={17}/></span><span><b>Réceptionnés</b><small>Entrées validées</small></span><strong>{dashboard?.stockFlow.find((x) => x.actor === 'Fournisseur')?.quantity ?? '—'}</strong></div><div><span className="flow-icon receiver"><Package size={17}/></span><span><b>Distribués</b><small>Sorties vers partenaires</small></span><strong>{dashboard?.stockFlow.find((x) => x.actor === 'Réceptionnaires')?.quantity ?? '—'}</strong></div><div><span className="flow-icon sellers"><Store size={17}/></span><span><b>Vendus</b><small>Ventes validées</small></span><strong>{dashboard?.stockFlow.find((x) => x.actor === 'Vendeurs')?.quantity ?? '—'}</strong></div></div></article></div>
          </> : active === 'stock' ? <>
            <div className="partners-layout">
              <form className="panel partner-form" onSubmit={createReceipt}>
                <div className="panel-heading"><div><h3>Nouvelle réception</h3><p>Enregistrer une entrée de tickets fournie</p></div></div>
                <label>Fournisseur<select required value={stockSupplier} onChange={(e) => setStockSupplier(e.target.value)}><option value="">Sélectionner</option>{stock.suppliers.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
                <label>Type de ticket<select required value={stockType} onChange={(e) => setStockType(e.target.value)}><option value="">Sélectionner</option>{stock.ticketTypes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
                <label>Quantité<input type="number" min="1" step="1" required value={stockQuantity} onChange={(e) => setStockQuantity(e.target.value)} /></label>
                <label>Coût unitaire (GNF)<input type="number" min="0" step="1" required value={stockCost} onChange={(e) => setStockCost(e.target.value)} /></label>
                <label>Notes<input value={stockNotes} onChange={(e) => setStockNotes(e.target.value)} placeholder="Informations complémentaires" /></label>
                {stockError && <p className="form-error">{stockError}</p>}
                <button className="primary-button" disabled={stockSaving || !stock.suppliers.length || !stock.ticketTypes.length}>{stockSaving ? 'Enregistrement…' : 'Valider la réception'}</button>
                {(!stock.suppliers.length || !stock.ticketTypes.length) && <p className="form-error">Ajoutez au moins un fournisseur et un type de ticket avant la réception.</p>}
                <div className="divider-line"></div>
                <div className="panel-heading"><div><h3>Créer un type de ticket</h3><p>Configurer un tarif initial en GNF</p></div></div>
                <label>Nom du type<input required value={ticketTypeForm.name} onChange={e=>setTicketTypeForm((v:any)=>({...v,name:e.target.value}))} placeholder="Ex. Ticket 1 heure"/></label>
                <label>Description<input value={ticketTypeForm.description} onChange={e=>setTicketTypeForm((v:any)=>({...v,description:e.target.value}))}/></label>
                <label>Prix unitaire (GNF)<input type="number" min="0" step="1" value={ticketTypeForm.unit_price} onChange={e=>setTicketTypeForm((v:any)=>({...v,unit_price:e.target.value}))}/></label>
                {ticketTypeError&&<p className="form-error">{ticketTypeError}</p>}<button type="button" className="primary-button" disabled={ticketTypeSaving} onClick={createTicketType}>{ticketTypeSaving?'Enregistrement…':'Créer le type de ticket'}</button>
              </form>
              <article className="panel partner-list">
                <div className="panel-heading"><div><h3>Types de tickets & tarifs</h3><p>Tarifs en vigueur</p></div></div>
                {ticketTypeData.map((x:any)=><div className="partner-row" key={x.id}><div><b>{x.name}</b><small>{x.description||'Sans description'}</small></div><strong>{formatGNF(Number(x.unit_price||0))}</strong></div>)}
                <div className="panel-heading"><div><h3>Historique des réceptions</h3><p>100 dernières opérations enregistrées</p></div><span className="subtle-tag">{stock.receipts.length} RÉCEPTION(S)</span></div>
                {stock.receipts.length ? <div className="partner-rows">{stock.receipts.map((item) => <div className="partner-row" key={item.id}><div><b>{item.reference} · {item.ticket_type_name || 'Type historique non renseigné'}</b><small>{item.supplier_name} · {new Date(item.received_at).toLocaleString('fr-FR')} · {formatGNF(Number(item.unit_cost))}/unité</small></div><strong>{Number(item.quantity).toLocaleString('fr-FR')} tickets</strong><span className="active-state">Validée</span></div>)}</div> : <div className="list-empty">{stockError || 'Aucune réception enregistrée.'}</div>}
              </article>
            </div>
          
          </> : active === 'transfers' ? <>
            <div className="partners-layout">
              <form className="panel partner-form" onSubmit={createDistribution}>
                <div className="panel-heading"><div><h3>Nouvelle distribution</h3><p>Transférer des tickets à un réceptionnaire ou vendeur</p></div></div>
                <label>Fournisseur<select required value={distributionForm.supplier_id} onChange={e=>setDistributionForm(v=>({...v,supplier_id:e.target.value}))}><option value="">Sélectionner</option>{distributionData.suppliers.map((x:any)=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
                <label>Réceptionnaire (facultatif si vendeur direct)<select value={distributionForm.receiver_id} onChange={e=>setDistributionForm(v=>({...v,receiver_id:e.target.value,seller_id:''}))}><option value="">Aucun</option>{distributionData.receivers.map((x:any)=><option key={x.id} value={x.id}>{x.full_name}</option>)}</select></label>
                <label>Vendeur (distribution directe)<select value={distributionForm.seller_id} onChange={e=>setDistributionForm(v=>({...v,seller_id:e.target.value,receiver_id:''}))}><option value="">Aucun</option>{distributionData.sellers.map((x:any)=><option key={x.id} value={x.id}>{x.full_name}</option>)}</select></label>
                <label>Type de ticket<select required value={distributionForm.ticket_type_id} onChange={e=>setDistributionForm(v=>({...v,ticket_type_id:e.target.value}))}><option value="">Sélectionner</option>{distributionData.ticketTypes.map((x:any)=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
                <label>Quantité<input type="number" min="1" step="1" required value={distributionForm.quantity} onChange={e=>setDistributionForm(v=>({...v,quantity:e.target.value}))}/></label>
                <label>Prix de référence (GNF)<input type="number" min="0" step="1" value={distributionForm.reference_unit_price} onChange={e=>setDistributionForm(v=>({...v,reference_unit_price:e.target.value}))}/></label>
                <label>Notes<input value={distributionForm.notes} onChange={e=>setDistributionForm(v=>({...v,notes:e.target.value}))}/></label>
                {distributionError&&<p className="form-error">{distributionError}</p>}<button className="primary-button" disabled={distributionSaving}>{distributionSaving?'Enregistrement…':'Valider la distribution'}</button>
              </form>
              <article className="panel partner-list"><div className="panel-heading"><div><h3>Historique des distributions</h3><p>Derniers mouvements enregistrés</p></div><span className="subtle-tag">{distributionData.distributions.length} OPÉRATION(S)</span></div>
                {distributionData.distributions.length?<div className="partner-rows">{distributionData.distributions.map((x:any)=><div className="partner-row" key={x.id}><div><b>{x.reference}</b><small>{x.supplier_name||'Fournisseur'} → {x.receiver_name||x.seller_name||'Destinataire'} · {new Date(x.distributed_at).toLocaleString('fr-FR')}</small></div><span className="active-state">{x.status}</span></div>)}</div>:<div className="list-empty">Aucune distribution enregistrée.</div>}</article>
            </div>
          </> : active === 'sales' ? <>
            <div className="partners-layout">
              <form className="panel partner-form" onSubmit={createSale}>
                <div className="panel-heading"><div><h3>Enregistrer une vente</h3><p>Associer chaque vente à une distribution validée</p></div></div>
                <label>Vendeur<select required value={saleForm.seller_id} onChange={e=>setSaleForm(v=>({...v,seller_id:e.target.value}))}><option value="">Sélectionner</option>{salesData.sellers.map((x:any)=><option key={x.id} value={x.id}>{x.full_name}</option>)}</select></label>
                <label>Type de ticket<select required value={saleForm.ticket_type_id} onChange={e=>setSaleForm(v=>({...v,ticket_type_id:e.target.value}))}><option value="">Sélectionner</option>{salesData.ticketTypes.map((x:any)=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
                <label>Lot distribué disponible<select required value={saleForm.source_distribution_item_id} onChange={e=>{const item=salesData.availableItems.find((x:any)=>x.source_distribution_item_id===e.target.value);setSaleForm(v=>({...v,source_distribution_item_id:e.target.value,ticket_type_id:item?.ticket_type_id||v.ticket_type_id}));}}><option value="">Sélectionner un lot</option>{salesData.availableItems.filter((x:any)=>Number(x.remaining)>0).map((x:any)=><option key={x.source_distribution_item_id} value={x.source_distribution_item_id}>{x.distribution_reference} · {x.ticket_type_name} · restant {x.remaining}</option>)}</select></label>
                <label>Quantité vendue<input type="number" min="1" step="1" required value={saleForm.quantity} onChange={e=>setSaleForm(v=>({...v,quantity:e.target.value}))}/></label>
                <label>Prix de vente unitaire (GNF)<input type="number" min="0" step="1" required value={saleForm.unit_price} onChange={e=>setSaleForm(v=>({...v,unit_price:e.target.value}))}/></label>
                <label>Notes<input value={saleForm.notes} onChange={e=>setSaleForm(v=>({...v,notes:e.target.value}))}/></label>
                {salesError&&<p className="form-error">{salesError}</p>}<button className="primary-button" disabled={salesSaving}>{salesSaving?'Enregistrement…':'Valider la vente'}</button>
              </form>
              <article className="panel partner-list"><div className="panel-heading"><div><h3>Historique des ventes</h3><p>Ventes et commissions calculées</p></div><span className="subtle-tag">{salesData.sales.length} VENTE(S)</span></div>
                {salesData.sales.length?<div className="partner-rows">{salesData.sales.map((x:any)=><div className="partner-row" key={x.id}><div><b>{x.reference} · {x.seller_name}</b><small>{new Date(x.sold_at).toLocaleString('fr-FR')} · {Number(x.quantity)} tickets</small></div><strong>{formatGNF(Number(x.revenue))}</strong><span className="active-state">{formatGNF(Number(x.commission))}</span></div>)}</div>:<div className="list-empty">Aucune vente enregistrée.</div>}</article>
            </div>
          </> : active === 'payments' || active === 'commissions' ? <>
            <div className="partners-layout">
              <form className="panel partner-form" onSubmit={createPayment}>
                <div className="panel-heading"><div><h3>{active==='payments'?'Enregistrer un reversement':'Enregistrer un paiement de commission'}</h3><p>{active==='payments'?'Paiement reçu d’un vendeur':'Règlement de la commission due à un réceptionnaire'}</p></div></div>
                <label>Nature du paiement<select value={paymentForm.kind} onChange={e=>setPaymentForm((v:any)=>({...v,kind:e.target.value}))}><option value="seller_remittance">Reversement vendeur</option><option value="receiver_commission">Commission réceptionnaire</option></select></label>
                {paymentForm.kind==='seller_remittance'?<label>Vendeur<select required value={paymentForm.seller_id} onChange={e=>setPaymentForm((v:any)=>({...v,seller_id:e.target.value}))}><option value="">Sélectionner</option>{financeData.sellers.map((x:any)=><option key={x.id} value={x.id}>{x.full_name}</option>)}</select></label>:<>
                  <label>Réceptionnaire<select required value={paymentForm.receiver_id} onChange={e=>setPaymentForm((v:any)=>({...v,receiver_id:e.target.value}))}><option value="">Sélectionner</option>{financeData.receivers.map((x:any)=><option key={x.id} value={x.id}>{x.full_name}</option>)}</select></label>
                  <label>Fournisseur payeur<select value={paymentForm.supplier_id} onChange={e=>setPaymentForm((v:any)=>({...v,supplier_id:e.target.value}))}><option value="">Non précisé</option>{financeData.suppliers.map((x:any)=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
                  <label>Début de période<input type="date" required value={paymentForm.period_start} onChange={e=>setPaymentForm((v:any)=>({...v,period_start:e.target.value}))}/></label>
                  <label>Fin de période<input type="date" required value={paymentForm.period_end} onChange={e=>setPaymentForm((v:any)=>({...v,period_end:e.target.value}))}/></label>
                </>}
                <label>Montant payé (GNF)<input type="number" min="1" step="1" required value={paymentForm.amount} onChange={e=>setPaymentForm((v:any)=>({...v,amount:e.target.value}))}/></label>
                <label>Mode de paiement<select value={paymentForm.payment_method} onChange={e=>setPaymentForm((v:any)=>({...v,payment_method:e.target.value}))}><option value="cash">Espèces</option><option value="mobile_money">Mobile Money</option><option value="bank_transfer">Virement bancaire</option><option value="other">Autre</option></select></label>
                <label>Référence transaction<input value={paymentForm.transaction_reference} onChange={e=>setPaymentForm((v:any)=>({...v,transaction_reference:e.target.value}))}/></label>
                <label>Notes<input value={paymentForm.notes} onChange={e=>setPaymentForm((v:any)=>({...v,notes:e.target.value}))}/></label>
                {financeError&&<p className="form-error">{financeError}</p>}<button className="primary-button" disabled={paymentSaving}>{paymentSaving?'Enregistrement…':'Enregistrer le paiement'}</button>
              </form>
              <div className="partner-lists">
              <article className="panel partner-list"><div className="panel-heading"><div><h3>{active==='payments'?'Reversements reçus':'Commissions vendeurs'}</h3><p>{active==='payments'?'Historique des paiements effectués par les vendeurs':'Synthèse calculée depuis les ventes validées'}</p></div></div>
                {(active==='payments'?financeData.remittances:financeData.commissions).length?(active==='payments'?financeData.remittances:financeData.commissions).map((x:any,i:number)=><div className="partner-row" key={x.id||i}><div><b>{x.reference||x.full_name||x.seller_name||x.seller_code}</b><small>{x.full_name||x.seller_name||'Vendeur'} · {x.payment_method||'Synthèse'} · {x.paid_at?new Date(x.paid_at).toLocaleDateString('fr-FR'):'Données agrégées'}</small></div><strong>{formatGNF(Number(x.amount??x.seller_commission??x.total_commission??x.commission_due??0))}</strong></div>):<div className="list-empty">{financeError||'Aucune donnée financière disponible.'}</div>}
              </article>
              {active==='commissions'&&<article className="panel partner-list"><div className="panel-heading"><div><h3>Commissions réceptionnaires</h3><p>Échéances et paiements enregistrés</p></div></div>{financeData.receiverPayments.map((x:any,i:number)=><div className="partner-row" key={x.id||i}><div><b>{x.receiver_name||x.receiver_id||'Réceptionnaire'}</b><small>{x.period_start} au {x.period_end}</small></div><strong>{formatGNF(Number(x.amount_paid??x.amount??0))}</strong></div>)}</article>}
              </div>
            </div>
          </> : active === 'reports' ? <>
            <div className="partner-lists">
              <article className="panel partner-list"><div className="panel-heading"><div><h3>Performance commerciale</h3><p>Chiffre d'affaires et commissions par mois</p></div></div>{reports.sales.length?reports.sales.map((x:any,i:number)=><div className="partner-row" key={i}><div><b>{new Date(x.month).toLocaleDateString('fr-FR',{month:'long',year:'numeric'})}</b><small>{x.sales_count} vente(s) · {x.tickets_sold} tickets · commissions {formatGNF(Number(x.seller_commission))}</small></div><strong>{formatGNF(Number(x.revenue))}</strong></div>):<div className="list-empty">{reportsError||'Aucune vente validée à analyser.'}</div>}</article>
              <article className="panel partner-list"><div className="panel-heading"><div><h3>État du stock par type</h3><p>Réceptions, distributions et ventes cumulées</p></div></div>{reports.stock.map((x:any,i:number)=><div className="partner-row" key={i}><div><b>{x.ticket_type}</b><small>Reçus {x.received} · Distribués {x.distributed} · Vendus {x.sold}</small></div><strong>{Math.max(0,Number(x.received)-Number(x.distributed))} en stock fournisseur</strong></div>)}</article>
              <article className="panel partner-list"><div className="panel-heading"><div><h3>Commissions réceptionnaires</h3><p>Base mensuelle calculée à partir des ventes affectées</p></div></div>{reports.receivers.map((x:any,i:number)=><div className="partner-row" key={i}><div><b>{x.full_name} · {x.receiver_code}</b><small>{x.period_start} au {x.period_end} · CA {formatGNF(Number(x.declared_sales_revenue))} · taux {x.commission_rate_snapshot}%</small></div><strong>{formatGNF(Number(x.commission_due))}</strong></div>)}</article>
            </div>
          </> : active === 'settings' ? <>
            <form className="panel partner-form settings-form" onSubmit={saveSettings}>
              <div className="panel-heading"><div><h3>Configuration de l’organisation</h3><p>Informations utilisées sur les documents et opérations</p></div></div>
              <div className="settings-grid">
                <label>Nom de l’entreprise<input required value={settings.company_name||''} onChange={e=>setSettings((v:any)=>({...v,company_name:e.target.value}))}/></label>
                <label>Adresse<input value={settings.company_address||''} onChange={e=>setSettings((v:any)=>({...v,company_address:e.target.value}))}/></label>
                <label>Téléphone<input value={settings.company_phone||''} onChange={e=>setSettings((v:any)=>({...v,company_phone:e.target.value}))}/></label>
                <label>E-mail<input type="email" value={settings.company_email||''} onChange={e=>setSettings((v:any)=>({...v,company_email:e.target.value}))}/></label>
                <label>Nom du ticket<input value={settings.ticket_name||''} onChange={e=>setSettings((v:any)=>({...v,ticket_name:e.target.value}))}/></label>
                <label>Prix par défaut (GNF)<input type="number" min="0" step="1" value={settings.ticket_price??0} onChange={e=>setSettings((v:any)=>({...v,ticket_price:e.target.value}))}/></label>
                <label>Commission vendeur par défaut (%)<input type="number" min="0" max="100" step="0.01" value={settings.default_commission_rate??0} onChange={e=>setSettings((v:any)=>({...v,default_commission_rate:e.target.value}))}/></label>
                </div>
              {settingsError&&<p className="form-error">{settingsError}</p>}<button className="primary-button" disabled={settingsSaving}>{settingsSaving?'Enregistrement…':'Enregistrer les paramètres'}</button>
            </form>
                    </> : active === 'partners' ? <>
            <div className="partners-layout">
              <form className="panel partner-form" onSubmit={createPartner}>
                <div className="panel-heading"><div><h3>Nouveau partenaire</h3><p>Créer un fournisseur, réceptionnaire ou vendeur</p></div></div>
                <label>Type de partenaire<select value={partnerKind} onChange={(e) => setPartnerKind(e.target.value as typeof partnerKind)}><option value="supplier">Fournisseur</option><option value="receiver">Réceptionnaire</option><option value="seller">Vendeur</option></select></label>
                <label>Nom complet / raison sociale<input required value={partnerName} onChange={(e) => setPartnerName(e.target.value)} placeholder="Nom du partenaire" /></label>
                <label>Téléphone<input value={partnerPhone} onChange={(e) => setPartnerPhone(e.target.value)} placeholder="+224..." /></label>
                {partnerKind !== 'supplier' && <label>Taux de commission (%)<input type="number" min="0" max="100" step="0.01" value={partnerRate} onChange={(e) => setPartnerRate(e.target.value)} /></label>}
                {partnerError && <p className="form-error">{partnerError}</p>}
                <button className="primary-button" disabled={partnerSaving}>{partnerSaving ? 'Enregistrement…' : 'Créer le partenaire'}</button>
              </form>
              <div className="partner-lists">
                <article className="panel partner-list"><div className="panel-heading"><div><h3>Affecter un vendeur à un réceptionnaire</h3><p>L’historique conserve chaque changement d’affectation</p></div></div>
                  <form className="assignment-form" onSubmit={createAssignment}>
                    <label>Vendeur<select required value={assignmentForm.seller_id} onChange={e=>setAssignmentForm((v:any)=>({...v,seller_id:e.target.value}))}><option value="">Sélectionner</option>{assignmentData.sellers.map((x:any)=><option key={x.id} value={x.id}>{x.full_name}</option>)}</select></label>
                    <label>Réceptionnaire<select required value={assignmentForm.receiver_id} onChange={e=>setAssignmentForm((v:any)=>({...v,receiver_id:e.target.value}))}><option value="">Sélectionner</option>{assignmentData.receivers.map((x:any)=><option key={x.id} value={x.id}>{x.full_name}</option>)}</select></label>
                    <label>Valide à partir du<input type="date" required value={assignmentForm.valid_from} onChange={e=>setAssignmentForm((v:any)=>({...v,valid_from:e.target.value}))}/></label>
                    {assignmentError&&<p className="form-error">{assignmentError}</p>}<button className="primary-button" disabled={assignmentSaving}>{assignmentSaving?'Enregistrement…':'Enregistrer l’affectation'}</button>
                  </form>
                  <div className="partner-rows">{assignmentData.assignments.map((x:any)=><div className="partner-row" key={x.id}><div><b>{x.seller_name} → {x.receiver_name}</b><small>Du {x.valid_from} au {x.valid_to||'En cours'}</small></div></div>)}</div>
                </article>
                {[{ title: 'Fournisseurs', rows: partners.suppliers }, { title: 'Réceptionnaires', rows: partners.receivers }, { title: 'Vendeurs', rows: partners.sellers }].map((group) => <article className="panel partner-list" key={group.title}><div className="panel-heading"><div><h3>{group.title}</h3><p>{group.rows.length} partenaire(s) enregistré(s)</p></div></div>{group.rows.length ? <div className="partner-rows">{group.rows.map((item) => <div className="partner-row" key={item.id}><div><b>{item.name || item.full_name}</b><small>{item.code} · {item.phone || 'Téléphone non renseigné'}</small></div>{item.commission_rate !== undefined && <strong>{Number(item.commission_rate)} %</strong>}<span className={item.is_active ? 'active-state' : 'inactive-state'}>{item.is_active ? 'Actif' : 'Inactif'}</span></div>)}</div> : <div className="list-empty">{partnerLoading ? 'Chargement…' : 'Aucun partenaire enregistré'}</div>}</article>)}
              </div>
            </div>
          </> : <article className="panel module-placeholder"><div className="empty-icon"><Settings size={24}/></div><h3>{current?.label}</h3><p>Le module sera développé avec ses règles métier, ses contrôles d’accès et ses opérations transactionnelles.</p><span className="subtle-tag">MODULE EN CONSTRUCTION</span></article>}
          <footer className="page-footer"><span>GEST-TICKET <b>v1.0</b></span><span>INNOVER <i>•</i> DÉVELOPPER <i>•</i> CONNECTER</span></footer>
        </section>
      </main>
    </div>
  );
}

export default App;