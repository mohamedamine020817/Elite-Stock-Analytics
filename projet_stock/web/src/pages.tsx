import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowDownToLine, ArrowRight, ArrowUpRight, BarChart3, Boxes, BrainCircuit, Check,
  CircleAlert, CloudUpload, FileSpreadsheet, Gauge, Info, PackageCheck, RefreshCw, Search,
  ShieldCheck, Sparkles, TrendingDown, TrendingUp, X,
} from 'lucide-react';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ComposedChart, Legend, Line,
  Pie, PieChart, ReferenceLine, ResponsiveContainer, Scatter, ScatterChart, Tooltip,
  XAxis, YAxis,
} from 'recharts';
import { useMemo, useRef, useState, type DragEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  getAlerts, getCategorySales, getForecast, getModelScores, getMonthlySales,
  getPareto, getProfitability, getRisk, getStockSeries, getStockSummary, uploadCsv, canUpload,
} from './api';
import type {
  CleaningReport, ForecastDay, ModelName, Profitability, Risk, RiskLevel, StockSummary, UploadResponse,
} from './api';
import {
  Badge, Button, Card, ChartCard, DataTable, EmptyState, ErrorState, IconButton, KpiCard,
  LoadingBlock, PageHeading, PageMotion, RiskBadge, Select, Skeleton, Toast,
  type Column,
} from './components';
import { useDashboard } from './context';
import { useRemote } from './hooks';
import { downloadCsv, formatMonth, formatNumber, formatTnd } from './format';

const chartColors = ['#10B981', '#06B6D4', '#14B8A6', '#0EA5E9', '#34D399', '#0891B2'];
const axisStyle = { fill: '#94A3B8', fontSize: 11 };

function PageLoad({ error, loading, onRetry, children }: { error: string | null; loading: boolean; onRetry: () => void; children: React.ReactNode }) {
  if (loading) return <LoadingBlock rows={5} />;
  if (error) return <ErrorState error={error} onRetry={onRetry} />;
  return <>{children}</>;
}

function MoneyTooltip({ active, payload, label }: { active?: boolean; payload?: Array<{ value: number; name: string; color?: string }>; label?: string }) {
  if (!active || !payload?.length) return null;
  return <div className="chart-tooltip"><strong>{label}</strong>{payload.map((point) => <p key={point.name}><i style={{ background: point.color }} />{point.name}<b>{formatTnd(point.value)}</b></p>)}</div>;
}

function NumberTooltip({ active, payload, label }: { active?: boolean; payload?: Array<{ value: number; name: string; color?: string }>; label?: string }) {
  if (!active || !payload?.length) return null;
  return <div className="chart-tooltip"><strong>{label}</strong>{payload.map((point) => <p key={point.name}><i style={{ background: point.color }} />{point.name}<b>{formatNumber(point.value, 1)}</b></p>)}</div>;
}

function DashboardDate({ period }: { period: [string, string] }) {
  return <span className="period-chip"><span />{period[0].slice(0, 4)} · période analysée</span>;
}

export function DashboardPage() {
  const { overview, refresh, magasin, produit } = useDashboard();
  const state = useRemote('dashboard-core', () => Promise.all([getMonthlySales(), getProfitability(), getModelScores()]));
  const alertsState = useRemote('dashboard-alerts', getAlerts);
  const [monthly, profitability, scores] = state.data || [null, null, null];
  const alerts = alertsState.data;
  const annualRevenue = monthly?.reduce((total, item) => total + item.ca, 0) || 0;
  const revenue = profitability?.reduce((total, item) => total + item.ca, 0) || 0;
  const profit = profitability?.reduce((total, item) => total + item.benefice, 0) || 0;
  const margin = revenue ? profit / revenue * 100 : 0;
  const alertCount = alerts?.filter((item) => item.niveau_risque !== 'FAIBLE').length || 0;
  const mae = scores?.scores['Random Forest (IA)']?.MAE || 0;
  return <PageMotion><PageHeading eyebrow="Vue d'ensemble" title="Pilotez votre stock," highlight="anticipez vos ruptures." description="Les indicateurs essentiels de votre activité, réunis en un seul endroit." action={<DashboardDate period={overview.periode} />} />
    <PageLoad error={state.error} loading={state.loading} onRetry={refresh}>
      {monthly && profitability && scores && <>
        <section className="kpi-grid">
          <KpiCard label="Chiffre d'affaires annuel" value={annualRevenue} suffix="TND" icon={<TrendingUp size={19} />} note={`${monthly.length} mois analysés`} />
          <KpiCard label="Marge brute" value={margin} suffix="%" icon={<BarChart3 size={19} />} color="cyan" note={`${formatTnd(profit)} de bénéfice`} />
          {alerts ? <KpiCard label="Produits en alerte" value={alertCount} icon={<CircleAlert size={19} />} color={alertCount > 0 ? 'orange' : 'green'} note={`${alerts.length} références suivies`} /> : <div className="surface-card kpi-card kpi-skeleton"><Skeleton /></div>}
          <KpiCard label="Erreur du modèle IA" value={mae} decimals={3} icon={<BrainCircuit size={19} />} color="green" note="MAE · Random Forest" />
        </section>
        <section className="dashboard-grid">
          <ChartCard title="Évolution du chiffre d'affaires" subtitle="Ventes mensuelles · TND" className="dashboard-revenue">
            <div className="chart-wrap chart-tall"><ResponsiveContainer width="100%" height="100%"><AreaChart data={monthly} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
              <defs><linearGradient id="salesGradient" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#10B981" stopOpacity={0.24} /><stop offset="100%" stopColor="#06B6D4" stopOpacity={0.01} /></linearGradient></defs>
              <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 5" vertical={false} /><XAxis dataKey="mois" tickFormatter={formatMonth} tick={axisStyle} axisLine={false} tickLine={false} /><YAxis tickFormatter={(value: number) => `${Math.round(value / 1000)}k`} tick={axisStyle} axisLine={false} tickLine={false} width={44} />
              <Tooltip content={<MoneyTooltip />} /><Area type="monotone" dataKey="ca" name="Chiffre d'affaires" stroke="#10B981" strokeWidth={2.5} fill="url(#salesGradient)" activeDot={{ r: 5, fill: '#06B6D4', strokeWidth: 0 }} />
            </AreaChart></ResponsiveContainer></div>
          </ChartCard>
          <Card className="alerts-preview">
            <div className="chart-head"><div><h2>Alertes prioritaires</h2><p>État du stock par magasin</p></div>{alerts && <span className="alert-count">{alerts.length}</span>}</div>
            {alerts ? <div className="alert-mini-list">{alerts.slice(0, 5).map((alert) => <div key={`${alert.magasin}-${alert.produit}`} className="alert-mini-row">
              <div className="alert-item-icon"><Boxes size={16} /></div><div className="alert-mini-text"><strong>{alert.produit}</strong><span>{alert.magasin} · Stock {formatNumber(alert.stock_actuel)}</span></div><RiskBadge level={alert.niveau_risque} />
            </div>)}</div> : alertsState.error ? <div className="alerts-load-error" role="alert">{alertsState.error}<Button variant="ghost" onClick={refresh}>Réessayer</Button></div> : <div className="alert-mini-skeleton">{Array.from({ length: 5 }, (_, index) => <Skeleton key={index} />)}</div>}
            <Link className="text-link" to={`/alertes?magasin=${encodeURIComponent(magasin)}&produit=${encodeURIComponent(produit)}`}>Voir toutes les alertes <ArrowRight size={15} /></Link>
          </Card>
        </section>
        <section className="inline-stats"><div><span className="stat-line" /><strong>{overview.magasins.length}</strong><span>magasins suivis</span></div><div><span className="stat-line" /><strong>{overview.produits.length}</strong><span>références cataloguées</span></div><div><span className="stat-line" /><strong>{formatNumber(overview.nettoyage.lignes_finales)}</strong><span>lignes analysées</span></div></section>
      </>}
    </PageLoad>
  </PageMotion>;
}

export function SalesPage() {
  const { refresh } = useDashboard();
  const state = useRemote('sales', () => Promise.all([getMonthlySales(), getCategorySales(), getPareto()]));
  const [monthly, categories, pareto] = state.data || [null, null, null];
  return <PageMotion><PageHeading eyebrow="Performance commerciale" title="Vos ventes," highlight="en perspective." description="Suivez l'évolution du chiffre d'affaires et identifiez les catégories qui contribuent le plus." action={<Button variant="secondary" onClick={() => monthly && downloadCsv('ventes-mensuelles.csv', monthly, [{ key: 'mois', label: 'Mois' }, { key: 'ca', label: 'Chiffre d’affaires (TND)' }, { key: 'variation_pct', label: 'Variation (%)' }])}><ArrowDownToLine size={16} /> Exporter en CSV</Button>} />
    <PageLoad error={state.error} loading={state.loading} onRetry={refresh}>{monthly && categories && pareto && <>
      <div className="sales-grid">
        <ChartCard title="Chiffre d'affaires mensuel" subtitle="Variation en glissement mensuel" className="sales-monthly">
          <div className="chart-wrap chart-medium"><ResponsiveContainer width="100%" height="100%"><AreaChart data={monthly} margin={{ top: 12, right: 12, left: 0, bottom: 0 }}>
            <defs><linearGradient id="monthlyGradient" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#06B6D4" stopOpacity={0.2} /><stop offset="100%" stopColor="#10B981" stopOpacity={0.015} /></linearGradient></defs>
            <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 5" vertical={false} /><XAxis dataKey="mois" tickFormatter={formatMonth} tick={axisStyle} axisLine={false} tickLine={false} /><YAxis tickFormatter={(value: number) => `${Math.round(value / 1000)}k`} tick={axisStyle} axisLine={false} tickLine={false} width={44} />
            <Tooltip content={<MoneyTooltip />} /><Area dataKey="ca" name="CA" type="monotone" stroke="#06B6D4" strokeWidth={2.5} fill="url(#monthlyGradient)" />
          </AreaChart></ResponsiveContainer></div>
          <div className="variation-strip">{monthly.map((month) => <div key={month.mois}><span>{formatMonth(month.mois)}</span><strong className={month.variation_pct === null ? '' : month.variation_pct >= 0 ? 'positive' : 'negative'}>{month.variation_pct === null ? '—' : <>{month.variation_pct >= 0 ? <TrendingUp size={13} /> : <TrendingDown size={13} />}{formatNumber(month.variation_pct, 1)}%</>}</strong></div>)}</div>
        </ChartCard>
        <ChartCard title="Répartition par catégorie" subtitle="Part du chiffre d'affaires">
          <div className="chart-wrap chart-medium donut-wrap"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={categories} dataKey="ca" nameKey="categorie" innerRadius={66} outerRadius={92} paddingAngle={3} stroke="none">{categories.map((category, index) => <Cell key={category.categorie} fill={chartColors[index % chartColors.length]} />)}</Pie><Tooltip content={<MoneyTooltip />} /></PieChart></ResponsiveContainer><div className="donut-center"><strong>{formatTnd(categories.reduce((sum, item) => sum + item.ca, 0))}</strong><span>CA total</span></div></div>
          <div className="legend-list">{categories.map((category, index) => <div key={category.categorie}><span><i style={{ background: chartColors[index % chartColors.length] }} />{category.categorie}</span><strong>{formatTnd(category.ca)}</strong></div>)}</div>
        </ChartCard>
      </div>
      <ChartCard title="Pareto des produits" subtitle="Concentration du chiffre d'affaires et contribution cumulée">
        <div className="chart-wrap chart-wide"><ResponsiveContainer width="100%" height="100%"><ComposedChart data={pareto} margin={{ top: 15, right: 16, left: 0, bottom: 48 }}>
          <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 5" vertical={false} /><XAxis dataKey="produit" tick={axisStyle} angle={-30} textAnchor="end" interval={0} axisLine={false} tickLine={false} /><YAxis yAxisId="money" tickFormatter={(value: number) => `${Math.round(value / 1000)}k`} tick={axisStyle} axisLine={false} tickLine={false} width={44} /><YAxis yAxisId="percent" orientation="right" domain={[0, 100]} tickFormatter={(v: number) => `${v}%`} tick={axisStyle} axisLine={false} tickLine={false} />
          <Tooltip content={<MoneyTooltip />} /><ReferenceLine yAxisId="percent" y={80} stroke="#F59E0B" strokeDasharray="5 5" label={{ value: '80 %', fill: '#B45309', fontSize: 11, position: 'insideTopRight' }} />
          <Bar yAxisId="money" dataKey="ca" name="CA par produit" fill="#10B981" radius={[5, 5, 0, 0]} /><Line yAxisId="percent" type="monotone" dataKey="cumul_pct" name="Cumul (%)" stroke="#06B6D4" strokeWidth={2.5} dot={{ r: 3, fill: '#06B6D4' }} />
        </ComposedChart></ResponsiveContainer></div>
      </ChartCard>
    </>}</PageLoad>
  </PageMotion>;
}

const profitColumns: Column<Profitability>[] = [
  { key: 'produit', label: 'Produit' },
  { key: 'quantite', label: 'Quantité', numeric: true },
  { key: 'ca', label: 'Chiffre d’affaires', numeric: true, render: (row) => formatTnd(row.ca) },
  { key: 'cout_variable', label: 'Coût variable', numeric: true, render: (row) => formatTnd(row.cout_variable) },
  { key: 'benefice', label: 'Bénéfice', numeric: true, render: (row) => <strong className={row.benefice >= 0 ? 'positive' : 'negative'}>{formatTnd(row.benefice)}</strong> },
  { key: 'marge_pct', label: 'Marge', numeric: true, render: (row) => `${formatNumber(row.marge_pct, 1)} %` },
];

export function ProfitabilityPage() {
  const { refresh } = useDashboard();
  const state = useRemote('profitability', getProfitability);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Profitability | null>(null);
  const rows = state.data || [];
  const filtered = rows.filter((item) => item.produit.toLocaleLowerCase('fr').includes(search.toLocaleLowerCase('fr')));
  const chartData = rows.map((item) => ({ produit: item.produit, ca: item.ca, couts: item.cout_variable + item.frais_fixes, benefice: item.benefice }));
  const scatterData = rows.map((item) => ({ prix: item.prix_moyen_net, marge: item.marge_pct, produit: item.produit }));
  return <PageMotion><PageHeading eyebrow="Analyse des marges" title="La rentabilité," highlight="produit par produit." description="Comparez le chiffre d'affaires, les coûts et le bénéfice pour prendre de meilleures décisions." action={<Button variant="secondary" onClick={() => downloadCsv('rentabilite-produits.csv', filtered, profitColumns.map(({ key, label }) => ({ key, label })))}><ArrowDownToLine size={16} /> Exporter en CSV</Button>} />
    <PageLoad error={state.error} loading={state.loading} onRetry={refresh}>{state.data && <>
      <div className="chart-grid-two">
        <ChartCard title="CA, coûts et bénéfice" subtitle="Par produit · TND">
          <div className="chart-wrap chart-medium"><ResponsiveContainer width="100%" height="100%"><BarChart data={chartData} margin={{ top: 8, right: 6, left: 0, bottom: 52 }}><CartesianGrid stroke="#E2E8F0" strokeDasharray="3 5" vertical={false} /><XAxis dataKey="produit" tick={axisStyle} angle={-35} textAnchor="end" interval={0} axisLine={false} tickLine={false} /><YAxis tickFormatter={(v: number) => `${Math.round(v / 1000)}k`} tick={axisStyle} axisLine={false} tickLine={false} width={42} /><Tooltip content={<MoneyTooltip />} /><Legend /><Bar dataKey="ca" name="Chiffre d'affaires" fill="#10B981" radius={[4, 4, 0, 0]} /><Bar dataKey="couts" name="Coûts" fill="#94A3B8" radius={[4, 4, 0, 0]} /><Bar dataKey="benefice" name="Bénéfice" fill="#06B6D4" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div>
        </ChartCard>
        <ChartCard title="Prix net et marge" subtitle="Chaque point représente un produit">
          <div className="chart-wrap chart-medium"><ResponsiveContainer width="100%" height="100%"><ScatterChart margin={{ top: 10, right: 16, bottom: 8, left: 0 }}><CartesianGrid stroke="#E2E8F0" strokeDasharray="3 5" /><XAxis type="number" dataKey="prix" name="Prix moyen net" tickFormatter={(v: number) => `${v}`} tick={axisStyle} axisLine={false} tickLine={false} label={{ value: 'Prix net · TND', position: 'insideBottom', offset: -3, fill: '#64748B', fontSize: 11 }} /><YAxis type="number" dataKey="marge" name="Marge" tickFormatter={(v: number) => `${v}%`} tick={axisStyle} axisLine={false} tickLine={false} /><Tooltip cursor={{ strokeDasharray: '3 3' }} content={({ active, payload }) => active && payload?.length ? <div className="chart-tooltip"><strong>{payload[0].payload.produit}</strong><p>Prix net <b>{formatTnd(payload[0].payload.prix, 1)}</b></p><p>Marge <b>{formatNumber(payload[0].payload.marge, 1)} %</b></p></div> : null} /><Scatter data={scatterData} fill="#06B6D4">{scatterData.map((item, index) => <Cell key={item.produit} fill={chartColors[index % chartColors.length]} />)}</Scatter></ScatterChart></ResponsiveContainer></div>
        </ChartCard>
      </div>
      <Card className="table-card"><div className="table-toolbar"><div><h2>Détail par produit</h2><p>{filtered.length} références</p></div><label className="search-field"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Rechercher un produit…" aria-label="Rechercher un produit" /></label></div>
        <DataTable rows={filtered} columns={profitColumns} rowKey={(row) => row.produit} onRowClick={setSelected} />
      </Card>
      <AnimatePresence>{selected && <><motion.button className="drawer-backdrop" aria-label="Fermer le détail produit" onClick={() => setSelected(null)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} /><motion.aside className="detail-drawer" initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'spring', damping: 28, stiffness: 260 }}>
        <div className="drawer-head"><div><span className="eyebrow"><i />FICHE PRODUIT</span><h2>{selected.produit}</h2></div><IconButton label="Fermer le panneau" onClick={() => setSelected(null)}><X size={19} /></IconButton></div>
        <div className="drawer-highlight"><span>Bénéfice net</span><strong>{formatTnd(selected.benefice)}</strong><small>{formatNumber(selected.marge_pct, 1)} % de marge</small></div>
        <div className="drawer-metrics">{[
          ['Chiffre d’affaires', formatTnd(selected.ca)], ['Quantité vendue', formatNumber(selected.quantite)], ['Coût variable', formatTnd(selected.cout_variable)], ['Frais fixes', formatTnd(selected.frais_fixes)], ['Coût unitaire', formatTnd(selected.cout_unitaire)], ['Prix moyen net', formatTnd(selected.prix_moyen_net, 1)], ['Seuil de rentabilité', `${formatNumber(selected.seuil_rentabilite_u)} unités`],
        ].map(([label, value]) => <div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>
      </motion.aside></>}</AnimatePresence>
    </>}</PageLoad>
  </PageMotion>;
}

const stockColumns: Column<StockSummary>[] = [
  { key: 'magasin', label: 'Magasin' }, { key: 'produit', label: 'Produit' },
  { key: 'stock_actuel', label: 'Stock actuel', numeric: true },
  { key: 'seuil', label: 'Seuil', numeric: true },
  { key: 'jours_sous_seuil', label: 'Jours sous seuil', numeric: true },
  { key: 'jours_rupture', label: 'Jours en rupture', numeric: true },
  { key: 'stock_actuel', label: 'État', sortable: false, render: (row) => <span className={`stock-state ${row.stock_actuel <= 0 ? 'stock-empty' : row.stock_actuel <= row.seuil ? 'stock-low' : 'stock-ok'}`}><i />{row.stock_actuel <= 0 ? 'Rupture' : row.stock_actuel <= row.seuil ? 'Sous le seuil' : 'Disponible'}</span> },
];

export function StockPage() {
  const { magasin, produit, setMagasin, setProduit, overview, refresh } = useDashboard();
  const seriesState = useRemote(`stock-series-${magasin}-${produit}`, () => getStockSeries(magasin, produit));
  const summaryState = useRemote('stock-summary', getStockSummary);
  const series = seriesState.data || [];
  const last = series.at(-1);
  const belowDays = series.filter((day) => day.sous_seuil).length;
  const outDays = series.filter((day) => day.rupture).length;
  return <PageMotion><PageHeading eyebrow="Disponibilité des références" title="Un stock maîtrisé," highlight="sans surprise." description="Visualisez les mouvements et détectez les jours où le stock passe sous le seuil d'alerte." action={<div className="page-selects"><Select label="Magasin" value={magasin} options={overview.magasins} onChange={setMagasin} /><Select label="Produit" value={produit} options={overview.produits} onChange={setProduit} /></div>} />
    <PageLoad error={seriesState.error || summaryState.error} loading={seriesState.loading || summaryState.loading} onRetry={refresh}>{seriesState.data && summaryState.data && <>
      <div className="kpi-grid kpi-grid-three"><KpiCard label="Stock actuel" value={last?.stock ?? 0} suffix="unités" icon={<Boxes size={19} />} color="cyan" note={`Seuil : ${formatNumber(last?.seuil || 0)} unités`} /><KpiCard label="Jours sous le seuil" value={belowDays} suffix="jours" icon={<TrendingDown size={19} />} color={belowDays > 0 ? 'orange' : 'green'} note="Sur la période observée" /><KpiCard label="Jours en rupture" value={outDays} suffix="jours" icon={<CircleAlert size={19} />} color={outDays > 0 ? 'red' : 'green'} note="Stock nul ou négatif" /></div>
      <div className="chart-grid-two">
        <ChartCard title="Évolution du stock" subtitle={`${produit} · ${magasin}`}>
          <div className="chart-wrap chart-medium"><ResponsiveContainer width="100%" height="100%"><ComposedChart data={series} margin={{ top: 10, right: 14, left: 0, bottom: 0 }}><defs><linearGradient id="stockFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#10B981" stopOpacity={0.18} /><stop offset="100%" stopColor="#10B981" stopOpacity={0.01} /></linearGradient></defs><CartesianGrid stroke="#E2E8F0" strokeDasharray="3 5" vertical={false} /><XAxis dataKey="date" tickFormatter={(value: string) => value.slice(5)} tick={axisStyle} axisLine={false} tickLine={false} minTickGap={28} /><YAxis tick={axisStyle} axisLine={false} tickLine={false} width={36} /><Tooltip content={<NumberTooltip />} /><ReferenceLine y={last?.seuil || 0} stroke="#EF4444" strokeDasharray="5 5" label={{ value: 'Seuil', fill: '#EF4444', fontSize: 10 }} /><Area dataKey="stock" name="Stock disponible" type="monotone" stroke="#10B981" strokeWidth={2.4} fill="url(#stockFill)" /><Area dataKey="stock" name="En rupture" type="monotone" stroke="none" fill="#FEE2E2" fillOpacity={0.65} activeDot={false} connectNulls={false} data={series.map((row) => ({ ...row, stock: row.rupture ? row.stock : null }))} /></ComposedChart></ResponsiveContainer></div>
        </ChartCard>
        <ChartCard title="Entrées et sorties" subtitle="Mouvements quotidiens">
          <div className="chart-wrap chart-medium"><ResponsiveContainer width="100%" height="100%"><BarChart data={series} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}><CartesianGrid stroke="#E2E8F0" strokeDasharray="3 5" vertical={false} /><XAxis dataKey="date" tickFormatter={(value: string) => value.slice(5)} tick={axisStyle} axisLine={false} tickLine={false} minTickGap={28} /><YAxis tick={axisStyle} axisLine={false} tickLine={false} width={36} /><Tooltip content={<NumberTooltip />} /><Legend /><Bar dataKey="entrees" name="Entrées" fill="#10B981" radius={[4, 4, 0, 0]} /><Bar dataKey="sorties" name="Sorties" fill="#06B6D4" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div>
        </ChartCard>
      </div>
      <Card className="table-card"><div className="table-toolbar"><div><h2>Synthèse du stock</h2><p>État de toutes les références et de tous les magasins</p></div><Button variant="secondary" onClick={() => downloadCsv('synthese-stock.csv', summaryState.data || [], stockColumns.map(({ key, label }) => ({ key, label })))}><ArrowDownToLine size={16} /> Exporter en CSV</Button></div>
        <DataTable rows={summaryState.data} columns={stockColumns} rowKey={(row) => `${row.magasin}-${row.produit}`} onRowClick={(row) => { setMagasin(row.magasin); setProduit(row.produit); }} />
      </Card>
    </>}</PageLoad>
  </PageMotion>;
}

const modelOrder: ModelName[] = ['Naïve (J-1)', 'Naïve saisonnière (J-7)', 'Moyenne mobile 7 j', 'Random Forest (IA)'];
export function ForecastPage() {
  const { magasin, produit, overview, setMagasin, setProduit, refresh } = useDashboard();
  const dataState = useRemote(`forecast-data-${magasin}-${produit}`, () => Promise.all([getModelScores(), getRisk(magasin, produit)]));
  const [scores, risk] = dataState.data || [null, null];
  const [horizon, setHorizon] = useState(14);
  const [forecast, setForecast] = useState<ForecastDay[] | null>(null);
  const [forecastError, setForecastError] = useState<string | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const runForecast = async () => {
    setForecast(null); setForecastError(null); setIsRunning(true);
    try { setForecast(await getForecast(magasin, produit, horizon)); }
    catch (error) { setForecastError(error instanceof Error ? error.message : 'La prévision a échoué.'); }
    finally { setIsRunning(false); }
  };
  const mergedForecast = useMemo(() => (forecast || []).map((day, index) => ({
    ...day,
    stock_projete: risk?.projection[index]?.stock_projete ?? null,
  })), [forecast, risk]);
  const importance = Object.entries(scores?.importance_variables || {}).sort((a, b) => b[1] - a[1]);
  const riskLevel = risk?.niveau_risque;
  return <PageMotion><PageHeading eyebrow="Prévision de la demande" title="Décidez avant," highlight="pas après." description="La forêt aléatoire estime les ventes futures et vous aide à anticiper les besoins d'approvisionnement." action={<Badge tone="cyan"><Sparkles size={13} /> IA · Random Forest</Badge>} />
    <Card className="forecast-controls"><Select label="Magasin" value={magasin} options={overview.magasins} onChange={(value) => { setMagasin(value); setForecast(null); }} /><Select label="Produit" value={produit} options={overview.produits} onChange={(value) => { setProduit(value); setForecast(null); }} /><label className="range-field"><span>Horizon <strong>{horizon} jours</strong></span><input type="range" min="7" max="60" step="1" value={horizon} onChange={(event) => setHorizon(Number(event.target.value))} aria-label="Horizon de prévision en jours" /><span className="range-ends"><span>7 jours</span><span>60 jours</span></span></label><Button onClick={runForecast} disabled={isRunning || !magasin || !produit}>{isRunning ? <><RefreshCw size={15} className="spin" /> Calcul en cours…</> : <><BrainCircuit size={16} /> Lancer la prévision <ArrowRight size={15} /></>}</Button></Card>
    <PageLoad error={dataState.error} loading={dataState.loading} onRetry={refresh}>{scores && risk && <>
      <div className="forecast-grid">
        <ChartCard title={forecast ? 'Prévision des ventes et du stock' : 'Projection du stock disponible'} subtitle={forecast ? `${horizon} prochains jours · ${produit}` : `Prévision de référence · ${produit}`} className="forecast-chart">
          {forecastError && <p className="inline-error" role="alert">{forecastError}</p>}
          <div className="chart-wrap chart-medium"><ResponsiveContainer width="100%" height="100%"><ComposedChart data={forecast ? mergedForecast : risk.projection} margin={{ top: 12, right: 12, left: 0, bottom: 0 }}><defs><linearGradient id="forecastArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#06B6D4" stopOpacity={0.18} /><stop offset="100%" stopColor="#06B6D4" stopOpacity={0.01} /></linearGradient></defs><CartesianGrid stroke="#E2E8F0" strokeDasharray="3 5" vertical={false} /><XAxis dataKey="date" tickFormatter={(value: string) => value.slice(5)} tick={axisStyle} axisLine={false} tickLine={false} minTickGap={26} /><YAxis yAxisId="units" tick={axisStyle} axisLine={false} tickLine={false} width={38} /><YAxis yAxisId="stock" orientation="right" tick={axisStyle} axisLine={false} tickLine={false} width={38} /><Tooltip content={<NumberTooltip />} /><Legend /><ReferenceLine yAxisId="stock" y={risk.seuil_alerte} stroke="#EF4444" strokeDasharray="5 5" label={{ value: 'Seuil d’alerte', fill: '#EF4444', fontSize: 10 }} />
            <Area yAxisId="units" dataKey="ventes_prevues" name="Ventes prévues" type="monotone" stroke="#06B6D4" strokeWidth={2.4} fill="url(#forecastArea)" /><Line yAxisId="stock" dataKey="stock_projete" name="Stock projeté" type="monotone" stroke="#10B981" strokeWidth={2.4} dot={false} connectNulls />
          </ComposedChart></ResponsiveContainer></div>
        </ChartCard>
        <Card className={`risk-panel risk-panel-${riskLevel?.toLowerCase().replace('é', 'e')}`}>
          <div className="risk-panel-top"><span className="eyebrow"><i />INDICE DE RISQUE</span><Info size={16} /></div>
          <div className={`risk-gauge gauge-${risk.niveau_risque.toLowerCase().replace('é', 'e')}`}><div><Gauge size={23} /><strong>{risk.niveau_risque}</strong></div></div>
          <RiskBadge level={risk.niveau_risque} />
          <h2>{risk.commander_maintenant ? 'Approvisionnement à anticiper' : 'Stock sous surveillance'}</h2>
          <p>{risk.commander_maintenant
            ? `Commander maintenant : ${risk.jours_avant_rupture === null ? 'seuil d’alerte imminent' : `rupture prévue dans ${risk.jours_avant_rupture} jour${risk.jours_avant_rupture > 1 ? 's' : ''}`}, délai fournisseur ${risk.delai_appro_j} jours.`
            : `Le stock devrait atteindre le seuil dans ${risk.jours_avant_seuil ?? 'un délai indéterminé'} jour(s). Délai fournisseur : ${risk.delai_appro_j} jours.`}</p>
          <div className="risk-stock-line"><span>Stock actuel</span><strong>{formatNumber(risk.stock_actuel)} <small>unités</small></strong></div><div className="risk-stock-line"><span>Seuil d'alerte</span><strong>{formatNumber(risk.seuil_alerte)} <small>unités</small></strong></div>
        </Card>
      </div>
      <div className="chart-grid-two">
        <ChartCard title="Comparaison des méthodes" subtitle="MAE et RMSE · plus la valeur est faible, meilleur est le modèle">
          <div className="chart-wrap chart-medium"><ResponsiveContainer width="100%" height="100%"><BarChart data={modelOrder.map((name) => ({ methode: name, MAE: scores.scores[name].MAE, RMSE: scores.scores[name].RMSE }))} margin={{ top: 12, right: 8, left: 0, bottom: 28 }}><CartesianGrid stroke="#E2E8F0" strokeDasharray="3 5" vertical={false} /><XAxis dataKey="methode" tick={axisStyle} interval={0} axisLine={false} tickLine={false} /><YAxis tick={axisStyle} axisLine={false} tickLine={false} /><Tooltip content={<NumberTooltip />} /><Legend /><Bar dataKey="MAE" fill="#06B6D4" radius={[4, 4, 0, 0]} /><Bar dataKey="RMSE" fill="#CBD5E1" radius={[4, 4, 0, 0]}>{modelOrder.map((name, index) => <Cell key={name} fill={index === 3 ? '#10B981' : '#CBD5E1'} />)}</Bar></BarChart></ResponsiveContainer></div>
          <div className="model-highlight"><Sparkles size={15} /><span>Modèle recommandé : <strong>Random Forest (IA)</strong></span><Badge>MAE {formatNumber(scores.scores['Random Forest (IA)'].MAE, 3)}</Badge></div>
        </ChartCard>
        <ChartCard title="Importance des variables" subtitle="Contribution relative à la prévision">
          <div className="importance-list">{importance.map(([name, value], index) => <div className="importance-row" key={name}><span>{name.replaceAll('_', ' ')}</span><div className="importance-track"><i style={{ width: `${value * 100}%`, background: chartColors[index % chartColors.length] }} /></div><strong>{formatNumber(value * 100, 1)}%</strong></div>)}</div>
        </ChartCard>
      </div>
    </>}</PageLoad>
  </PageMotion>;
}

const riskFilters: Array<RiskLevel | 'TOUS'> = ['TOUS', 'RUPTURE', 'ÉLEVÉ', 'MOYEN', 'FAIBLE'];

export function AlertsPage() {
  const { overview, setMagasin, setProduit, refresh } = useDashboard();
  const state = useRemote('alerts', getAlerts);
  const [level, setLevel] = useState<RiskLevel | 'TOUS'>('TOUS');
  const [store, setStore] = useState('Tous les magasins');
  const navigate = useNavigate();
  const alerts = state.data || [];
  const filtered = alerts.filter((alert) => (level === 'TOUS' || alert.niveau_risque === level) && (store === 'Tous les magasins' || alert.magasin === store));
  const goTo = (alert: Risk, path: string) => {
    setMagasin(alert.magasin); setProduit(alert.produit); navigate(`${path}?magasin=${encodeURIComponent(alert.magasin)}&produit=${encodeURIComponent(alert.produit)}`);
  };
  return <PageMotion><PageHeading eyebrow="Surveillance active" title="Les alertes," highlight="à traiter en priorité." description="Filtrez les niveaux de risque et accédez directement à la fiche stock ou à la prévision." />
    <PageLoad error={state.error} loading={state.loading} onRetry={refresh}>{state.data && <>
      <div className="filter-toolbar"><div className="filter-pills">{riskFilters.map((filter) => {
        const count = filter === 'TOUS' ? alerts.length : alerts.filter((alert) => alert.niveau_risque === filter).length;
        const text = filter === 'TOUS' ? 'Toutes' : filter === 'ÉLEVÉ' ? 'Élevées' : filter === 'RUPTURE' ? 'Ruptures' : filter === 'MOYEN' ? 'Moyennes' : 'Faibles';
        return <button key={filter} onClick={() => setLevel(filter)} className={`filter-pill ${level === filter ? 'filter-selected' : ''}`}>{text}<span>{count}</span></button>;
      })}</div><Select label="Filtrer par magasin" value={store} options={['Tous les magasins', ...overview.magasins]} onChange={setStore} /></div>
      {filtered.length ? <div className="risk-card-grid">{filtered.map((alert) => <Card key={`${alert.magasin}-${alert.produit}`} className={`risk-card risk-card-${alert.niveau_risque.toLowerCase().replace('é', 'e')}`}>
        <div className="risk-card-top"><RiskBadge level={alert.niveau_risque} /><span className="risk-card-store">{alert.magasin}</span></div><h2>{alert.produit}</h2>
        <div className="risk-facts"><div><span>Stock actuel</span><strong>{formatNumber(alert.stock_actuel)} <small>unités</small></strong></div><div><span>Seuil d'alerte</span><strong>{formatNumber(alert.seuil_alerte)} <small>unités</small></strong></div><div><span>Délai fournisseur</span><strong>{formatNumber(alert.delai_appro_j)} <small>jours</small></strong></div><div><span>Avant rupture</span><strong>{alert.jours_avant_rupture === null ? '—' : `${alert.jours_avant_rupture} j`}</strong></div></div>
        {alert.commander_maintenant && <p className="order-now"><CircleAlert size={14} /> Commander maintenant</p>}
        <div className="risk-card-actions"><Button variant="secondary" onClick={() => goTo(alert, '/stock')}><Boxes size={15} /> Voir le stock</Button><Button onClick={() => goTo(alert, '/prevision')}>Voir la prévision <ArrowRight size={14} /></Button></div>
      </Card>)}</div> : <EmptyState title="Aucune alerte pour ces filtres" description="Modifiez le niveau de risque ou le magasin sélectionné." />}
    </>}</PageLoad>
  </PageMotion>;
}

const cleaningLabels: Array<{ key: keyof CleaningReport; label: string; icon: typeof Check }> = [
  { key: 'lignes_initiales', label: 'Lignes reçues', icon: FileSpreadsheet },
  { key: 'produits_inconnus', label: 'Produits inconnus', icon: Info },
  { key: 'doublons_supprimes', label: 'Doublons supprimés', icon: Check },
  { key: 'dates_reformatees', label: 'Dates reformattées', icon: RefreshCw },
  { key: 'quantites_negatives_corrigees', label: 'Quantités corrigées', icon: PackageCheck },
  { key: 'remises_manquantes', label: 'Remises manquantes', icon: Info },
  { key: 'prix_manquants', label: 'Prix manquants', icon: Info },
  { key: 'lignes_finales', label: 'Lignes retenues', icon: Check },
];

export function DataPage() {
  const { overview, refresh } = useDashboard();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState<UploadResponse | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const handleFile = async (file?: File) => {
    if (!file || !canUpload) return;
    if (!file.name.toLowerCase().endsWith('.csv')) {
      setToast({ message: 'Choisissez un fichier au format CSV.', type: 'error' });
      return;
    }
    setUploading(true); setProgress(0); setResult(null); setUploadError(null);
    try {
      const response = await uploadCsv(file, setProgress);
      setResult(response); setToast({ message: response.message, type: 'success' }); refresh();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Le chargement du fichier a échoué.';
      setUploadError(message); setToast({ message, type: 'error' });
    } finally { setUploading(false); }
  };
  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault(); setDragging(false); void handleFile(event.dataTransfer.files[0]);
  };
  const report = result?.nettoyage || overview.nettoyage;
  const scores = result?.scores;
  return <PageMotion><PageHeading eyebrow="Qualité des données" title="Vos données," highlight="toujours à jour." description={canUpload ? 'Importez un nouvel export CSV pour actualiser les prévisions.' : 'Consultez le rapport de traitement des données publiées.'} />
    <div className="data-layout">
      <Card className={`upload-card ${dragging ? 'upload-dragging' : ''}`} onDragOver={(event) => { event.preventDefault(); setDragging(canUpload); }} onDragLeave={() => setDragging(false)} onDrop={onDrop}>
        <div className="upload-orb"><CloudUpload size={27} /></div><h2>{canUpload ? 'Importez un fichier de ventes' : 'Données publiées'}</h2><p>{canUpload ? 'Glissez votre fichier CSV ici ou sélectionnez-le depuis votre ordinateur.' : 'L’import CSV est indisponible sur ce déploiement.'}</p>
        {canUpload && <>
        <Button onClick={() => inputRef.current?.click()} disabled={uploading}><FileSpreadsheet size={16} /> Choisir un fichier CSV</Button><input ref={inputRef} type="file" accept=".csv,text/csv" aria-label="Sélectionner un fichier CSV" className="visually-hidden" onChange={(event) => { void handleFile(event.target.files?.[0]); event.target.value = ''; }} />
        <span className="upload-hint">Format attendu : CSV · encodage UTF-8</span>
        {uploading && <div className="upload-progress"><div><span>Envoi et réentraînement du modèle</span><strong>{progress}%</strong></div><div className="progress-track"><i style={{ width: `${progress}%` }} /></div></div>}
        {uploadError && <p className="inline-error" role="alert">{uploadError}</p>}
        </>}
      </Card>
      <Card className="data-info-card"><span className="data-info-icon"><ShieldCheck size={19} /></span><h2>Un traitement transparent</h2><p>Les indicateurs et les prévisions sont calculés à partir du jeu de données analysé.</p><div className="data-info-stat"><strong>{formatNumber(overview.nettoyage.lignes_finales)}</strong><span>lignes actuellement analysées</span></div><div className="data-info-stat"><strong>{overview.periode[0]} — {overview.periode[1]}</strong><span>période des données chargées</span></div></Card>
    </div>
    <div className="section-title"><div><span className="eyebrow"><i />RAPPORT DE TRAITEMENT</span><h2>{result ? 'Nettoyage terminé' : 'Dernier état des données'}</h2></div>{result && <Badge><Check size={13} /> Importation réussie</Badge>}</div>
    <div className="cleaning-grid">{cleaningLabels.map(({ key, label, icon: Icon }, index) => <motion.div key={key} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.035 }}><Card className="cleaning-card"><span className="cleaning-icon"><Icon size={16} /></span><strong>{formatNumber(report[key] || 0)}</strong><span>{label}</span></Card></motion.div>)}</div>
    {scores && <Card className="uploaded-scores"><div className="chart-head"><div><h2>Scores du modèle après réentraînement</h2><p>Erreur mesurée lors de la comparaison des méthodes</p></div><Badge tone="cyan"><BrainCircuit size={13} /> Modèle actualisé</Badge></div><div className="score-list">{Object.entries(scores).map(([name, score]) => <div key={name}><strong>{name}</strong><span>MAE <b>{formatNumber(score.MAE, 3)}</b></span><span>RMSE <b>{formatNumber(score.RMSE, 3)}</b></span></div>)}</div></Card>}
    {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
  </PageMotion>;
}

export function AboutPage() {
  const { magasin, produit } = useDashboard();
  return <PageMotion><PageHeading eyebrow="Le projet" title="Les données guident," highlight="les décisions." description="Un outil d'aide au pilotage pour le distributeur Elite Surveillance, conçu dans le cadre des modules 06–07–08–09." />
    <div className="about-hero"><div className="about-mark"><ShieldCheck size={28} /></div><div><Badge tone="slate">Données simulées — projet académique</Badge><h2>Du suivi commercial à l'anticipation des ruptures.</h2><p>Elite Stock Analytics rassemble les ventes, la rentabilité, la disponibilité des références et la prévision de la demande dans une interface unique. Les indicateurs sont calculés à partir du jeu de données du projet.</p></div><div className="about-modules">{['06 · Ventes', '07 · Rentabilité', '08 · Stock', '09 · Prévision IA'].map((module) => <span key={module}>{module}</span>)}</div></div>
    <div className="about-grid"><Card><span className="about-step">01</span><h3>Nettoyage des données</h3><p>Repérage des doublons, normalisation des dates, correction des quantités et traitement des prix et remises manquants.</p></Card><Card><span className="about-step">02</span><h3>Analyse commerciale</h3><p>Calculs avec NumPy et Pandas pour éclairer le chiffre d'affaires, les marges, les coûts et les seuils de rentabilité.</p></Card><Card><span className="about-step">03</span><h3>Prévision par IA</h3><p>La Random Forest est comparée aux méthodes naïves et à la moyenne mobile sur une découpe chronologique.</p></Card></div>
    <Card className="about-model"><div className="about-model-icon"><BrainCircuit size={22} /></div><div><h2>Une évaluation temporelle, pas de fuite de données</h2><p>Le modèle est entraîné sur l'historique puis évalué sur une période ultérieure. Les scores MAE et RMSE sont comparés à des références simples pour mesurer l'apport de l'approche IA.</p></div><Link className="text-link" to={`/prevision?magasin=${encodeURIComponent(magasin)}&produit=${encodeURIComponent(produit)}`}>Explorer les prévisions <ArrowRight size={15} /></Link></Card>
    <footer className="company-footer"><div><span className="footer-brand"><ShieldCheck size={19} /> Elite Surveillance</span><p>Solutions de sécurité, surveillance et produits technologiques.</p></div><div className="contact-grid"><a href="tel:+21654223202">+216 54 223 202</a><a href="mailto:elitesurveillance@gmail.com">elitesurveillance@gmail.com</a><span>CITE EL AMEL 4. RUE ATHINA. GABES SUD. GABES. TUNISIE</span><a href="https://wa.me/21654223202" target="_blank" rel="noreferrer">WhatsApp <ArrowUpRight size={14} /></a></div><p className="footer-note">© 2026 Elite Surveillance · Données simulées — projet académique</p></footer>
  </PageMotion>;
}
