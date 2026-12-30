import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'framer-motion';
import { ArrowDown, ArrowUp, ChevronDown, X } from 'lucide-react';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { formatTnd, formatNumber } from './format';
import type { RiskLevel } from './api';

export function Button({
  children, variant = 'primary', className = '', ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost'; children: ReactNode }) {
  return <button className={`button button-${variant} ${className}`} {...props}>{children}</button>;
}

export function IconButton({ label, children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string; children: ReactNode }) {
  return <button className="icon-button" aria-label={label} title={label} {...props}>{children}</button>;
}

export function Card({ children, className = '', ...props }: React.HTMLAttributes<HTMLDivElement> & { children: ReactNode }) {
  return <div className={`surface-card ${className}`} {...props}>{children}</div>;
}

export function Badge({ children, tone = 'green' }: { children: ReactNode; tone?: 'green' | 'slate' | 'cyan' }) {
  return <span className={`badge badge-${tone}`}>{children}</span>;
}

const riskLabels: Record<RiskLevel, string> = {
  RUPTURE: 'Rupture',
  'ÉLEVÉ': 'Élevé',
  MOYEN: 'Moyen',
  FAIBLE: 'Faible',
};

export function RiskBadge({ level }: { level: RiskLevel }) {
  return <span className={`risk-badge risk-${level.toLowerCase().replace('é', 'e')}`}><span />{riskLabels[level]}</span>;
}

export function Select({
  label, value, options, onChange, className = '',
}: { label: string; value: string; options: string[]; onChange: (value: string) => void; className?: string }) {
  return <label className={`select-wrap ${className}`}><span>{label}</span><span className="select-control">
    <select aria-label={label} value={value} onChange={(event) => onChange(event.target.value)} disabled={options.length === 0}>
      {options.map((option) => <option key={option} value={option}>{option}</option>)}
      {!options.length && <option value="">Chargement…</option>}
    </select><ChevronDown size={15} aria-hidden="true" />
  </span></label>;
}

export function ChartCard({
  title, subtitle, action, children, className = '',
}: { title: string; subtitle?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return <Card className={`chart-card ${className}`}><div className="chart-head"><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>{action}</div>{children}</Card>;
}

export interface Column<T> {
  key: keyof T;
  label: string;
  render?: (row: T) => ReactNode;
  numeric?: boolean;
  sortable?: boolean;
}

export function DataTable<T extends object>({
  rows, columns, onRowClick, rowKey,
}: { rows: T[]; columns: Column<T>[]; onRowClick?: (row: T) => void; rowKey: (row: T) => string }) {
  const [sortKey, setSortKey] = useState<keyof T | null>(null);
  const [ascending, setAscending] = useState(true);
  const sortedRows = useMemo(() => {
    if (sortKey === null) return rows;
    return [...rows].sort((a, b) => {
      const left = a[sortKey]; const right = b[sortKey];
      const comparison = typeof left === 'number' && typeof right === 'number'
        ? left - right
        : String(left ?? '').localeCompare(String(right ?? ''), 'fr');
      return ascending ? comparison : -comparison;
    });
  }, [ascending, rows, sortKey]);
  return <div className="table-scroll"><table className="data-table"><thead><tr>{columns.map((column) => <th key={`${String(column.key)}-${column.label}`} className={column.numeric ? 'text-right' : ''}>
    {column.sortable === false ? column.label : <button className="sort-button" onClick={() => {
      if (sortKey === column.key) setAscending(!ascending);
      else { setSortKey(column.key); setAscending(true); }
    }}>{column.label}{sortKey === column.key && (ascending ? <ArrowUp size={12} /> : <ArrowDown size={12} />)}</button>}
  </th>)}</tr></thead><tbody>{sortedRows.map((row) => <tr key={rowKey(row)} onClick={() => onRowClick?.(row)} tabIndex={onRowClick ? 0 : undefined} onKeyDown={(event) => {
    if (onRowClick && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); onRowClick(row); }
  }}>{columns.map((column) => <td key={`${String(column.key)}-${column.label}`} className={column.numeric ? 'text-right' : ''}>{column.render ? column.render(row) : String(row[column.key] ?? '—')}</td>)}</tr>)}</tbody></table>
    {!rows.length && <div className="table-empty">Aucune donnée à afficher.</div>}</div>;
}

export function KpiCard({ label, value, suffix, decimals = 0, icon, note, color = 'green' }: {
  label: string; value: number; suffix?: 'TND' | '%' | 'jours' | 'unités'; decimals?: number; icon: ReactNode; note?: string; color?: 'green' | 'cyan' | 'orange' | 'red';
}) {
  const reduceMotion = useReducedMotion();
  const duration = reduceMotion ? 0 : 0.9;
  const counter = useMotionValue(0);
  const formatted = useTransform(counter, (current) => suffix === 'TND'
    ? formatTnd(current)
    : `${formatNumber(current, suffix === '%' ? 1 : decimals)}${suffix === '%' ? '%' : suffix ? ` ${suffix}` : ''}`);
  useEffect(() => {
    const controls = animate(counter, value, { duration });
    return () => controls.stop();
  }, [counter, duration, value]);
  return <motion.div className="surface-card kpi-card" initial={reduceMotion ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration }}>
    <div className={`kpi-icon kpi-${color}`}>{icon}</div><span className="kpi-label">{label}</span>
    <strong className="kpi-value"><motion.span>{formatted}</motion.span></strong>
    {note && <span className="kpi-note">{note}</span>}
  </motion.div>;
}

export function EmptyState({ title, description }: { title: string; description?: string }) {
  return <div className="empty-state"><span className="empty-mark">—</span><strong>{title}</strong>{description && <p>{description}</p>}</div>;
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`skeleton ${className}`} aria-label="Chargement des données" />;
}

export function LoadingBlock({ rows = 4 }: { rows?: number }) {
  return <div className="loading-block" aria-label="Chargement">{Array.from({ length: rows }, (_, index) => <Skeleton key={index} />)}</div>;
}

export function ErrorState({ error, onRetry }: { error: string; onRetry: () => void }) {
  return <Card className="error-state"><div className="error-symbol">!</div><div><h2>Les données ne sont pas disponibles</h2><p>{error}</p></div><Button variant="secondary" onClick={onRetry}>Réessayer</Button></Card>;
}

export function Toast({ message, type, onClose }: { message: string; type: 'success' | 'error'; onClose: () => void }) {
  return <motion.div className={`toast toast-${type}`} role="status" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 14 }}>
    <span>{type === 'success' ? '✓' : '!'}</span><p>{message}</p><IconButton label="Fermer la notification" onClick={onClose}><X size={16} /></IconButton>
  </motion.div>;
}

export function PageMotion({ children }: { children: ReactNode }) {
  const reduceMotion = useReducedMotion();
  return <motion.div className="page-motion" initial={reduceMotion ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduceMotion ? 0 : 0.35 }}>{children}</motion.div>;
}

export function PageHeading({ eyebrow, title, highlight, description, action }: {
  eyebrow: string; title: string; highlight?: string; description: string; action?: ReactNode;
}) {
  return <div className="page-heading"><div><span className="eyebrow"><i />{eyebrow}</span><h1>{title} {highlight && <span className="text-gradient">{highlight}</span>}</h1><p>{description}</p></div>{action}</div>;
}

export function RiskPill({ children }: { children: ReactNode }) {
  return <span className="risk-pill"><i />{children}</span>;
}
