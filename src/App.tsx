import { useEffect, useState } from 'react';
import {
  Activity, ArrowDownToLine, ArrowLeftRight, BarChart3, Boxes, BriefcaseBusiness,
  ChevronDown, CircleDollarSign, ClipboardList, CreditCard, LayoutDashboard,
  Menu, Package, Settings, ShieldCheck, Store, Truck, Users, Wifi, X,
} from 'lucide-react';

type DashboardData = { user: { id: string; name: string; role: string }; metrics: { received: number; distributed: number; sold: number; sales_amount: number; remitted: number; seller_commissions: number }; activity: { reference: string; occurred_at: string; status: string; operation: string }[]; stockFlow: { actor: string; quantity: number }[] };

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
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    let activeRequest = true;
    fetch('/api/dashboard', { credentials: 'include', cache: 'no-store' })
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || 'Erreur de chargement');
        return payload as DashboardData;
      })
      .then((payload) => { if (activeRequest) setDashboard(payload); })
      .catch((error: unknown) => { if (activeRequest) setLoadError(error instanceof Error ? error.message : 'Erreur de connexion'); })
      .finally(() => { if (activeRequest) setLoading(false); });
    return () => { activeRequest = false; };
  }, []);
  const current = navigation.find((item) => item.key === active);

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
        <div className="sidebar-footer"><div className="status-dot"/><span>Base de données : non connectée</span></div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left"><button className="icon-button menu-toggle" onClick={() => setSidebarOpen(true)} aria-label="Ouvrir le menu"><Menu size={20}/></button><div className="breadcrumb">GEST-TICKET <span>/</span> {current?.label ?? 'Vue d’ensemble'}</div></div>
          <div className="topbar-right"><span className="environment"><i/> ENVIRONNEMENT INITIAL</span><div className="avatar" title={dashboard?.user.role}>{dashboard?.user.name?.charAt(0)?.toUpperCase() || 'S'}</div></div>
        </header>
        <section className="page-content">
          <div className="page-heading"><div><div className="eyebrow">SORITECH INNOV BUSINESS <span>•</span> GESTION DES TICKETS</div><h1>{current?.label ?? 'Vue d’ensemble'}</h1><p>Suivez les opérations, les stocks et les flux financiers depuis un espace centralisé.</p></div><div className="date-chip"><Activity size={15}/> Suivi opérationnel</div></div>
          {active === 'dashboard' ? <>
            <div className="section-title"><div><h2>Indicateurs clés</h2><p>{loading ? 'Chargement des données Neon…' : loadError || 'Indicateurs issus des opérations validées.'}</p></div><button className="outline-button"><ClipboardList size={16}/> Période : ce mois</button></div>
            <div className="metrics-grid">{metrics.map((metric) => { const Icon = metric.icon; const values: Record<string, string> = { 'Tickets réceptionnés': dashboard ? String(dashboard.metrics.received) : '—', 'Tickets distribués': dashboard ? String(dashboard.metrics.distributed) : '—', 'Tickets vendus': dashboard ? String(dashboard.metrics.sold) : '—', 'Stock disponible': dashboard ? String(Math.max(0, Number(dashboard.metrics.received) - Number(dashboard.metrics.sold))) : '—', 'Montant des ventes': dashboard ? formatGNF(dashboard.metrics.sales_amount) : '— GNF', 'Reversements reçus': dashboard ? formatGNF(dashboard.metrics.remitted) : '— GNF', 'Commissions à régler': dashboard ? formatGNF(dashboard.metrics.seller_commissions) : '— GNF', 'Écarts à régulariser': '— GNF' }; return <article className="metric-card" key={metric.label}><div className={`metric-icon ${metric.tone}`}><Icon size={19}/></div><span className="metric-label">{metric.label}</span><strong>{values[metric.label]}</strong><small>{metric.note}</small></article>; })}</div>
            <div className="lower-grid"><article className="panel"><div className="panel-heading"><div><h3>Activité récente</h3><p>Journal des dernières opérations validées</p></div><span className="subtle-tag">EN ATTENTE DE DONNÉES</span></div><div className="empty-state"><div className="empty-icon"><ClipboardList size={23}/></div><b>Aucune opération à afficher</b><span>Les mouvements de stock, ventes et reversements apparaîtront ici.</span></div></article><article className="panel"><div className="panel-heading"><div><h3>Répartition du stock</h3><p>Vue par acteur du circuit</p></div></div><div className="stock-flow"><div><span className="flow-icon supplier"><Truck size={17}/></span><span><b>Fournisseur</b><small>Stock source</small></span><strong>{dashboard?.stockFlow.find((x) => x.actor === 'Fournisseur')?.quantity ?? '—'}</strong></div><div><span className="flow-icon receiver"><Package size={17}/></span><span><b>Réceptionnaires</b><small>Stock intermédiaire</small></span><strong>{dashboard?.stockFlow.find((x) => x.actor === 'Réceptionnaires')?.quantity ?? '—'}</strong></div><div><span className="flow-icon sellers"><Store size={17}/></span><span><b>Vendeurs</b><small>Stock en distribution</small></span><strong>{dashboard?.stockFlow.find((x) => x.actor === 'Vendeurs')?.quantity ?? '—'}</strong></div></div></article></div>
          </> : <article className="panel module-placeholder"><div className="empty-icon"><Settings size={24}/></div><h3>{current?.label}</h3><p>Le module sera développé avec ses règles métier, ses contrôles d’accès et ses opérations transactionnelles.</p><span className="subtle-tag">MODULE EN CONSTRUCTION</span></article>}
          <footer className="page-footer"><span>GEST-TICKET <b>v1.0</b></span><span>INNOVER <i>•</i> DÉVELOPPER <i>•</i> CONNECTER</span></footer>
        </section>
      </main>
    </div>
  );
}

export default App;