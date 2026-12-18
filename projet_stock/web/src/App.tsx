import { AnimatePresence } from 'framer-motion';
import {
  Activity, AlertTriangle, BarChart3, Boxes, BrainCircuit, ChevronRight,
  Database, LayoutDashboard, Menu, RefreshCw, Shield, TrendingUp, X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { BrowserRouter, NavLink, Route, Routes, useLocation, useSearchParams } from 'react-router-dom';
import { getOverview } from './api';
import { Button, ErrorState, IconButton, LoadingBlock, Select } from './components';
import { DashboardContext, type DashboardContextValue } from './context';
import { AlertsPage, AboutPage, DataPage, DashboardPage, ForecastPage, ProfitabilityPage, SalesPage, StockPage } from './pages';
import './styles.css';

const navigation = [
  { path: '/', label: 'Tableau de bord', icon: LayoutDashboard },
  { path: '/ventes', label: 'Ventes', icon: TrendingUp },
  { path: '/rentabilite', label: 'Rentabilité', icon: BarChart3 },
  { path: '/stock', label: 'Stock', icon: Boxes },
  { path: '/prevision', label: 'Prévision IA', icon: BrainCircuit },
  { path: '/alertes', label: 'Alertes', icon: AlertTriangle },
  { path: '/donnees', label: 'Données', icon: Database },
  { path: '/a-propos', label: 'À propos', icon: Activity },
];
const titles: Record<string, string> = Object.fromEntries(navigation.map(({ path, label }) => [path, label]));

function Logo() {
  const [hasImage, setHasImage] = useState(true);
  return <NavLink to="/" className="brand" aria-label="Elite Stock Analytics — accueil">
    {hasImage ? <img src="/logo.png" alt="Elite Surveillance" onError={() => setHasImage(false)} /> : <>
      <span className="brand-mark"><Shield size={23} strokeWidth={2.2} /></span>
      <span className="brand-words"><strong className="text-gradient">Elite</strong><small>SURVEILLANCE</small></span>
    </>}
  </NavLink>;
}

function Sidebar({ mobileOpen, closeMobile }: { mobileOpen: boolean; closeMobile: () => void }) {
  return <>
    {mobileOpen && <button className="mobile-backdrop" aria-label="Fermer le menu" onClick={closeMobile} />}
    <aside className={`sidebar ${mobileOpen ? 'sidebar-open' : ''}`}>
      <div className="sidebar-top"><Logo /><IconButton className="sidebar-close" label="Fermer la navigation" onClick={closeMobile}><X size={19} /></IconButton></div>
      <div className="sidebar-section-label">ESPACE DE PILOTAGE</div>
      <nav className="sidebar-nav" aria-label="Navigation principale">
        {navigation.map(({ path, label, icon: Icon }) => <NavLink key={path} to={`${path}${window.location.search}`} end={path === '/'} onClick={closeMobile} className={({ isActive }) => `nav-link ${isActive ? 'nav-active' : ''}`}>
          <Icon size={18} strokeWidth={1.9} /><span>{label}</span>{path === '/alertes' && <span className="nav-status" />}
        </NavLink>)}
      </nav>
      <div className="sidebar-bottom">
        <div className="sidebar-live"><span className="live-dot" /><span><strong>REC · LIVE</strong><small>Synchronisé avec l'API</small></span></div>
        <p>Elite Stock Analytics<br /><span>Données simulées · projet académique</span></p>
      </div>
    </aside>
  </>;
}

function Shell() {
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [magasin, setMagasinState] = useState(searchParams.get('magasin') || '');
  const [produit, setProduitState] = useState(searchParams.get('produit') || '');
  const [refreshToken, setRefreshToken] = useState(0);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [overviewState, setOverviewState] = useState<{
    data: Awaited<ReturnType<typeof getOverview>> | null;
    error: string | null;
    loading: boolean;
  }>({ data: null, error: null, loading: true });

  useEffect(() => {
    let active = true;
    setOverviewState((current) => ({ ...current, loading: true, error: null }));
    getOverview().then((data) => {
      if (active) setOverviewState({ data, error: null, loading: false });
    }).catch((error: unknown) => {
      if (active) setOverviewState({
        data: null,
        error: error instanceof Error ? error.message : 'Une erreur inattendue est survenue.',
        loading: false,
      });
    });
    return () => { active = false; };
  }, [refreshToken]);

  useEffect(() => {
    if (!overviewState.data) return;
    const requestedStore = searchParams.get('magasin');
    const requestedProduct = searchParams.get('produit');
    setMagasinState((current) => requestedStore && overviewState.data?.magasins.includes(requestedStore)
      ? requestedStore : current && overviewState.data?.magasins.includes(current) ? current : overviewState.data?.magasins[0] || '');
    setProduitState((current) => requestedProduct && overviewState.data?.produits.includes(requestedProduct)
      ? requestedProduct : current && overviewState.data?.produits.includes(current) ? current : overviewState.data?.produits[0] || '');
  }, [overviewState.data]);

  useEffect(() => {
    const params = new URLSearchParams(searchParams);
    if (magasin) params.set('magasin', magasin);
    if (produit) params.set('produit', produit);
    if (magasin && produit && (params.toString() !== searchParams.toString())) setSearchParams(params, { replace: true });
  }, [magasin, produit, searchParams, setSearchParams]);

  useEffect(() => {
    const storeFromUrl = searchParams.get('magasin');
    const productFromUrl = searchParams.get('produit');
    if (storeFromUrl && storeFromUrl !== magasin) setMagasinState(storeFromUrl);
    if (productFromUrl && productFromUrl !== produit) setProduitState(productFromUrl);
  }, [location.search]);

  const updateQuery = useCallback((key: 'magasin' | 'produit', value: string) => {
    const params = new URLSearchParams(searchParams);
    params.set(key, value);
    setSearchParams(params);
    if (key === 'magasin') setMagasinState(value); else setProduitState(value);
  }, [searchParams, setSearchParams]);
  const refresh = () => setRefreshToken((value) => value + 1);
  const contextValue = useMemo<DashboardContextValue | null>(() => overviewState.data ? ({
    overview: overviewState.data,
    magasin,
    produit,
    setMagasin: (value) => updateQuery('magasin', value),
    setProduit: (value) => updateQuery('produit', value),
    refreshToken,
    refresh,
  }) : null, [overviewState.data, magasin, produit, refreshToken, updateQuery]);

  if (overviewState.loading && !overviewState.data) return <div className="startup-loading"><LoadingBlock rows={5} /><p>Connexion à Elite Stock Analytics…</p></div>;
  if (overviewState.error || !overviewState.data || !contextValue) return <main className="startup-error"><Logo /><ErrorState error={overviewState.error || 'Les informations initiales sont introuvables.'} onRetry={refresh} /></main>;

  const pageTitle = titles[location.pathname] || 'Elite Stock Analytics';
  return <DashboardContext.Provider value={contextValue}>
    <div className="app-shell">
      <Sidebar mobileOpen={mobileOpen} closeMobile={() => setMobileOpen(false)} />
      <div className="main-column">
        <header className="topbar">
          <div className="topbar-title"><IconButton className="mobile-menu" label="Ouvrir la navigation" onClick={() => setMobileOpen(true)}><Menu size={21} /></IconButton>
            <div><p className="topbar-context">Elite Surveillance <ChevronRight size={13} /> Analytics</p><h2>{pageTitle}</h2></div></div>
          <div className="topbar-controls">
            <Select label="Magasin" value={magasin} options={overviewState.data.magasins} onChange={(value) => updateQuery('magasin', value)} />
            <Select label="Produit" value={produit} options={overviewState.data.produits} onChange={(value) => updateQuery('produit', value)} className="product-select" />
            <Button className="refresh-button" variant="secondary" onClick={refresh}><RefreshCw size={15} /> <span>Actualiser</span></Button>
            <div className="top-live"><span className="live-dot" />REC · LIVE</div>
          </div>
        </header>
        <main className="content-area">
          <AnimatePresence mode="wait">
            <Routes location={location} key={location.pathname}>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/ventes" element={<SalesPage />} />
              <Route path="/rentabilite" element={<ProfitabilityPage />} />
              <Route path="/stock" element={<StockPage />} />
              <Route path="/prevision" element={<ForecastPage />} />
              <Route path="/alertes" element={<AlertsPage />} />
              <Route path="/donnees" element={<DataPage />} />
              <Route path="/a-propos" element={<AboutPage />} />
              <Route path="*" element={<DashboardPage />} />
            </Routes>
          </AnimatePresence>
        </main>
      </div>
    </div>
  </DashboardContext.Provider>;
}

export default function App() {
  return <BrowserRouter><Shell /></BrowserRouter>;
}
